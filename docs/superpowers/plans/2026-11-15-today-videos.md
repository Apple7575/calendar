# 오늘의 영상 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 배움 탭 안에 '오늘의 영상'을 만든다: 고른 유튜브 채널의 새 영상을 새벽 4시에 서버가 모아 AI로 고르고, 앱은 정해진 목록을 앱 안에서 재생하며 본 시간을 시간 보관함 남은 시간에서 뺀다.

**Architecture:** 순수 로직은 `supabase/functions/_shared/videoCuration.ts` 한 파일(의존성 없음)에 두고 앱(Metro)과 서버(Deno)와 jest가 같이 쓴다. 서버 함수 `video-curate`가 RSS·YouTube API·OpenAI로 목록을 만들어 Supabase 표에 쓰고, 앱은 supabase-js로 그 표를 읽고 쓴다(RLS 본인만). 재생은 react-native-webview + YouTube iframe API, 시간 차감은 스크린타임 네이티브 모듈에 새 `setVideoUse(day, minutes)`를 더한다.

**Tech Stack:** Expo SDK 54 / React Native / TypeScript, React Navigation native-stack, Supabase (Postgres + RLS + Edge Functions Deno), OpenAI (기존 `_shared/models.ts`, `aiUsageClient.ts`), Swift (expo module), jest.

## Global Constraints

- 설계 문서: `docs/superpowers/specs/2026-11-15-today-videos-design.md` — 모든 화면 문구·규칙은 여기 따른다.
- 작업 위치: worktree `C:/Users/SSAFY/orca/workspaces/routine/claude/todayvideos`, 브랜치 `feature/claude-today-videos`. calendar 본 checkout(develop)은 건드리지 않는다(WIP 있음, reset/stash/clean 금지).
- 커밋: 검사 결과를 읽은 뒤에만. 메시지 끝에 Co-Authored-By나 AI 서명 줄을 넣지 않는다. push 금지.
- 배포 금지: `supabase functions deploy`, `supabase db push`, 마이그레이션 원격 적용, pg_cron 등록, EAS build 모두 하지 않는다(대표님 승인 필요). 파일만 만든다.
- 키: `.env`·키 파일을 찾거나 출력하지 않는다. service_role 키는 앱 코드에 절대 넣지 않는다(서버 함수의 `Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')`만 허용).
- 검사 실행은 반드시 CPU 잠금 실행기로:
  `& C:/Users/SSAFY/Desktop/routine-portfolio/ops/run-routine-check.ps1 -Mode jest -ProjectPath C:/Users/SSAFY/orca/workspaces/routine/claude/todayvideos -TestsJson '["src/__tests__/x.test.ts"]' -WaitSeconds 50`
  (`-Mode typecheck`는 TestsJson 없이). 테스트 목록을 비우면 CHECK_ERROR.
- 코드 스타일: 기존 파일처럼 촘촘한 한 줄 스타일 허용, 화면 문구는 한국어 존댓말 '~요'. 주석은 한국어 짧게.
- 대상 기기 iPhone 13 Pro 하나. 웹(`*.web.tsx`)은 깨지지만 않으면 된다.
- 하루 경계: 앱의 `todayKey()`(새벽 4시, 기기 시간대 = Asia/Seoul)와 같은 날짜 문자열 `YYYY-MM-DD`. 서버는 `videoDayKey(ms)` = KST 기준 (ms − 4h)의 날짜.
- 제한: 일반 30, 쇼츠 10. 라이브·예정·다시보기 제외. 등록 이전 영상 제외. 관심 없음 영상은 다시 넣지 않는다.

---

## File Structure

| 파일 | 책임 |
|---|---|
| `supabase/functions/_shared/videoCuration.ts` | 순수 로직: 타입, 날짜 키, RSS 파싱, 라이브/쇼츠 판별, 하루 목록 만들기, 교체, 결산 계산, AI 응답 정리 |
| `supabase/migrations/20261115000100_today_videos.sql` | 표 7개 + RLS |
| `supabase/cron/video-curate.sql` | pg_cron 등록 SQL(적용은 대표님 승인 뒤) |
| `supabase/functions/_shared/googleAccess.ts` | 서버: google_tokens refresh_token → access token |
| `supabase/functions/video-curate/index.ts` | 서버 함수: 사용자 요청(JWT) 또는 예약(비밀 헤더)으로 수집·판단·목록·결산 |
| `modules/routine-screen-time/ios/ScreenTimeState.swift` + `targets/screentime/ScreenTimeState.swift` (두 파일 동일 유지) | `videoUse`, `videoUseByDay`, netGranted·이월·초기화·snapshot |
| `modules/routine-screen-time/ios/RoutineScreenTimeModule.swift` | `setVideoUse` 함수 |
| `src/lib/screenTime.ts` | `setScreenTimeVideoUse`, status 타입 |
| `src/lib/playLog.ts`, `src/lib/commitments.ts`, `src/lib/timeWallet.ts`, `src/lib/walletPenaltyDetails.ts`, `src/features/routine/WalletPenaltyDetails.tsx` | JS 이월 계산에 영상 사용 포함, 보관함 줄 '앱 안 영상' |
| `src/lib/auth.ts` | 로그인 범위에 youtube.readonly |
| `src/lib/videos/videoApi.ts` | 앱 쪽 표 읽기/쓰기, 함수 호출, 구독 목록 |
| `src/lib/videos/useVideoMeter.ts` | 재생 초 → 분 → `setScreenTimeVideoUse`, 0분 감지 |
| `src/features/videos/*.tsx` | 화면: 카드, 허브(위쪽 탭 4개), 오늘, 미리보기, 재생, 검토함, 보관함, 설정, 결산 |
| `src/navigation/types.ts`, `RootNavigator.tsx`, `src/lib/screenNames.ts` | 새 화면 등록 |
| `src/features/routine/LearnHomeScreen.tsx` | 맨 위 '오늘의 영상' 카드 |

---

## Stage 1

### Task 1: 순수 로직 `videoCuration.ts`

**Files:**
- Create: `supabase/functions/_shared/videoCuration.ts`
- Test: `src/__tests__/videoCuration.test.ts`

**Interfaces — Produces (정확히 이 이름):**

```ts
export const LIMITS={normal:30,shorts:10} as const;
export type VideoKind='normal'|'shorts';
export type Verdict='fit'|'unsure'|'unfit';
export type ReviewReason='uncertain'|'overflow'|'ai_failed';
export type WatchStatus='unwatched'|'watching'|'done'|'not_interested';
export type Candidate={videoId:string;channelId:string;kind:VideoKind;publishedAt:string;verdict:Verdict|null;score:number;aiFailed?:boolean};
export type Placement={videoId:string;kind:VideoKind;slot:'today'|'review';reason:ReviewReason|null;aiRank:number|null};
export type RssEntry={videoId:string;channelId:string;title:string;publishedAt:string};
export type VideoMeta={videoId:string;durationS:number|null;liveBroadcastContent:string|null;hasLiveDetails:boolean};
export type WatchRow={videoId:string;kind:VideoKind;status:WatchStatus;watchedS:number;category:string|null};
export type DayStats={normal:{done:number;total:number;watchedS:number};shorts:{done:number;watchedS:number};byCategory:Record<string,number>};
export function videoDayKey(ms:number):string;              // KST(ms−4h) 날짜 'YYYY-MM-DD'
export function parseRss(xml:string):RssEntry[];             // <entry>의 yt:videoId, yt:channelId, title, published
export function parseIsoDuration(s:string|null|undefined):number|null; // 'PT1H2M3S' → 3723
export function isLive(m:VideoMeta):boolean;                 // live/upcoming 또는 liveStreamingDetails 있으면 true
export function guessKind(durationS:number|null,shortsUrlOk:boolean|null):VideoKind; // ≤180 && ok===true → shorts; ok===null && ≤60 → shorts
export function placeDay(cands:Candidate[],opts:{blocked:Set<string>;useAi:boolean}):Placement[];
export function swapIn(today:Placement[],incoming:Placement,outId:string|null):{today:Placement[];toReview:Placement|null};
export function dayStats(rows:WatchRow[]):DayStats;
export function normalizeJudgement(raw:unknown,ids:string[]):Record<string,{verdict:Verdict;score:number;category:string;preview:{topic:string;summary:string;relevance:string}|null}>;
```

규칙:
- `placeDay`: `blocked`(관심 없음) 제외. `useAi=false`(1단계)면 모두 적합 취급, 점수 대신 `publishedAt` 최신순. `useAi=true`면 `unfit` 제외, `aiFailed` → review/`ai_failed`, `unsure` → review/`uncertain`, `fit`은 score 내림차순(같으면 최신순)으로 kind별 한도까지 today, 넘치면 review/`overflow`. today의 `aiRank`는 kind별 1부터, review는 null.
- `swapIn`: incoming의 kind 한도 안이면 끝에 추가(toReview null). 꽉 찼으면 `outId`(같은 kind) 빼고 그 자리에 incoming, 빠진 것은 `{slot:'review',reason:'overflow',aiRank:null}`. 꽉 찼는데 outId 없거나 다른 kind면 `throw new Error('바꿀 영상을 골라 주세요.')`.
- `dayStats`: normal total=normal 행 수(관심 없음 제외), done=status 'done', watchedS 합; shorts 동일(total 없음); byCategory = normal의 category(null→'기타')별 watchedS 합.
- `normalizeJudgement`: `raw`가 `{items:[{id,verdict,score,category,topic,summary,relevance}]}` 모양일 때 ids에 있는 것만, verdict 밖 값→'unsure', score 0~100으로 자르고 정수, 문자열은 trim+최대 300자, topic/summary 비면 preview null. 모양이 틀리면 `{}`.

- [ ] **Step 1: 실패하는 테스트 작성** — 위 규칙마다 최소 1개: videoDayKey(KST 03:59 → 전날, 04:00 → 당일), parseRss(샘플 XML 2개 entry), parseIsoDuration('PT1H2M3S'=3723, 'P0D'=0, 잘못된 값 null), isLive 3가지, guessKind 4가지, placeDay(35개 normal + 12 shorts → 30/10 today, 나머지 overflow; blocked 제외; useAi=true에서 unsure/unfit/aiFailed), swapIn(자리 있음/교체/예외), dayStats, normalizeJudgement(범위 밖 값·없는 id·잘못된 모양).
- [ ] **Step 2: 실행해 실패 확인** (CPU 잠금 실행기, `src/__tests__/videoCuration.test.ts`)
- [ ] **Step 3: 구현** — 외부 import 없음(Deno·Metro 둘 다에서 동작). RSS는 정규식으로 `<entry>…</entry>`를 잘라 각 태그를 읽고 `&amp;` 등 5개 엔티티를 풀어 준다.
- [ ] **Step 4: 통과 확인 + typecheck**
- [ ] **Step 5: 커밋** `feat(videos): pure curation core shared by app and server`

### Task 2: 네이티브 영상 사용 분(`setVideoUse`)과 JS 이월 계산

**Files:**
- Modify: `modules/routine-screen-time/ios/ScreenTimeState.swift`, 그리고 같은 내용을 `targets/screentime/ScreenTimeState.swift`에 복사(작업 후 `diff -q`로 동일 확인)
- Modify: `modules/routine-screen-time/ios/RoutineScreenTimeModule.swift`
- Modify: `src/lib/screenTime.ts`, `src/lib/playLog.ts`, `src/lib/commitments.ts`, `src/lib/timeWallet.ts`, `src/lib/walletPenaltyDetails.ts`, `src/features/routine/WalletPenaltyDetails.tsx`
- Test: `src/__tests__/videoUseWallet.test.ts` (+ 기존 `timeWalletRows`, `walletPenaltyDetails`, `commitments` 관련 테스트가 계속 통과)

**Interfaces — Produces:**
```ts
// src/lib/screenTime.ts
export async function setScreenTimeVideoUse(day:string,minutes:number):Promise<void>; // native 없으면 조용히 반환
// ScreenTimeStatus에 추가: supportsVideoUse?:boolean; videoUseMinutes?:number; videoUseByDay?:Record<string,number>;
// PlayLog에 추가: videoUse?:Record<string,number>  (status.videoUseByDay를 consumed처럼 복사, 같은 60일 한도)
```

Swift (Windows라 컴파일 불가 → 기존 문법만 흉내 내고, 새 타입·API 쓰지 말 것):
- `ScreenTimeState`에 `var videoUse: Int? = nil`, `var videoUseByDay: [String: Int]? = nil` (Codable 기존 필드와 같은 방식; 옵셔널이라 기존 JSON 그대로 읽힘).
- `netGranted`: `max(0, paid합 - penalty - debtIn - (state.videoUse ?? 0))`.
- 새벽 4시 블록(`state.rewardMode == true` 안): `state.debtIn = min(60, max(0, (state.penalty ?? 0) + (state.debtIn ?? 0) + state.consumed + (state.videoUse ?? 0) - total))`, consumedByDay와 같은 방식으로 `videoUseByDay[state.day] = state.videoUse ?? 0`(0이면 넣지 않아도 됨) + 같은 한도. 블록 밖 초기화 줄들에 `state.videoUse = nil`.
- `snapshot`에 `"supportsVideoUse": true`, `"videoUseMinutes": state.videoUse ?? 0`, `"videoUseByDay": state.videoUseByDay ?? [:]`.
- Module: `AsyncFunction("setVideoUse") { (day: String, minutes: Int) throws -> Void in try ScreenTimeService.setVideoUse(day: day, minutes: minutes) }`, `ScreenTimeService.setVideoUse`: `try requireAuthorization()`, `try ScreenTimeStorage.update { state in guard day == state.day, state.enabled, state.rewardMode == true else { return }; guard minutes >= 0 else { throw ScreenTimeStorage.failure("영상 사용 시간을 확인해 주세요.") }; state.videoUse = max(state.videoUse ?? 0, minutes); state.granted = ScreenTimeStorage.netGranted(state); ScreenTimeStorage.dropExhaustedUse(&state); ScreenTimeStorage.apply(state) }` — `syncRewards`와 같은 모양으로, 실제 함수 시그니처는 파일에서 확인해 맞춘다.

JS:
- `carriedDebt`/`carryBreakdown`: `used`에 그날 `playLog.videoUse[day]??0`을 더한다. `carryBreakdown` 반환에 `video:number` 추가(쓴 시간 used는 앱 사용만, 식 raw=penalty+before+used+video−earned).
- `carryText`: video>0이면 "… + 쓴 시간 N분 + 앱 안 영상 M분 − 모은 시간 …".
- `timeWallet.ts` 오늘 줄: `status.videoUseMinutes>0`이면 '앱 안 영상' −M분 줄.
- `walletPenaltyDetails`의 휴대폰-앱 불일치 비교가 영상 분 때문에 틀어지지 않게 같은 식을 쓴다.

- [ ] Step 1: 테스트 작성(carriedDebt가 videoUse를 더함, 60 상한, carryBreakdown.video, timeWallet 줄, playLog가 videoUseByDay를 복사·정리, setScreenTimeVideoUse가 native 없을 때 throw 안 함) → 실패 확인
- [ ] Step 2: JS 구현 → 통과, 관련 기존 테스트(`timeWalletRows`, `walletPenaltyDetails`, `playLog`, `commitments`/`carriedDebt` 포함 파일 grep) 통과
- [ ] Step 3: Swift 수정, 두 ScreenTimeState 동일 확인, 괄호·`try` 짝 눈으로 재확인
- [ ] Step 4: typecheck, 커밋 `feat(screen-time): count in-app video minutes against the balance and the carried debt`

### Task 3: 서버 표와 예약 SQL

**Files:**
- Create: `supabase/migrations/20261115000100_today_videos.sql`, `supabase/cron/video-curate.sql`
- Test: `src/__tests__/videoSchema.test.ts` (SQL 텍스트를 읽어 표 7개·`enable row level security` 7개·정책이 `auth.uid() = user_id`인지 확인; 기존 `aiUsageServer.test.ts`처럼 fs로 읽기)

표(모두 `user_id uuid not null references auth.users on delete cascade`, RLS on, 정책 `for all using (auth.uid()=user_id) with check (auth.uid()=user_id)`):
```sql
video_channels(user_id, channel_id text, title text not null, thumb text, registered_at timestamptz not null default now(), enabled boolean not null default true, primary key(user_id,channel_id))
video_interests(user_id primary key, categories text[] not null default '{}', likes text not null default '', formats text not null default '', excludes text not null default '', extra text not null default '', updated_at timestamptz not null default now())
videos(user_id, video_id text, channel_id text not null, title text not null, description text not null default '', thumb text, published_at timestamptz not null, duration_s int, kind text check (kind in ('normal','shorts')), live boolean not null default false, verdict text check (verdict in ('fit','unsure','unfit')), score int, category text, preview jsonb, ai_error text, checked_at timestamptz, judged_at timestamptz, primary key(user_id,video_id))
video_items(user_id, video_id text, day date not null, kind text not null, slot text not null check (slot in ('today','review')), reason text check (reason in ('uncertain','overflow','ai_failed')), ai_rank int, user_rank int, primary key(user_id,video_id))
video_watch(user_id, video_id text, status text not null default 'unwatched' check (status in ('unwatched','watching','done','not_interested')), position_s int not null default 0, watched_s int not null default 0, completed_at timestamptz, updated_at timestamptz not null default now(), primary key(user_id,video_id))
video_summaries(user_id, day date, stats jsonb not null, briefing text, created_at timestamptz not null default now(), seen_at timestamptz, primary key(user_id,day))
video_runs(user_id, day date, status text not null check (status in ('running','done','failed')), error text, finished_at timestamptz, primary key(user_id,day))
```
인덱스: `video_items(user_id, day)`, `video_items(user_id, slot)`.

`supabase/cron/video-curate.sql`: `pg_cron`·`pg_net` 확장, 매일 19:00 UTC(=04:00 KST)에 `net.http_post(url:='https://<project-ref>.supabase.co/functions/v1/video-curate', headers:=jsonb_build_object('x-video-cron', <vault secret 'video_cron_secret'>, 'Content-Type','application/json'), body:='{}')`. `<project-ref>`는 주석으로 "적용 전에 채움"이라고 두고(프로젝트 ref는 비밀이 아니지만 파일을 뒤지지 않는다), vault에서 읽는 형태(`select decrypted_secret from vault.decrypted_secrets where name='video_cron_secret'`). 파일 머리 주석: "대표님 승인 뒤 SQL 편집기에서 한 번 실행".

- [ ] 테스트 → 실패 → SQL 작성 → 통과 → 커밋 `feat(videos): tables, row security and the 04:00 schedule script`

### Task 4: 서버 함수 `video-curate` (1단계: AI 없이)

**Files:**
- Create: `supabase/functions/_shared/googleAccess.ts`, `supabase/functions/video-curate/index.ts`
- Modify: `supabase/functions/google-token-refresh/index.ts` → 토큰 교환 부분을 `googleAccess.ts`로 옮겨 같이 쓰기(동작 동일)
- Test: `src/__tests__/videoCurateCore.test.ts` — index.ts의 흐름 중 순수 부분은 `_shared/videoCuration.ts`에 있으므로, 여기서는 `googleAccess.ts`의 순수 helper(응답 파싱)와 `videoCuration`을 조합한 `planRun`(아래) 테스트

추가 순수 함수(Task 1 파일에 더함):
```ts
export type ChannelRow={channelId:string;registeredAt:string;enabled:boolean};
export function freshEntries(entries:RssEntry[],channels:ChannelRow[],known:Set<string>):RssEntry[]; // enabled 채널, publishedAt>=registeredAt, known(이미 videos에 있음) 제외
```

함수 흐름(index.ts):
1. 인증: 헤더 `x-video-cron`이 `Deno.env.get('VIDEO_CRON_SECRET')`와 같으면 예약 모드(→ `video_channels`가 있는 모든 user_id 처리). 아니면 `Authorization` JWT로 `auth.getUser` → 그 사용자 하나. 둘 다 아니면 401. DB 접근은 service role client(서버 안에서만).
2. 사용자마다 `day=videoDayKey(Date.now())`. `video_runs` upsert running.
3. 켜진 채널마다 `https://www.youtube.com/feeds/videos.xml?channel_id=…` (병렬 4개, 각 8초 timeout) → `parseRss` → `freshEntries`.
4. 새 영상 + 아직 `checked_at` 없는 영상들을 50개씩 `videos.list?part=contentDetails,snippet,liveStreamingDetails&id=…` (access token: `googleAccess.ts`의 `accessTokenFor(admin,userId)`), 실패하면 이번엔 건너뛰고 RSS 정보만 저장(checked_at null → 목록에 안 넣음).
5. `isLive` → `live=true`로 저장하고 후보에서 제외. 길이 ≤180이면 `fetch('https://www.youtube.com/shorts/'+id,{method:'HEAD',redirect:'manual'})` status 200 → ok=true, 3xx → false, 오류 → null. `guessKind`.
6. 후보 = 오늘 day로 아직 `video_items`에 없는 확인된 영상 + 기존 review 항목은 그대로 둔다. `blocked` = `video_watch.status='not_interested'`. `placeDay(cands,{blocked,useAi:false})` 결과 중 today 슬롯은 이미 오늘 today인 개수를 빼고 남은 자리만큼만 넣고 나머지는 review/overflow (같은 날 두 번 불려도 기존 today는 그대로).
7. `video_items` upsert, `video_runs` done. 예외는 사용자별로 잡아 failed+error(앞 300자).
8. 응답 `{ok:true,day,added:{today:n,review:m}}`.

`googleAccess.ts`: `export async function accessTokenFor(admin, userId):Promise<string>` — `google_tokens`에서 refresh_token 읽고 `https://oauth2.googleapis.com/token`에 grant_type=refresh_token (GOOGLE_CLIENT_ID/SECRET env). 실패 시 `throw new Error('google_not_linked')`. google-token-refresh가 하던 `invalid_grant` 시 행 삭제는 거기에만 남긴다.

- [ ] freshEntries 테스트 → 실패 → 구현 → 통과
- [ ] index.ts·googleAccess.ts 작성, google-token-refresh 리팩터(기존 테스트 있으면 통과 확인)
- [ ] typecheck(Deno 파일은 tsconfig 밖이면 무시됨 — `npx tsc` 범위 확인만), 커밋 `feat(videos): video-curate function collects new uploads and builds the day`

### Task 5: 앱 데이터 층과 유튜브 권한

**Files:**
- Modify: `src/lib/auth.ts` (scopes에 `https://www.googleapis.com/auth/youtube.readonly` 추가 — 공백 구분 문자열이면 공백으로 이어 붙임)
- Create: `src/lib/videos/videoApi.ts`
- Test: `src/__tests__/videoApi.test.ts` (supabase·getAccessToken·fetch mock)

**Produces:**
```ts
export type VideoCard={videoId:string;title:string;channelTitle:string;thumb:string|null;durationS:number|null;kind:VideoKind;status:WatchStatus;positionS:number;watchedS:number;slot:'today'|'review';reason:ReviewReason|null;day:string;rank:number;preview:{topic:string;summary:string;relevance:string}|null;category:string|null};
export async function loadToday(day:string):Promise<{normal:VideoCard[];shorts:VideoCard[];run:{status:'running'|'done'|'failed';error:string|null}|null}>; // rank = user_rank ?? ai_rank, 오름차순; not_interested 제외
export async function loadReview():Promise<VideoCard[]>;
export async function loadArchive(beforeDay:string,limitDays?:number):Promise<{day:string;done:VideoCard[];missed:VideoCard[];summary:DaySummary|null}[]>;
export async function saveWatch(videoId:string,patch:{status?:WatchStatus;positionS?:number;watchedS?:number}):Promise<void>; // upsert, done이면 completed_at=now
export async function reorder(day:string,kind:VideoKind,ids:string[]):Promise<void>; // user_rank=index+1
export async function moveToToday(videoId:string,outId:string|null,day:string):Promise<void>; // swapIn 결과대로 video_items 업데이트
export async function runCurate():Promise<void>; // supabase.functions.invoke('video-curate')
export type SubscriptionChannel={channelId:string;title:string;thumb:string|null};
export async function fetchSubscriptions():Promise<SubscriptionChannel[]>; // getAccessToken → subscriptions.list mine=true part=snippet maxResults=50 페이지 끝까지
export async function loadChannels():Promise<{channelId:string;title:string;thumb:string|null;enabled:boolean;registeredAt:string}[]>;
export async function saveChannel(ch:SubscriptionChannel,enabled:boolean):Promise<void>; // 처음 넣을 때만 registered_at=now
export type Interests={categories:string[];likes:string;formats:string;excludes:string;extra:string};
export async function loadInterests():Promise<Interests>; export async function saveInterests(i:Interests):Promise<void>;
export type DaySummary={day:string;stats:DayStats;briefing:string|null;seenAt:string|null};
export async function loadUnseenSummary():Promise<DaySummary|null>; export async function markSummarySeen(day:string):Promise<void>;
export async function finishDay(day:string):Promise<void>; // supabase.functions.invoke('video-curate',{body:{action:'finish',day}})
export const VIDEO_CATEGORIES=['AI / 딥러닝','프로그래밍','로봇 / 피지컬 AI','우주 / 과학','여행','경제 / 비즈니스','기타'] as const;
```
오프라인: `saveWatch` 실패 시 AsyncStorage 키 `videoWatchQueue`에 쌓고, `flushWatchQueue()`를 `loadToday` 앞에서 호출(export).

- [ ] 테스트(정렬, not_interested 제외, saveWatch upsert 모양, 실패 시 큐, moveToToday 교체, fetchSubscriptions 페이지 넘김) → 실패 → 구현 → 통과 → 커밋 `feat(videos): app data layer and the YouTube read scope`

### Task 6: 화면 뼈대 — 배움 카드, 허브, 오늘 탭

**Files:**
- Modify: `src/navigation/types.ts`(`TodayVideos:{tab?:'today'|'review'|'archive'|'settings'}|undefined`, `VideoPreview:{videoId:string}`, `VideoPlayer:{videoId:string}`), `src/navigation/RootNavigator.tsx`(Guarded 패턴 그대로 등록, Player는 `gestureEnabled:false` 아님·`headerShown:false`), `src/lib/screenNames.ts`(오늘의 영상/영상 미리보기/영상 재생)
- Create: `src/features/videos/TodayVideosCard.tsx`, `src/features/videos/TodayVideosScreen.tsx`(위쪽 탭 4개: 버튼 줄로 단순 구현, 상태로 전환), `src/features/videos/VideoTodayTab.tsx`, `src/features/videos/VideoRow.tsx`
- Modify: `src/features/routine/LearnHomeScreen.tsx`(Page 안 맨 위에 `<TodayVideosCard/>`)
- Test: `src/__tests__/todayVideosScreens.test.tsx`

내용(설계 3장 그대로):
- 카드: `loadToday(todayKey())` → "오늘의 영상 N개 · 약 H시간 M분 · K개 봤어요" / 0개면 "오늘은 새 영상이 없어요" / 실패·미생성이면 "오늘 목록을 아직 못 만들었어요". 누르면 `navigate('TodayVideos')`.
- 오늘 탭: 위 요약(개수, 남은 길이 합 = Σmax(0,duration−position), 완료/전체 진행 막대, 남은 시간 = 네이티브 status `grantedMinutes-consumedMinutes`가 있을 때만 "남은 시간 N분"), 일반 목록(VideoRow: 썸네일 Image, 제목 2줄, 채널·길이·"N분부터 이어보기"), 순서 바꾸기는 각 행의 위/아래 화살표 버튼(드래그 라이브러리 추가하지 않음 — 결정) → `reorder`. 행 누르면 normal은 `VideoPreview`, shorts는 `VideoPlayer`. 쇼츠 영역(가로 2열 그리드, 썸네일+제목). 맨 끝 "오늘 시청 마치기"(3단계에서 연결; 1단계엔 버튼 숨김). 목록 없음/미생성 시 "다시 만들기" → `runCurate()` 후 새로고침.
- 1단계에서 검토함·보관함 탭은 "준비 중이에요" 대신 실제 화면이 2·3단계에서 들어오므로, 탭 버튼은 4개 다 보이고 내용 컴포넌트는 Task 9·10에서 채운다(그 전엔 EmptyState "아직 비어 있어요").
- 기존 `ui.tsx` 부품(Page, CardView, Action, Link, NavCard, Notice, EmptyState, LoadingState, Copy) 사용, 색은 `useTheme`.

- [ ] 렌더 테스트(카드 3가지 문구, 오늘 탭 요약 숫자, 화살표로 reorder 호출, shorts 누르면 Player로) → 실패 → 구현 → 통과 → typecheck → 커밋 `feat(videos): 배움 card, hub and the today list`

### Task 7: 재생 화면과 시간 차감

**Files:**
- Install: `npx expo install react-native-webview` (worktree에서 실행; node_modules는 calendar 쪽과 junction이라 공유됨 — 괜찮음). `package.json`/`package-lock.json` 변경 커밋.
- Create: `src/lib/videos/youtubeEmbed.ts`(iframe HTML 문자열 생성 순수 함수), `src/lib/videos/useVideoMeter.ts`, `src/features/videos/VideoPlayerScreen.tsx`
- Modify: jest 설정에 webview mock이 필요하면 `__mocks__/react-native-webview.js`(View로 렌더)
- Test: `src/__tests__/videoPlayer.test.tsx`, `src/__tests__/videoMeter.test.ts`

`youtubeEmbed.ts`:
```ts
export function embedHtml(videoId:string,startS:number):string; // IFrame API, playerVars {playsinline:1,rel:0,modestbranding:1,start,autoplay:1,origin:EMBED_ORIGIN}; onStateChange/1초 interval로 window.ReactNativeWebView.postMessage(JSON.stringify({type:'state'|'time'|'error',state?,t?,code?}))
export const EMBED_ORIGIN='https://routine.app.local';
export function parseEmbedMessage(s:string):{type:'state';state:number}|{type:'time';t:number}|{type:'error';code:number}|null;
```
WebView: `source={{html,baseUrl:EMBED_ORIGIN}}`, `allowsInlineMediaPlayback`, `mediaPlaybackRequiresUserAction={false}`, `onShouldStartLoadWithRequest`로 youtube.com 외부 이동(영상 제목·로고 눌러 유튜브로 가기) 막기: about:blank·EMBED_ORIGIN·`youtube.com/embed`·`youtube-nocookie.com/embed`·`googlevideo` 외는 false.

`useVideoMeter(day)`: `{tick(playing:boolean):void; remaining:number|null; exhausted:boolean}` — 1초마다 호출되는 tick이 playing일 때 초를 더하고(AsyncStorage `videoUseSeconds:<day>`에 저장), 60초 넘으면 분 = floor(누적초/60) → `setScreenTimeVideoUse(day,분)` 후 status 새로고침. remaining = status(rewardMode && enabled)일 때 `grantedMinutes − consumedMinutes`, 아니면 null(차감 없음). exhausted = remaining!==null && remaining<=0.
순수 부분 `nextMeter(state:{seconds:number;sentMinutes:number},playing:boolean):{seconds:number;sentMinutes:number;send:number|null}`을 export해 테스트.

재생 화면: 상단 닫기, 플레이어(16:9, 쇼츠는 9:16 높이 70%), 제목, "남은 시간 N분"(remaining 있을 때), 버튼 3개 [나중에 이어보기]→saveWatch(status watching, positionS, watchedS)+뒤로 [관심 없음]→saveWatch not_interested+뒤로 [시청 완료]→saveWatch done+뒤로. 재생 중 10초마다 위치 저장(status watching). 끝(state 0) → "다 봤으면 시청 완료를 눌러 주세요" Notice(자동 완료·다음 영상 없음). exhausted → webview에 `pauseVideo` 주입 + Notice "남은 시간을 다 썼어요" + 재생 불가. 오류 101/150 → "이 영상은 앱 안에서 재생할 수 없어요".

- [ ] 테스트(nextMeter 경계, parseEmbedMessage, 화면 버튼 3개가 saveWatch를 맞는 값으로 부름, exhausted면 안내 표시, 끝나면 안내) → 실패 → 구현 → 통과 → typecheck → 커밋 `feat(videos): in-app player with resume and minutes taken from the balance`

### Task 8: 설정 — 연결, 채널, 관심사

**Files:**
- Create: `src/features/videos/VideoSettingsTab.tsx`
- Test: `src/__tests__/videoSettings.test.tsx`

- 연결: `fetchSubscriptions` 실패가 `GoogleNotLinkedError`거나 403(scope 부족)이면 "유튜브 연결이 필요해요 — 설정 > 계정에서 Google로 다시 로그인해 주세요"(기존 로그인 화면 이동 경로가 있으면 그 화면으로 navigate).
- 채널: 저장된 채널(스위치로 켜기/끄기 → saveChannel), "새 구독 채널 N개"(구독 목록 − 저장된 채널) 펼치면 각 [추가] → saveChannel(enabled true). 추가 시 "추가한 뒤 올라온 영상부터 모아요" 안내.
- 관심사: 카테고리 칩 7개 토글 + 입력 4칸(좋아하는 주제, 선호 형식, 빼고 싶은 것, 기타 조건) + [저장] → saveInterests. "AI는 여기 적은 관심사만 기준으로 써요. 시청 기록으로 바꾸지 않아요." 안내.

- [ ] 테스트 → 구현 → 통과 → 커밋 `feat(videos): settings for channels and fixed interests`

**Stage 1 마무리:** typecheck + 전체 jest(기존 실패 10개: deskPhoto, experienceIntegratedFlows, focusClockRewardUse, focusParkingScreens, focusQuitQuestion, goalVoice, nonPenaltyFocusTriggers, tabPerformance2400, threeMoreClock, wordAnswerInstant 외 새 실패 없음).

## Stage 2

### Task 9: AI 판단, 미리보기, 검토함

**Files:**
- Modify: `supabase/functions/video-curate/index.ts`(판단 단계), `supabase/functions/_shared/models.ts`는 바꾸지 않고 `modelFor('helper',…)` 사용
- Create: `src/features/videos/VideoPreviewScreen.tsx`, `src/features/videos/VideoReviewTab.tsx`
- Test: `src/__tests__/videoReview.test.tsx`, `videoCuration.test.ts`에 `judgePrompt` 테스트 추가

추가 순수 함수(Task 1 파일):
```ts
export type InterestProfile={categories:string[];likes:string;formats:string;excludes:string;extra:string};
export function judgePrompt(p:InterestProfile,items:{id:string;title:string;description:string;channel:string;durationS:number|null;kind:VideoKind}[]):{system:string;user:string};
```
system(한국어): "사용자가 직접 적은 관심사만 기준으로 판단한다. 관심사를 넓히거나 추측하지 않는다. 제목·설명에 없는 내용은 쓰지 않는다. 판단이 어려우면 unsure." + 출력 JSON 스키마 설명. description은 영상당 1500자로 자른다. 쇼츠는 preview 비움.
함수: `meterFor(userId,'video-curate',{checkAllowList:false})`로 한도 확인·기록, 20개씩 묶어 `response_format` json_schema로 호출(ai-helper의 `requestOpenAI` 모양을 복사), `normalizeJudgement` → videos에 verdict/score/category/preview/judged_at 저장. 실패 묶음은 `ai_error` 저장 → Candidate.aiFailed. `placeDay(…,{useAi:true})`. 관심사가 아직 비어 있으면 useAi=false로 최신순(설정 안내는 앱에서).

미리보기 화면: 썸네일, 제목, 채널·길이, "제목·설명 기반 미리보기" 배지, 핵심 주제/요약/내 관심사와의 연관성(없으면 "아직 미리보기가 없어요"), [재생](VideoPlayer, 이어보기 위치 있으면 "N분부터 이어보기").
검토함 탭: 이유별 묶음(애매해요/오늘 개수 초과/AI 판단 실패), 행마다 [오늘에 넣기] → 자리 있으면 `moveToToday(id,null,day)`, 꽉 차면 같은 kind의 오늘 목록을 보여 주는 선택 시트("어떤 영상과 바꿀까요?") → `moveToToday(id,outId,day)`.

- [ ] 테스트 → 구현 → 통과 → 커밋 `feat(videos): AI picks by fixed interests, previews and the review box`

## Stage 3

### Task 10: 결산, 보관함, 결산 팝업

**Files:**
- Modify: `supabase/functions/video-curate/index.ts` — (a) 예약/요청 실행 시 어제 day의 `video_summaries`가 없으면 `dayStats`로 만들고 AI 한 줄 브리핑(실패 시 briefing null) 저장, (b) body `{action:'finish',day}`면 그 day 결산을 만들거나 다시 계산(seen_at은 유지).
- Create: `src/features/videos/VideoArchiveTab.tsx`, `src/features/videos/VideoSummaryCard.tsx`, `src/features/videos/VideoSummaryPopup.tsx`
- Modify: `VideoTodayTab.tsx`(맨 끝 [오늘 시청 마치기] → `finishDay` → 결산 카드 표시; 일반 영상 전부 done이 되면 자동으로 `finishDay`), `TodayVideosCard.tsx`(안 본 결산 있으면 점), `src/navigation/PriorityTabs.tsx`의 `MainTabs`(showcase 아닐 때 `<VideoSummaryPopup/>` — 앱 실행 후 한 번 `loadUnseenSummary`, 있으면 Modal, 닫으면 `markSummarySeen`)
- Test: `src/__tests__/videoSummary.test.tsx`

결산 카드: "일반 영상 N개 완료 · 실제 본 시간 H시간 M분", 카테고리별 시간 막대(텍스트+얇은 막대), "쇼츠 N개 · M분"(따로), 브리핑(없으면 숨김).
보관함: `loadArchive(todayKey(),14)` 날짜별 섹션: 결산 카드, 시청 기록(done), 지난 영상(missed: 오늘 슬롯이었고 done·not_interested 아닌 것) — 행 누르면 재생 가능(같은 차감).

- [ ] 테스트(팝업 한 번만, 닫으면 markSummarySeen, 보관함 묶음, 모두 완료 시 finishDay 호출) → 구현 → 통과 → 커밋 `feat(videos): daily summary, archive and the one-time summary popup`

### Task 11: 마무리 검사와 병합

- [ ] typecheck + 전체 jest(기존 실패 10개 외 없음)
- [ ] 웹 미리보기용 `*.web.tsx`가 필요한 곳(WebView)은 웹에서 import 오류가 나지 않게 `VideoPlayerScreen.web.tsx`에 "휴대폰에서 재생해요" 안내만
- [ ] `docs/superpowers/specs/…design.md`와 다른 결정(드래그 대신 화살표 버튼)을 설계 문서에 한 줄 반영
- [ ] develop에 병합(`git -C calendar merge --no-ff feature/claude-today-videos` — calendar checkout이 develop이고 WIP는 다른 파일이라 병합 가능, 충돌 시 멈추고 보고)
