// 오늘의 영상 모으기 Edge Function (1단계: AI 없이).
//  1) 인증: x-video-cron 헤더가 VIDEO_CRON_SECRET과 같으면 예약 모드(채널이 있는 모든 사용자),
//     아니면 Authorization JWT의 사용자 하나. DB는 service role client로만 읽고 쓴다.
//  2) 사용자마다: video_runs running → RSS로 새 영상 모으기 → videos.list로 길이·생방송 확인
//     → (Task 9: AI 판정 자리) → 오늘 목록 만들기 → video_runs done/failed.
//  응답: { ok: true, day, added: { today, review } }
//
// 배포(아직 안 함):
//   supabase secrets set VIDEO_CRON_SECRET=...   (GOOGLE_CLIENT_ID/SECRET은 google-token-refresh와 공유)
//   supabase functions deploy video-curate

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import {
  freshEntries,
  guessKind,
  isLive,
  parseIsoDuration,
  parseRss,
  planRun,
  videoDayKey,
  type Candidate,
  type ChannelRow,
  type RssEntry,
  type VideoKind,
} from "../_shared/videoCuration.ts";
import { accessTokenFor } from "../_shared/googleAccess.ts";

type Admin = SupabaseClient;
type Added = { today: number; review: number };

const FEED_PARALLEL = 4;
const FEED_TIMEOUT_MS = 8000;
const SHORTS_TIMEOUT_MS = 5000;
const META_BATCH = 50;
const UNCHECKED_LIMIT = 500;
const CANDIDATE_LIMIT = 300; // 최근 확인된 영상 중 이만큼만 후보로 본다(PostgREST 1000줄 상한 아래)
const IN_CHUNK = 100;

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
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data, error } = await admin.auth.getUser(jwt);
  if (error || !data.user) return null;
  return [data.user.id];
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

async function applyMeta(admin: Admin, userId: string, videoId: string, item: YtItem | undefined, now: string): Promise<void> {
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

  const ok = durationS !== null && durationS <= 180 ? await shortsUrlOk(videoId) : null;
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

/** checked_at 없는 영상을 50개씩 videos.list로 확인한다. 토큰·API가 실패하면 이번엔 건너뛴다(RSS 정보만 남음). */
async function checkMeta(admin: Admin, userId: string): Promise<void> {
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

  let token: string;
  try {
    token = await accessTokenFor(admin, userId);
  } catch {
    return; // google_not_linked: 다음 실행 때 다시
  }

  for (const ids of chunks(rows.map((r) => r.video_id), META_BATCH)) {
    let items: YtItem[];
    try {
      const url =
        "https://www.googleapis.com/youtube/v3/videos?part=contentDetails,snippet,liveStreamingDetails&maxResults=50&id=" +
        ids.map(encodeURIComponent).join(",");
      const res = await fetchWithTimeout(url, { headers: { Authorization: `Bearer ${token}` } }, FEED_TIMEOUT_MS);
      if (!res.ok) return;
      const body = await res.json();
      items = Array.isArray(body?.items) ? body.items : [];
    } catch {
      return;
    }
    const byId = new Map(items.map((it) => [it.id, it]));
    const now = new Date().toISOString();
    await pool(ids, FEED_PARALLEL, (id) => applyMeta(admin, userId, id, byId.get(id), now));
  }
}

// ── (Task 9 자리) AI 판정 ──────────────────────────────────
// checkMeta 다음, buildDay 앞에서 judged_at 없는 영상을 판정하고 buildDay를 useAi:true로 부른다.

// ── 6. 오늘 목록 만들기 ───────────────────────────────────

/** 확인된 영상 중 아직 video_items에 없는 것을 오늘 day로 넣는다. 이미 있는 항목(오늘 today·review)은 건드리지 않는다. */
async function buildDay(admin: Admin, userId: string, day: string, opts: { useAi: boolean }): Promise<Added> {
  const vids = must(
    await admin
      .from("videos")
      .select("video_id, channel_id, kind, published_at, verdict, score")
      .eq("user_id", userId)
      .not("checked_at", "is", null)
      .eq("live", false)
      .not("kind", "is", null)
      .order("published_at", { ascending: false })
      .limit(CANDIDATE_LIMIT),
    "videos(candidates)"
  ) as { video_id: string; channel_id: string; kind: VideoKind; published_at: string; verdict: Candidate["verdict"]; score: number | null }[];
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

  const cands: Candidate[] = vids
    .filter((v) => !placed.has(v.video_id))
    .map((v) => ({
      videoId: v.video_id,
      channelId: v.channel_id,
      kind: v.kind,
      publishedAt: v.published_at,
      verdict: v.verdict ?? null,
      score: v.score ?? 0,
    }));
  if (cands.length === 0) return { today: 0, review: 0 };

  const todayRows = must(
    await admin.from("video_items").select("kind").eq("user_id", userId).eq("day", day).eq("slot", "today"),
    "video_items(today)"
  ) as { kind: VideoKind }[];
  const todayCount: Record<VideoKind, number> = { normal: 0, shorts: 0 };
  todayRows.forEach((r) => {
    if (r.kind === "normal" || r.kind === "shorts") todayCount[r.kind] += 1;
  });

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

// ── (Task 10 자리) 전날 요약 ───────────────────────────────
// runForUser 맨 앞에서 전날 video_summaries를 만들고, 본문 { action: 'finish', day }는 Deno.serve에서 따로 갈라 처리한다.

// ── 2·7. 사용자 하나 처리 ─────────────────────────────────

async function setRun(admin: Admin, userId: string, day: string, status: "running" | "done" | "failed", error: string | null) {
  must(
    await admin.from("video_runs").upsert(
      {
        user_id: userId,
        day,
        status,
        error,
        finished_at: status === "running" ? null : new Date().toISOString(),
      },
      { onConflict: "user_id,day" }
    ),
    "video_runs"
  );
}

async function runForUser(admin: Admin, userId: string, day: string): Promise<Added> {
  try {
    await setRun(admin, userId, day, "running", null);
    await collectFeeds(admin, userId);
    await checkMeta(admin, userId);
    const added = await buildDay(admin, userId, day, { useAi: false });
    await setRun(admin, userId, day, "done", null);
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
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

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
    const r = await runForUser(admin, userId, day);
    added.today += r.today;
    added.review += r.review;
  }
  return json({ ok: true, day, added }, 200);
});
