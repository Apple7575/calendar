// 오늘의 영상 모으기 Edge Function.
//  1) 인증: x-video-cron 헤더가 VIDEO_CRON_SECRET과 같으면 예약 모드(채널이 있는 모든 사용자),
//     아니면 Authorization JWT의 사용자 하나. DB는 service role client로만 읽고 쓴다.
//     예약(pg_cron)은 JWT 없이 부르므로 --no-verify-jwt로 배포한다. 그래도 이 함수가 직접 확인해서
//     비밀 헤더도, 맞는 사용자 JWT도 없으면 401(anon 키만 있는 요청도 사용자 JWT가 아니라 401).
//  2) 사용자마다: video_runs running → RSS로 새 영상 모으기 → videos.list로 길이·생방송 확인
//     → AI 판정(관심사가 있을 때만) → 오늘 목록 만들기 → video_runs done/failed.
//     실행 시간 한도(RUN_BUDGET_MS): 확인·판정은 시간이 남을 때만 시작하고, 남은 영상은 다음 실행에서 한다.
//     videos.list가 403(유튜브 권한 없음)이면 목록은 만들되 video_runs를 failed 'youtube_scope'로 남긴다.
//     그 전에 어제 결산(video_summaries)이 없으면 만든다(실패해도 목록 만들기는 계속).
//  응답: { ok: true, day, added: { today, review } }
//  본문 { action: 'finish', day }: JWT 사용자만. 그 day 결산을 만들거나 다시 계산한다(seen_at 유지).
//  응답: { ok: true, day, summary: { stats, briefing } | null }
//
// 배포(아직 안 함): 같은 폴더 DEPLOY.md 순서대로.
//   supabase functions deploy video-curate --no-verify-jwt
//   (GOOGLE_CLIENT_ID/SECRET은 google-token-refresh와, OPENAI_API_KEY·HELPER_MODEL은 ai-helper와 공유)

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import {
  BRIEFING_SCHEMA,
  briefingPrompt,
  canFinishDay,
  candidateFromRow,
  dayStats,
  normalizeBriefing,
  prevDayKey,
  watchRowsFor,
  countToday,
  freshEntries,
  hasInterests,
  judgePatches,
  judgePrompt,
  normalizeJudgement,
  JUDGE_BATCH,
  JUDGE_SCHEMA,
  YOUTUBE_SCOPE_ERROR,
  enabledChannelIds,
  judgeTimeoutMs,
  metaHasTime,
  onEnabledChannels,
  guessKind,
  isLive,
  parseIsoDuration,
  parseRss,
  planRun,
  videoDayKey,
  type Candidate,
  type ChannelRow,
  type InterestProfile,
  type JudgeItem,
  type RssEntry,
  type VideoKind,
  type WatchStatus,
} from "../_shared/videoCuration.ts";
import { accessTokenFor } from "../_shared/googleAccess.ts";
import { meterFor } from "../_shared/aiUsageClient.ts";
import type { Meter } from "../_shared/aiUsage.ts";
import { effortFor, modelFor } from "../_shared/models.ts";

type Admin = SupabaseClient;
type Added = { today: number; review: number };

const FEED_PARALLEL = 4;
const FEED_TIMEOUT_MS = 8000;
const SHORTS_TIMEOUT_MS = 5000;
const META_BATCH = 50;
const UNCHECKED_LIMIT = 500;
const CANDIDATE_LIMIT = 300; // 최근 확인된 영상 중 이만큼만 후보로 본다(PostgREST 1000줄 상한 아래)
const IN_CHUNK = 100;
const JUDGE_LIMIT = 100; // 한 번 실행에 판정할 영상 수(20개씩 5번). 남은 영상은 다음 실행에서
const JUDGE_MAX_TOKENS = 12000;
const BRIEFING_MAX_TOKENS = 300; // 한 문장(ai-helper week_line과 같은 크기)
const BRIEFING_TIMEOUT_MS = 20000;

/** 요청이 시작된 때. 예약 실행은 모든 사용자가 같은 시계를 나눠 쓴다. */
type Clock = { startedAt: number };
const elapsed = (clock: Clock) => Date.now() - clock.startedAt;

function json(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function pool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

function must<T>(res: { data: T | null; error: unknown }, what: string): T {
  if (res.error) throw new Error(`${what}: ${(res.error as { message?: string }).message ?? String(res.error)}`);
  return res.data as T;
}

// ── 1. 인증 ──────────────────────────────────────────────

/** 처리할 사용자 목록. null이면 401. */
async function resolveUsers(req: Request, admin: Admin): Promise<string[] | null> {
  const secret = Deno.env.get("VIDEO_CRON_SECRET");
  const cron = req.headers.get("x-video-cron");
  if (secret && cron && cron === secret) {
    const rows = must(await admin.from("video_channels").select("user_id"), "video_channels") as { user_id: string }[];
    return [...new Set(rows.map((r) => r.user_id))];
  }
  const id = await jwtUser(req, admin);
  return id ? [id] : null;
}

/** Authorization JWT의 사용자. 없거나 틀리면 null. */
async function jwtUser(req: Request, admin: Admin): Promise<string | null> {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data, error } = await admin.auth.getUser(jwt);
  if (error || !data.user) return null;
  return data.user.id;
}

/** 켜진 채널 id. 꺼진 채널의 영상은 판정도 목록 넣기도 하지 않는다. */
async function enabledChannels(admin: Admin, userId: string): Promise<Set<string>> {
  const rows = must(
    await admin.from("video_channels").select("channel_id, enabled").eq("user_id", userId),
    "video_channels(enabled)"
  ) as { channel_id: string; enabled: boolean }[];
  return enabledChannelIds(rows.map((r) => ({ channelId: r.channel_id, enabled: r.enabled })));
}

// ── 3. RSS로 새 영상 모으기 ────────────────────────────────

async function readFeed(channelId: string): Promise<RssEntry[]> {
  try {
    const res = await fetchWithTimeout(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
      {},
      FEED_TIMEOUT_MS
    );
    if (!res.ok) return [];
    return parseRss(await res.text());
  } catch {
    return []; // 채널 하나가 늦거나 실패해도 나머지는 계속
  }
}

async function knownVideoIds(admin: Admin, userId: string, ids: string[]): Promise<Set<string>> {
  const known = new Set<string>();
  for (const part of chunks(ids, IN_CHUNK)) {
    const rows = must(
      await admin.from("videos").select("video_id").eq("user_id", userId).in("video_id", part),
      "videos(known)"
    ) as { video_id: string }[];
    rows.forEach((r) => known.add(r.video_id));
  }
  return known;
}

/** 켜진 채널의 RSS를 읽어 새 영상을 videos에 넣는다(checked_at null). 넣은 개수를 돌려준다. */
async function collectFeeds(admin: Admin, userId: string): Promise<number> {
  const rows = must(
    await admin.from("video_channels").select("channel_id, registered_at, enabled").eq("user_id", userId),
    "video_channels"
  ) as { channel_id: string; registered_at: string; enabled: boolean }[];
  const channels: ChannelRow[] = rows.map((r) => ({ channelId: r.channel_id, registeredAt: r.registered_at, enabled: r.enabled }));
  const on = channels.filter((c) => c.enabled).map((c) => c.channelId);
  if (on.length === 0) return 0;

  const entries = (await pool(on, FEED_PARALLEL, readFeed)).flat();
  if (entries.length === 0) return 0;
  const known = await knownVideoIds(admin, userId, [...new Set(entries.map((e) => e.videoId))]);
  const fresh = freshEntries(entries, channels, known);
  if (fresh.length === 0) return 0;

  must(
    await admin.from("videos").upsert(
      fresh.map((e) => ({
        user_id: userId,
        video_id: e.videoId,
        channel_id: e.channelId,
        title: e.title,
        published_at: e.publishedAt,
        thumb: `https://i.ytimg.com/vi/${e.videoId}/mqdefault.jpg`,
      })),
      { onConflict: "user_id,video_id", ignoreDuplicates: true }
    ),
    "videos(insert)"
  );
  return fresh.length;
}

// ── 4·5. 길이·생방송·쇼츠 확인 ─────────────────────────────

/** 쇼츠 주소가 그대로 열리면 true, 다른 곳으로 넘기면 false, 오류면 null. */
async function shortsUrlOk(videoId: string): Promise<boolean | null> {
  try {
    const res = await fetchWithTimeout(
      `https://www.youtube.com/shorts/${videoId}`,
      { method: "HEAD", redirect: "manual" },
      SHORTS_TIMEOUT_MS
    );
    if (res.status === 200) return true;
    if (res.status >= 300 && res.status < 400) return false;
    return null;
  } catch {
    return null;
  }
}

type YtItem = {
  id: string;
  snippet?: { title?: string; description?: string; liveBroadcastContent?: string; thumbnails?: Record<string, { url?: string }> };
  contentDetails?: { duration?: string };
  liveStreamingDetails?: unknown;
};

async function updateVideo(admin: Admin, userId: string, videoId: string, patch: Record<string, unknown>): Promise<void> {
  must(await admin.from("videos").update(patch).eq("user_id", userId).eq("video_id", videoId), "videos(update)");
}

async function applyMeta(admin: Admin, userId: string, videoId: string, item: YtItem | undefined, now: string, clock: Clock): Promise<void> {
  // 지워졌거나 비공개라 응답에 없으면: 확인은 끝났지만 kind가 없어 목록에는 안 들어간다.
  if (!item) return updateVideo(admin, userId, videoId, { checked_at: now, kind: null });
  const durationS = parseIsoDuration(item.contentDetails?.duration);
  const meta = {
    videoId,
    durationS,
    liveBroadcastContent: item.snippet?.liveBroadcastContent ?? null,
    hasLiveDetails: item.liveStreamingDetails != null,
  };
  if (isLive(meta)) return updateVideo(admin, userId, videoId, { live: true, duration_s: durationS, checked_at: now });

  const maybeShorts = durationS !== null && durationS <= 180;
  // 시간이 다 됐으면 쇼츠 확인 없이 정하지 않고 확인 전으로 남긴다(다음 실행에서).
  if (maybeShorts && !metaHasTime(elapsed(clock))) return;
  const ok = maybeShorts ? await shortsUrlOk(videoId) : null;
  const thumbs = item.snippet?.thumbnails ?? {};
  const thumb = thumbs.medium?.url ?? thumbs.high?.url ?? thumbs.default?.url;
  const patch: Record<string, unknown> = {
    duration_s: durationS,
    kind: guessKind(durationS, ok),
    live: false,
    description: (item.snippet?.description ?? "").slice(0, 5000),
    checked_at: now,
  };
  if (item.snippet?.title) patch.title = item.snippet.title;
  if (thumb) patch.thumb = thumb;
  return updateVideo(admin, userId, videoId, patch);
}

/**
 * checked_at 없는 영상을 50개씩 videos.list로 확인한다. 토큰·API가 실패하면 이번엔 건너뛴다(RSS 정보만 남음).
 * 403(유튜브 권한 없음)이면 YOUTUBE_SCOPE_ERROR를 던진다. 시간이 다 되면 남은 묶음은 다음 실행에서.
 */
async function checkMeta(admin: Admin, userId: string, clock: Clock): Promise<void> {
  const rows = must(
    await admin
      .from("videos")
      .select("video_id")
      .eq("user_id", userId)
      .is("checked_at", null)
      .eq("live", false)
      .order("published_at", { ascending: false })
      .limit(UNCHECKED_LIMIT),
    "videos(unchecked)"
  ) as { video_id: string }[];
  if (rows.length === 0) return;

  // 11/19: 공개 영상 정보라 YouTube API 키(YOUTUBE_API_KEY)가 있으면 그것으로 확인한다. 구글 연결(테스트 모드 7일 만료)과 상관없이
  // 매일 목록이 채워진다. 키가 없을 때만 예전처럼 사용자 구글 토큰을 쓴다.
  const apiKey = Deno.env.get("YOUTUBE_API_KEY")?.trim() || "";
  let token = "";
  if (!apiKey) {
    try {
      token = await accessTokenFor(admin, userId);
    } catch {
      // 예전에는 조용히 넘어가서 확인 안 된 영상이 목록에 못 들어가고 실행은 '완료'로 남았다("오늘은 새 영상이 없어요").
      // 구글 연결이 끊긴 것이니 연결 필요로 남겨 앱이 "유튜브 연결이 필요해요"를 보이게 한다(이미 확인된 영상으로 목록은 만든다).
      throw new Error(YOUTUBE_SCOPE_ERROR);
    }
  }

  for (const ids of chunks(rows.map((r) => r.video_id), META_BATCH)) {
    if (!metaHasTime(elapsed(clock))) return;
    let items: YtItem[];
    let scopeMissing = false;
    try {
      const url =
        "https://www.googleapis.com/youtube/v3/videos?part=contentDetails,snippet,liveStreamingDetails&maxResults=50&id=" +
        ids.map(encodeURIComponent).join(",");
      const res = apiKey
        ? await fetchWithTimeout(url + "&key=" + encodeURIComponent(apiKey), {}, FEED_TIMEOUT_MS)
        : await fetchWithTimeout(url, { headers: { Authorization: `Bearer ${token}` } }, FEED_TIMEOUT_MS);
      const body = await res.json().catch(() => null);
      if (res.status === 403) {
        // 할당량 초과도 403이라, 그때는 권한 문제로 보지 않고 다음 실행에 다시 한다.
        const reason = body?.error?.errors?.[0]?.reason;
        if (reason === "quotaExceeded" || reason === "rateLimitExceeded" || reason === "dailyLimitExceeded") return;
        if (apiKey) {
          console.error("video-curate youtube key", reason ?? res.status);
          return; // 키 문제(제한·사용 안 함): 사용자 연결 문제가 아니니 다음 실행에 다시
        }
        scopeMissing = true;
      } else if (!res.ok) return;
      items = Array.isArray(body?.items) ? body.items : [];
    } catch {
      return;
    }
    if (scopeMissing) throw new Error(YOUTUBE_SCOPE_ERROR);
    const byId = new Map(items.map((it) => [it.id, it]));
    const now = new Date().toISOString();
    await pool(ids, FEED_PARALLEL, (id) => applyMeta(admin, userId, id, byId.get(id), now, clock));
  }
}

// ── 5b. AI 판정 ──────────────────────────────────────────

async function loadInterests(admin: Admin, userId: string): Promise<InterestProfile | null> {
  const row = must(
    await admin.from("video_interests").select("categories, likes, formats, excludes, extra").eq("user_id", userId).maybeSingle(),
    "video_interests"
  ) as { categories: string[] | null; likes: string | null; formats: string | null; excludes: string | null; extra: string | null } | null;
  if (!row) return null;
  return {
    categories: row.categories ?? [],
    likes: row.likes ?? "",
    formats: row.formats ?? "",
    excludes: row.excludes ?? "",
    extra: row.extra ?? "",
  };
}

/** ai-helper의 requestOpenAI와 같은 모양: chat completions + json_schema, 저장 안 함, 사용량 기록. */
async function requestOpenAI(
  options: { system: string; user: string; maxTokens: number; jsonSchema: { name: string; schema: unknown }; timeoutMs: number },
  meter: Meter
): Promise<string> {
  const model = modelFor("helper", (k) => Deno.env.get(k));
  const res = await fetchWithTimeout("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("OPENAI_API_KEY")}`,
    },
    body: JSON.stringify({
      model,
      store: false,
      max_completion_tokens: options.maxTokens,
      reasoning_effort: effortFor(model, "lightest"),
      response_format: { type: "json_schema", json_schema: { ...options.jsonSchema, strict: true } },
      messages: [
        { role: "system", content: options.system },
        { role: "user", content: options.user },
      ],
    }),
  }, options.timeoutMs);
  const body = await res.json();
  await meter.record(model, body);
  if (!res.ok) throw new Error(body?.error?.message ?? `openai_http_${res.status}`);
  return body?.choices?.[0]?.message?.content ?? "";
}

type JudgeRow = { video_id: string; channel_id: string; kind: VideoKind; title: string; description: string | null; duration_s: number | null };

/**
 * 켜진 채널의, 아직 목록에 없는 영상 중 판정도 실패도 없는 것을 20개씩 판정해 videos에 저장한다. 한도에 막히면 ai_error 'budget'.
 * 실행 시간이 모자라면 남은 묶음은 그대로 두고(judged_at null) 다음 실행에서 판정한다.
 */
async function judgeVideos(admin: Admin, userId: string, interests: InterestProfile, clock: Clock): Promise<void> {
  if (judgeTimeoutMs(elapsed(clock)) === null) return;
  const enabled = await enabledChannels(admin, userId);
  if (enabled.size === 0) return;
  const rows = onEnabledChannels(must(
    await admin
      .from("videos")
      .select("video_id, channel_id, kind, title, description, duration_s")
      .eq("user_id", userId)
      .in("channel_id", [...enabled])
      .not("checked_at", "is", null)
      .eq("live", false)
      .not("kind", "is", null)
      .is("judged_at", null)
      .is("ai_error", null)
      .order("published_at", { ascending: false })
      .limit(JUDGE_LIMIT),
    "videos(unjudged)"
  ) as JudgeRow[], enabled);
  if (rows.length === 0) return;

  const placed = new Set<string>();
  for (const part of chunks(rows.map((r) => r.video_id), IN_CHUNK)) {
    const items = must(
      await admin.from("video_items").select("video_id").eq("user_id", userId).in("video_id", part),
      "video_items(placed)"
    ) as { video_id: string }[];
    items.forEach((r) => placed.add(r.video_id));
  }
  const todo = rows.filter((r) => !placed.has(r.video_id));
  if (todo.length === 0) return;

  const channels = must(
    await admin.from("video_channels").select("channel_id, title").eq("user_id", userId),
    "video_channels(titles)"
  ) as { channel_id: string; title: string }[];
  const channelTitle = new Map(channels.map((c) => [c.channel_id, c.title]));

  for (const batch of chunks(todo, JUDGE_BATCH)) {
    const timeoutMs = judgeTimeoutMs(elapsed(clock));
    if (timeoutMs === null) return; // 남은 영상은 다음 실행에서
    const items: JudgeItem[] = batch.map((r) => ({
      id: r.video_id,
      title: r.title,
      description: r.description ?? "",
      channel: channelTitle.get(r.channel_id) ?? "",
      durationS: r.duration_s,
      kind: r.kind,
    }));
    const ids = items.map((i) => i.id);
    let failure: string | null = null;
    let raw: unknown = null;
    const meter = await meterFor(userId, "video-curate", { checkAllowList: false });
    if (meter.blocked) failure = "budget";
    else {
      try {
        const { system, user } = judgePrompt(interests, items);
        raw = JSON.parse(await requestOpenAI({ system, user, maxTokens: JUDGE_MAX_TOKENS, jsonSchema: JUDGE_SCHEMA, timeoutMs }, meter));
      } catch (e) {
        failure = (e instanceof Error ? e.message : String(e)).slice(0, 200) || "openai_error";
      }
    }
    const patches = judgePatches(normalizeJudgement(raw, ids), items, new Date().toISOString(), failure);
    await pool(ids, FEED_PARALLEL, (id) => updateVideo(admin, userId, id, patches[id]));
  }
}

// ── 6. 오늘 목록 만들기 ───────────────────────────────────

/** 켜진 채널의 확인된 영상 중 아직 video_items에 없는 것을 오늘 day로 넣는다. 이미 있는 항목(오늘 today·review)은 건드리지 않는다. */
async function buildDay(admin: Admin, userId: string, day: string, opts: { useAi: boolean }): Promise<Added> {
  const enabled = await enabledChannels(admin, userId);
  if (enabled.size === 0) return { today: 0, review: 0 };
  const vids = onEnabledChannels(must(
    await admin
      .from("videos")
      .select("video_id, channel_id, kind, published_at, verdict, score, judged_at, ai_error")
      .eq("user_id", userId)
      .in("channel_id", [...enabled])
      .not("checked_at", "is", null)
      .eq("live", false)
      .not("kind", "is", null)
      .order("published_at", { ascending: false })
      .limit(CANDIDATE_LIMIT),
    "videos(candidates)"
  ) as {
    video_id: string;
    channel_id: string;
    kind: VideoKind;
    published_at: string;
    verdict: Candidate["verdict"];
    score: number | null;
    judged_at: string | null;
    ai_error: string | null;
  }[], enabled);
  if (vids.length === 0) return { today: 0, review: 0 };

  const ids = vids.map((v) => v.video_id);
  const placed = new Set<string>();
  const blocked = new Set<string>();
  for (const part of chunks(ids, IN_CHUNK)) {
    const items = must(
      await admin.from("video_items").select("video_id").eq("user_id", userId).in("video_id", part),
      "video_items(placed)"
    ) as { video_id: string }[];
    items.forEach((r) => placed.add(r.video_id));
    const watch = must(
      await admin.from("video_watch").select("video_id").eq("user_id", userId).eq("status", "not_interested").in("video_id", part),
      "video_watch(blocked)"
    ) as { video_id: string }[];
    watch.forEach((r) => blocked.add(r.video_id));
  }

  // AI로 고를 때 아직 판정 전인 영상은 넣지 않고 다음 실행까지 기다린다.
  const cands: Candidate[] = vids
    .filter((v) => !placed.has(v.video_id))
    .map((v) =>
      candidateFromRow(
        {
          videoId: v.video_id,
          channelId: v.channel_id,
          kind: v.kind,
          publishedAt: v.published_at,
          verdict: v.verdict ?? null,
          score: v.score,
          judgedAt: v.judged_at,
          aiError: v.ai_error,
        },
        opts.useAi
      )
    )
    .filter((c): c is Candidate => c !== null);
  if (cands.length === 0) return { today: 0, review: 0 };

  const todayRows = must(
    await admin.from("video_items").select("video_id, kind").eq("user_id", userId).eq("day", day).eq("slot", "today"),
    "video_items(today)"
  ) as { video_id: string; kind: VideoKind }[];
  // 관심 없음으로 오늘에서 뺀 영상은 자리를 차지하지 않는다.
  const gone = new Set<string>();
  for (const part of chunks(todayRows.map((r) => r.video_id), IN_CHUNK)) {
    const watch = must(
      await admin.from("video_watch").select("video_id").eq("user_id", userId).eq("status", "not_interested").in("video_id", part),
      "video_watch(today gone)"
    ) as { video_id: string }[];
    watch.forEach((r) => gone.add(r.video_id));
  }
  const todayCount = countToday(todayRows.map((r) => ({ videoId: r.video_id, kind: r.kind })), gone);

  const plan = planRun(cands, { blocked, useAi: opts.useAi, todayCount });
  if (plan.length === 0) return { today: 0, review: 0 };
  must(
    await admin.from("video_items").upsert(
      plan.map((p) => ({
        user_id: userId,
        video_id: p.videoId,
        day,
        kind: p.kind,
        slot: p.slot,
        reason: p.reason,
        ai_rank: p.aiRank,
      })),
      { onConflict: "user_id,video_id", ignoreDuplicates: true }
    ),
    "video_items(upsert)"
  );
  return {
    today: plan.filter((p) => p.slot === "today").length,
    review: plan.filter((p) => p.slot === "review").length,
  };
}

// ── 결산 ──────────────────────────────────────────────

type Summary = { stats: ReturnType<typeof dayStats>; briefing: string | null };

/** AI 한 줄 브리핑. 한도·오류·빈 답이면 null — 결산은 AI 없이도 저장한다. */
async function briefingFor(userId: string, stats: Summary["stats"], doneTitles: string[]): Promise<string | null> {
  const prompt = briefingPrompt(stats, doneTitles);
  if (!prompt) return null;
  try {
    const meter = await meterFor(userId, "video-curate", { checkAllowList: false });
    if (meter.blocked) return null;
    const text = await requestOpenAI({ ...prompt, maxTokens: BRIEFING_MAX_TOKENS, jsonSchema: BRIEFING_SCHEMA, timeoutMs: BRIEFING_TIMEOUT_MS }, meter);
    return normalizeBriefing(JSON.parse(text));
  } catch {
    return null;
  }
}

/** 그 day의 today 항목·시청 기록·카테고리로 통계를 만든다. 항목이 없으면 null. */
async function computeSummary(admin: Admin, userId: string, day: string): Promise<Summary | null> {
  const items = must(
    await admin.from("video_items").select("video_id, kind").eq("user_id", userId).eq("day", day).eq("slot", "today"),
    "video_items(summary)"
  ) as { video_id: string; kind: VideoKind }[];
  if (items.length === 0) return null;
  const videos: { videoId: string; category: string | null; title: string }[] = [];
  const watch: { videoId: string; status: WatchStatus; watchedS: number }[] = [];
  for (const part of chunks(items.map((i) => i.video_id), IN_CHUNK)) {
    const vs = must(
      await admin.from("videos").select("video_id, category, title").eq("user_id", userId).in("video_id", part),
      "videos(summary)"
    ) as { video_id: string; category: string | null; title: string | null }[];
    vs.forEach((v) => videos.push({ videoId: v.video_id, category: v.category, title: v.title ?? "" }));
    const ws = must(
      await admin.from("video_watch").select("video_id, status, watched_s").eq("user_id", userId).in("video_id", part),
      "video_watch(summary)"
    ) as { video_id: string; status: WatchStatus; watched_s: number }[];
    ws.forEach((w) => watch.push({ videoId: w.video_id, status: w.status, watchedS: w.watched_s }));
  }
  const rows = watchRowsFor(items.map((i) => ({ videoId: i.video_id, kind: i.kind })), videos, watch);
  const stats = dayStats(rows);
  const title = new Map(videos.map((v) => [v.videoId, v.title]));
  const doneTitles = rows.filter((r) => r.status === "done" && r.kind === "normal").map((r) => title.get(r.videoId) ?? "").filter(Boolean);
  return { stats, briefing: await briefingFor(userId, stats, doneTitles) };
}

/** 예약/요청 실행: 어제 결산이 없을 때만 만든다. */
async function ensureSummary(admin: Admin, userId: string, day: string): Promise<void> {
  const existing = must(
    await admin.from("video_summaries").select("day").eq("user_id", userId).eq("day", day).maybeSingle(),
    "video_summaries(exists)"
  );
  if (existing) return;
  const s = await computeSummary(admin, userId, day);
  if (!s) return;
  must(
    await admin.from("video_summaries").upsert(
      { user_id: userId, day, stats: s.stats, briefing: s.briefing },
      { onConflict: "user_id,day", ignoreDuplicates: true }
    ),
    "video_summaries(insert)"
  );
}

/** 오늘 시청 마치기: 그 day 결산을 만들거나 다시 계산한다. seen_at은 건드리지 않고, 브리핑이 실패하면 이전 브리핑을 남긴다. */
async function finishSummary(admin: Admin, userId: string, day: string): Promise<Summary | null> {
  const s = await computeSummary(admin, userId, day);
  if (!s) return null;
  const row: Record<string, unknown> = { user_id: userId, day, stats: s.stats };
  if (s.briefing !== null) row.briefing = s.briefing;
  must(await admin.from("video_summaries").upsert(row, { onConflict: "user_id,day" }), "video_summaries(upsert)");
  const saved = must(
    await admin.from("video_summaries").select("stats, briefing").eq("user_id", userId).eq("day", day).maybeSingle(),
    "video_summaries(read)"
  ) as Summary | null;
  return saved ?? s;
}

// ── 2·7. 사용자 하나 처리 ─────────────────────────────────

async function setRun(admin: Admin, userId: string, day: string, status: "running" | "done" | "failed", error: string | null) {
  must(
    await admin.from("video_runs").upsert(
      {
        user_id: userId,
        day,
        status,
        error,
        // 시작할 때만 started_at을 새로 쓴다. 끝낼 때는 그대로 둔다.
        ...(status === "running" ? { started_at: new Date().toISOString() } : {}),
        finished_at: status === "running" ? null : new Date().toISOString(),
      },
      { onConflict: "user_id,day" }
    ),
    "video_runs"
  );
}

async function runForUser(admin: Admin, userId: string, day: string, clock: Clock): Promise<Added> {
  try {
    await ensureSummary(admin, userId, prevDayKey(day));
  } catch {
    // 결산이 실패해도 오늘 목록은 만든다. 다음 실행 때 다시 시도한다.
  }
  try {
    // 이전 실행이 벽시계 한도에 끊겨 'running'으로 남았어도(앱은 10분 지나면 실패로 본다) 여기서 새로 덮어쓴다.
    await setRun(admin, userId, day, "running", null);
    await collectFeeds(admin, userId);
    let scopeError: string | null = null;
    try {
      await checkMeta(admin, userId, clock);
    } catch (e) {
      if (!(e instanceof Error && e.message === YOUTUBE_SCOPE_ERROR)) throw e;
      scopeError = YOUTUBE_SCOPE_ERROR; // 이미 확인된 영상으로 목록은 만들고, 실행은 실패로 남긴다
    }
    const interests = await loadInterests(admin, userId);
    const useAi = hasInterests(interests);
    if (interests && useAi) await judgeVideos(admin, userId, interests, clock);
    const added = await buildDay(admin, userId, day, { useAi });
    await setRun(admin, userId, day, scopeError ? "failed" : "done", scopeError);
    return added;
  } catch (e) {
    const msg = (e instanceof Error ? e.message : String(e)).slice(0, 300);
    try {
      await setRun(admin, userId, day, "failed", msg);
    } catch {
      // 기록마저 실패하면 응답만 계속
    }
    return { today: 0, review: 0 };
  }
}

Deno.serve(async (req) => {
  const clock: Clock = { startedAt: Date.now() };
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  let body: { action?: unknown; day?: unknown } = {};
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === "object") body = parsed;
  } catch {
    // 본문이 없으면 보통 실행
  }

  if (body.action === "finish") {
    // 마치기는 앱의 사용자 요청만(예약 헤더로는 안 된다).
    let userId: string | null;
    try {
      userId = await jwtUser(req, admin);
    } catch {
      return json({ error: "db_error" }, 500);
    }
    if (!userId) return json({ error: "unauthorized" }, 401);
    const finishDay = body.day;
    if (!canFinishDay(finishDay, videoDayKey(Date.now()))) return json({ error: "bad_day" }, 400);
    try {
      const summary = await finishSummary(admin, userId, finishDay);
      return json({ ok: true, day: finishDay, summary }, 200);
    } catch {
      return json({ error: "db_error" }, 500);
    }
  }

  let users: string[] | null;
  try {
    users = await resolveUsers(req, admin);
  } catch {
    return json({ error: "db_error" }, 500);
  }
  if (!users) return json({ error: "unauthorized" }, 401);

  const day = videoDayKey(Date.now());
  const added: Added = { today: 0, review: 0 };
  for (const userId of users) {
    const r = await runForUser(admin, userId, day, clock);
    added.today += r.today;
    added.review += r.review;
  }
  return json({ ok: true, day, added }, 200);
});
