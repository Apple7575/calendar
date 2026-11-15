# 말하기 기록·다시 답하기·모범답안 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 말하기 회차를 폰에 영구 보관(글+녹음)하고, 질문별로 다시 답하며 발전(비교·점수)을 보고, 고정 모범답안·내 답을 고친 버전·따라 읽기를 더하고, 보상 판정을 "진행 막대가 차면 반드시 받는다"로 단순화한다.

**Architecture:** 보상 장부는 지금의 `RoutineData.speakingRecords`(최근 100개, 서버 백업)를 그대로 쓴다. 전체 기록은 새 폰 전용 저장소 `speakingArchive`(Documents/말하기 기록/archive.json + 녹음 WAV)에 쓴다. 순수 로직(`speakingArchive.ts`)과 파일 입출력(`speakingArchiveStore.ts`)을 나눠 jest로 순수 로직을 검사한다. AI는 기존 `speaking-coach` 함수의 feedback 응답에 필드를 더하고 새 mode `model`을 둔다.

**Tech Stack:** Expo SDK (React Native, TypeScript), expo-file-system (new `File`/`Directory`/`Paths` API), expo-sharing, expo-av(재생), expo-speech-recognition(`recordingOptions.persist`), Supabase Edge Function(Deno), jest.

**Spec:** `docs/superpowers/specs/2026-11-15-speaking-history-design.md` (read it first).

## Global Constraints

- iPhone 13 Pro 하나만 대상. 웹(`*.web.ts`)은 미리보기용으로 깨지지 않게만 한다.
- 화면 문구는 존댓말 한국어, 짧게. 기존 `ui` 컴포넌트(`Page, CardView, Copy, Action, Link, Notice, Field, Icon, LoadingState, Progress`)와 `InfoTip`를 쓴다. 터치 영역 최소 `control.touch`.
- 코드 스타일은 기존 파일과 같게(압축된 한 줄 스타일, 영어 주석 짧게).
- 저장된 값은 믿지 않는다: 깨진 줄은 건너뛰고, 읽기 실패는 빈 목록으로 연다(`speakingPacks.ts` 방식).
- archive 쓰기·녹음 실패는 말하기·보상을 절대 막지 않는다(try/catch 후 무시, 필요하면 작은 안내).
- 앱이 스스로 기록이나 녹음을 지우지 않는다. 지우기는 사용자가 확인한 뒤에만.
- 음성 파일은 서버·OpenAI로 보내지 않는다.
- 숫자: 글 기록 경고 50MB, 녹음 경고 2GB, 폰 남은 공간 경고 5GB, 내보내기 안내 30일, 복습 3일 뒤·7일 뒤, 점수 1~5, 녹음 샘플레이트 8000(상수 하나로, 16000으로 바꾸기 쉽게).
- 보상 단계 500/1000/1500…(SPEAKING_POLICY 그대로), 단계마다 5분·500원, 되묻는 답 2배, 따라 읽기 1배·회차마다 종류별 1번.
- 옛 앱(빌드 66)이 speaking-coach에 보내는 요청은 그대로 동작해야 한다.
- 커밋 메시지에 Co-Authored-By 등 AI 서명을 넣지 않는다. 테스트 결과를 읽은 뒤에만 커밋한다(파이프로 이어 붙이지 않음).
- 테스트 실행: `powershell -File C:/Users/SSAFY/Desktop/routine-portfolio/ops/run-routine-check.ps1 -Mode jest -ProjectPath C:/Users/SSAFY/orca/workspaces/routine/claude/speaking -TestsJson '["src/__tests__/<file>"]' -WaitSeconds 50` (타입 검사는 `-Mode typecheck`). `npx jest` 직접 실행 금지(CPU 잠금).
- 워크트리: `C:/Users/SSAFY/orca/workspaces/routine/claude/speaking`, 브랜치 `feature/claude-speaking-history`. push 금지, 서버 배포 금지, EAS 빌드 금지.

---

### Task 1: 보상 판정 단순화 + 받아 적힌 글자로 세기 + 따라 읽기 보상

**Files:**
- Modify: `src/lib/speaking.ts`
- Modify: `src/lib/moneyRewards.ts` (말하기 보상 줄 근처, 66~69행)
- Test: `src/__tests__/speaking.test.ts`, `src/__tests__/speakingEnglish.test.ts` (기존 깎기 기대 고치기), new `src/__tests__/speakingReadAloud.test.ts`

**Interfaces:**
- Produces:
  - `saveSpeakingAnswer(data,input:{...기존;spoken?:string},now?)`: `answer`=고친 글(저장·AI용), `answerChars`=`spokenChars(input.spoken??input.answer)`.
  - `saveSpeakingFollowUp(data,id,answer,spoken?:string)`: `followUpChars`=`spokenChars(spoken??answer)`.
  - `SpeakingRecord`에 `readAloud?:{improved?:{chars:number;minutes:number;rewardDay:string};model?:{chars:number;minutes:number;rewardDay:string}}`.
  - `creditSpeakingReadAloud(data,id,kind:'improved'|'model',text:string,now?):RoutineData` — 회차(answered 또는 settled)마다 kind별 한 번. `spokenChars(text)`를 1배로 (주제 글자 가중치는 적용) 그날 `speakingRewards`에 더하고, 생긴 분은 `bonus.speaking`에 더하고 `readAloud[kind]`에 남긴다. 이미 있으면 data 그대로.
  - `speakingToday`는 바뀌지 않는다.

- [ ] **Step 1:** `whyUncounted`가 항상 `undefined`를 돌려주게 바꾼다(함수와 `SpeakingUncounted` 타입·`SPEAKING_UNCOUNTED_TEXT`는 옛 기록 표시용으로 남긴다). 되묻는 답도 verdict·반복·비슷함 조건을 빼고, `followUpAnswer`가 있으면 2배로 인정한다(`followUpVerdict`는 기록만). 기존 테스트에서 "인정되지 않음"을 기대하던 케이스를 "인정됨"으로 고친다 — 지우지 말고 기대값을 바꿔서 새 규칙을 증명하게 한다.
- [ ] **Step 2:** `spoken` 입력 테스트를 먼저 쓴다: answer='고친 글 아주 길게…', spoken='짧은 받아 적기' → answerChars는 spoken 기준. 실패 확인 후 구현.
- [ ] **Step 3:** `creditSpeakingReadAloud` 테스트를 먼저 쓴다: (a) 500자 읽기 → 그날 1단계, 5분, `bonus.speaking`+5 (b) 같은 kind 두 번째 호출은 변화 없음 (c) improved와 model은 각각 인정 (d) 없는 id는 그대로 (e) settled 회차에도 동작. 구현.
- [ ] **Step 4:** `moneyRewards.ts`: 따라 읽기 분도 돈이 되게 한다. 각 `readAloud[kind]`에 대해 id `speaking-read:<recordId>:<kind>`로 `minutes*wonPerMinute` 줄을 한 번만 더한다(before에 없던 것만). 테스트 추가(`speakingReadAloud.test.ts` 안에서 `reconcile…`을 부르는 기존 공개 함수 사용 — 기존 moneyRewards 테스트가 쓰는 진입점을 찾아 같은 방식으로).
- [ ] **Step 5:** 관련 테스트 전체(speaking*, moneyRewards*) 실행, 통과 확인 후 커밋 `feat(speaking): 보상 판정 단순화·따라 읽기 보상`.

### Task 2: 기록 보관 순수 로직 `speakingArchive.ts`

**Files:**
- Create: `src/lib/speakingArchive.ts`
- Test: `src/__tests__/speakingArchive.test.ts`

**Interfaces (Produces):**
```ts
export const ARCHIVE_LIMITS={textWarnBytes:50*1024*1024,audioWarnBytes:2*1024**3,freeWarnBytes:5*1024**3,exportRemindDays:30,reviewFirstDays:3,reviewSecondDays:7} as const;
export type AttemptScores={content:number;structure:number;delivery:number};
export type AttemptAudio={file:string;bytes:number;seconds?:number}; // file: archive 폴더 기준 상대 경로 '녹음/2026-11-15/<id>-1.wav'
export type ArchiveAttempt={id:string;at:string;day:string;topicId:string;topicTitle:string;question:string;answer:string;spoken?:string;answerChars:number;seconds:number;
 feedback?:import('./speaking').SpeakingFeedback;improved?:string;scores?:AttemptScores;progress?:string;
 followUpAnswer?:string;readAloud?:{improved?:number;model?:number}; // 읽은 정도 % (0~100)
 audio?:AttemptAudio[];creditedChars?:number;minutes?:number};
export type ArchiveQuestion={key:string;question:string;topicId:string;topicTitle:string;model?:string;modelKo?:string;marked?:boolean;reviewStage?:0|1|2;dueDay?:string};
export type SpeakingArchive={version:1;attempts:ArchiveAttempt[];questions:Record<string,ArchiveQuestion>;settings:{record:boolean};lastExportAt?:string;migratedAt?:string};
export const emptyArchive:()=>SpeakingArchive;
export function questionKey(topicId:string,question:string):string; // topicId + '|' + NFC·공백 하나·소문자
export function parseArchive(raw:string|null):{archive:SpeakingArchive;broken:boolean}; // 깨진 attempt·question 건너뜀
export function upsertAttempt(a:SpeakingArchive,patch:Partial<ArchiveAttempt>&{id:string}):SpeakingArchive; // 없으면 필수 필드 있을 때만 추가, 있으면 합침. question 항목도 만들어 둔다.
export function fromSpeakingRecord(r:import('./speaking').SpeakingRecord):ArchiveAttempt;
export function migrateRecords(a:SpeakingArchive,records:import('./speaking').SpeakingRecord[],now:string):SpeakingArchive; // id 중복 건너뜀, migratedAt 설정. 이미 migratedAt 있으면 그대로.
export function attemptsOf(a:SpeakingArchive,key:string):ArchiveAttempt[]; // 오래된 순
export function previousAttempt(a:SpeakingArchive,key:string,beforeId?:string):ArchiveAttempt|undefined;
export function questionList(a:SpeakingArchive,today:string):{due:ArchiveQuestion[];marked:ArchiveQuestion[];rest:ArchiveQuestion[]}; // 각 그룹 최근 회차 순, 회차 0개 질문 제외, due는 marked·rest에 중복 안 함
export function setMarked(a:SpeakingArchive,key:string,on:boolean,today:string):SpeakingArchive; // on: reviewStage 0, dueDay=today+3. off: 표시·일정 지움
export function afterAnswer(a:SpeakingArchive,key:string,today:string):SpeakingArchive; // due 상태에서 답하면 stage0→1(dueDay today+7), stage1→2(dueDay 없음). due 아니면 그대로.
export function setModelAnswer(a:SpeakingArchive,key:string,model:string,modelKo?:string):SpeakingArchive; // 이미 있으면 그대로
export function newSentences(older:string,newer:string):string[]; // newer를 문장(. ? ! 。 ？ ！ 줄바꿈)으로 나눠 older에 (공백 무시) 포함되지 않은 문장
export function exportMarkdown(a:SpeakingArchive):string; // 질문별 → 회차별(날짜, 글자, 시간, 점수, 답, 피드백, 고친 버전), 모범답안
export function storageWarnings(s:{textBytes:number;audioBytes:number;freeBytes:number|null;lastExportAt?:string;now:string}):{moveNow:boolean;exportDaysAgo:number|null};
```

- [ ] **Step 1:** 각 함수마다 실패하는 테스트를 먼저 쓴다(경계: 3일·7일 날짜 계산, 같은 질문 공백·대소문자 차이, 깨진 JSON, 50MB 경계, lastExportAt 없음→exportDaysAgo null 이 아니라 migratedAt 기준 대신 null, 30일 미만 null).
- [ ] **Step 2:** 구현, 테스트 통과, 타입 검사, 커밋 `feat(speaking): 기록 보관 모델`.

### Task 3: 기록 보관 파일 저장소 `speakingArchiveStore.ts` + 파일 앱 노출

**Files:**
- Create: `src/lib/speakingArchiveStore.ts`, `src/lib/speakingArchiveStore.web.ts`(메모리만)
- Modify: `app.json` (`ios.infoPlist`에 `"UIFileSharingEnabled": true`, `"LSSupportsOpeningDocumentsInPlace": true` 두 줄만 — 파일 전체를 출력하지 말 것, 키가 들어 있음)
- Test: `src/__tests__/speakingArchiveStore.test.ts` (expo-file-system mock)

**Interfaces (Produces):**
```ts
export const ARCHIVE_DIR_NAME='말하기 기록';
export function loadArchive():Promise<SpeakingArchive>; // 캐시, 한 번만 읽음
export function updateArchive(fn:(a:SpeakingArchive)=>SpeakingArchive):Promise<SpeakingArchive>; // 순서대로(큐) 적용 후 archive.json 저장. 실패해도 throw하지 않고 메모리 값 반환
export function archiveBroken():boolean;
export function useSpeakingArchive():{archive:SpeakingArchive;ready:boolean;update:(fn:(a:SpeakingArchive)=>SpeakingArchive)=>Promise<void>}; // 구독형 훅(변경 시 다시 그림)
export function keepAudio(attemptId:string,day:string,tempUris:string[]):Promise<AttemptAudio[]>; // 캐시 WAV를 '녹음/<day>/<id>-<n>.wav'로 옮기고 크기 반환. 없는 파일 건너뜀
export function audioUri(file:string):string|null; // 상대 경로 → 파일 uri (archive 폴더 밖 경로·'..' 거부)
export function deleteAudio(attemptId:string):Promise<void>; // 해당 회차 녹음 파일 지우고 attempt.audio 비움
export function storageUsage():Promise<{textBytes:number;audioBytes:number;audioCount:number;freeBytes:number|null}>;
export function exportArchive():Promise<void>; // archive.json 사본 + exportMarkdown을 캐시에 쓰고 Sharing으로 .md 공유(가능하면 .json도 차례로), 끝나면 lastExportAt
export function markExported():Promise<void>; // [SSD로 옮겼어요]
```
- 경로: `Paths.document` 아래 `말하기 기록/archive.json`, `말하기 기록/말하기 기록.md`(updateArchive 때마다 갱신하지 말고 export 때만), `말하기 기록/녹음/...`.
- 남은 공간: `Paths.availableDiskSpace`(없으면 null).

- [ ] **Step 1:** mock 기반 테스트 먼저: 첫 로드 빈 archive, 저장 후 다시 로드 같은 값, 깨진 파일→broken+빈 값, updateArchive 동시 두 번 호출이 순서대로 둘 다 반영, keepAudio가 파일 옮기고 크기 기록, audioUri가 '../x' 거부, deleteAudio 후 audio 비고 글 기록 남음.
- [ ] **Step 2:** 구현, app.json 두 줄, 테스트·타입 검사 통과, 커밋 `feat(speaking): 기록 폴더 저장·파일 앱 노출`.

### Task 4: 받아 적는 동안 녹음

**Files:**
- Modify: `src/lib/speechOptions.ts` (`speechStartOptions`에 선택 인자 `record?:boolean` → `recordingOptions:{persist:true,outputSampleRate:SPEAKING_SAMPLE_RATE,outputEncoding:'pcmFormatInt16'}`), `export const SPEAKING_SAMPLE_RATE=8000`
- Modify: `src/lib/liveTranscript.ts` (`continuousListen`이 `audioend` 이벤트의 `uri`를 모아 `audioUris()`로 돌려줌; `on` 이름 목록에 'audioend' 추가)
- Modify: `src/lib/stt.ts` (`startContinuousLive`에 `setup.record`, onSpeech 이름 타입에 'audioend')
- Modify: `src/lib/speakingCapture.ts` (+ `.web.ts`): `startSpeakingCapture(..., hint, opts?:{record?:boolean})`가 돌려주는 stop 함수가 `Promise<{text:string;audio:string[]}>`. **기존 호출부가 string을 기대하므로 Task 6 전까지 컴파일되게** `SpeakingSessionScreen`의 두 호출부를 `.text`로 고친다.
- Test: `src/__tests__/liveTranscriptAudio.test.ts`, `src/__tests__/speechOptions*.test.ts`(있으면 갱신), `speakingCaptureLog.test.ts` 갱신

- [ ] **Step 1:** 테스트 먼저: 여러 task가 이어질 때 audioend uri가 순서대로 모임, null uri 건너뜀, stop 뒤 늦게 온 audioend도 STOP_WAIT 안이면 포함; record:false면 recordingOptions 없음.
- [ ] **Step 2:** 구현, 테스트·타입 검사, 커밋 `feat(speaking): 말하는 동안 녹음`.

### Task 5: speaking-coach 확장 (서버 + 앱 API)

**Files:**
- Modify: `supabase/functions/_shared/speakingFeedback.ts`, `supabase/functions/speaking-coach/index.ts`
- Modify: `src/lib/speakingApi.ts`, `src/lib/speakingApi.web.ts`(미리보기 가짜 응답에 새 필드)
- Test: `src/__tests__/speakingFeedbackJa.test.ts` 갱신, new `src/__tests__/speakingCoachV2.test.ts`

**Server:**
- feedback 요청 입력에 선택 `v:2`와 `previous`(문자열 ≤1000). `v:2`일 때만 스키마에 `improved`(문자열), `scores`{content,structure,delivery: integer 1~5}, `progress`(문자열; previous 없으면 빈 문자열 허용)를 더한다. `v` 없으면 옛 스키마 그대로(빌드 66 호환).
- 프롬프트 추가(v2): improved = 같은 언어로, 화자가 실제로 말한 경험·내용만 써서 구조·빠진 연결·표현을 다듬은 답, 지어내지 않음, 최대 1200자. scores 기준 한 줄씩. progress = previous와 비교해 나아진 점과 아직 빠진 점 한 문장(≤150자).
- 새 mode `model`: 입력 `question`, `language`, `coach`. 출력 `{model:string,modelKo?:string}`(ja-JP만 modelKo). 일반적 모범답안, 개인 경험이 필요한 질문은 "[내 경험]" 같은 자리 표시로 구조를 보여 줌. ≤1500자.
- MAX_BODY는 previous 1000 늘어난 만큼 7500으로.
- `maxCompletionTokens`: v2 feedback은 ko/en 3000, ja 4000; model 3000.

**App:**
- `coachSpeakingAnswer(day,question,answer,style,previous?)`가 `v:2` 보내고 `{feedback,verdict,improved?,scores?,progress?}` 반환. 새 필드는 형식이 틀리면 버리고 기본 피드백은 살린다(옛 서버 호환).
- `askModelAnswer(day,question,style):Promise<{model:string;modelKo?:string}>`.

- [ ] **Step 1:** 순수 함수(스키마 생성, 검증, 클라이언트 파싱)에 대한 테스트 먼저: v 없을 때 옛 스키마와 같음, v2 스키마 필드, scores 범위 밖 거부, 앱이 새 필드 없는 응답도 받아들임.
- [ ] **Step 2:** 구현, 테스트·타입 검사, 커밋 `feat(speaking): 코치에 고친 답·점수·비교·모범답안`. **배포하지 않는다.**

### Task 6: 말하기 회차 화면 흐름

**Files:**
- Modify: `src/features/routine/SpeakingSessionScreen.tsx`
- Modify: `src/navigation/types.ts` (`SpeakingSession:{topicId?:string;recordId?:string;question?:string}|undefined`)
- Create (화면이 너무 길어지면): `src/features/routine/SpeakingEditStep.tsx`, `src/features/routine/SpeakingModelCards.tsx`, `src/features/routine/SpeakingReadAloud.tsx`
- Test: new `src/__tests__/speakingSessionFlow.test.tsx` (기존 화면 테스트 방식 참고: `speakingConsentInset.test.ts`)

**Behavior:**
1. `route.params.question`이 있으면 그 질문으로 시작(다른 질문 Link 숨김).
2. 다 말했어요 → 편집 단계: `Field`(여러 줄)에 받아 적은 글, [보내기], [다시 말하기]. 보내면 `saveSpeakingAnswer(...,{answer:edited,spoken:heard})`. 되묻는 답도 같은 편집 단계 후 `saveSpeakingFollowUp(s,id,edited,heard)`.
3. archive 쓰기(useSpeakingArchive / updateArchive): 저장 시 `upsertAttempt`(answer, spoken, answerChars, seconds), `keepAudio` 결과 `audio`, 피드백 받으면 feedback/improved/scores/progress, 마치면 creditedChars/minutes, `afterAnswer`.
4. 코치 호출에 `previous`= `previousAttempt(archive,key,id)?.answer.slice(0,1000)`.
5. 고정 모범답안: 질문의 `model`이 없으면 피드백 뒤 `askModelAnswer` 한 번 → `setModelAnswer`. 실패해도 피드백 화면은 보이고 [모범답안 다시 받기] Link.
6. AI 답변 화면에 카드 추가: 지난번과 비교(progress 있을 때), 점수 세 개, 내 답을 고친 버전, 모범답안. 카드마다 [소리 내어 따라 읽기].
7. 따라 읽기: `startSpeakingCapture`(녹음 끔)로 읽기 → 끝내면 정확도 %(읽은 글자 중 원문 글자 순서 일치 비율, 간단한 LCS 기반 함수 `readAloudMatch(source,heard):number`를 `speakingArchive.ts`에 추가·테스트) 표시, `creditSpeakingReadAloud`(kind별) 호출, archive `readAloud[kind]=%`. 이미 인정된 kind면 "이번 회차에서 이미 인정됐어요" 안내하고 읽기는 가능(보상 없음).
8. 결과(settled) 화면: [다시 연습할래요] 토글(`setMarked`), [같은 질문 다시 답하기] = `replace('SpeakingSession',{topicId,question})`, 기존 [한 번 더 말하기] 유지.
9. 녹음은 archive `settings.record`가 켜져 있을 때만.

- [ ] **Step 1:** 화면 테스트 먼저(편집 후 저장값, question 파라미터, 모범답안 한 번만 호출, 따라 읽기 보상 한 번). 
- [ ] **Step 2:** 구현, 테스트·타입 검사, 커밋 `feat(speaking): 고쳐 보내기·모범답안·따라 읽기`.

### Task 7: 내 질문 기록·질문 상세·회차 상세·말하기 설정 화면

**Files:**
- Create: `src/features/routine/SpeakingHistoryScreen.tsx`, `SpeakingQuestionScreen.tsx`, `SpeakingAttemptScreen.tsx`, `SpeakingSettingsScreen.tsx`, `SpeakingScoreChart.tsx`(react-native-svg가 있으면 선 그래프, 없으면 막대 View), `SpeakingAudioButton.tsx`(expo-av로 조각 순서 재생, 재생 중 정지)
- Modify: `src/navigation/types.ts`, `src/navigation/RootNavigator.tsx`(+ `App.web.tsx`가 따로 스택을 가지면 거기도), `src/lib/screenNames.ts`
  - routes: `SpeakingHistory:undefined`, `SpeakingQuestion:{key:string}`, `SpeakingAttempt:{id:string}`, `SpeakingSettings:undefined`
- Modify: `src/features/routine/SpeakingHome.tsx`: 주제 목록 카드 아래 `Link` "내 질문 기록"(오늘 복습할 질문 있으면 "내 질문 기록 · 오늘 다시 답할 질문 N개"), `storageWarnings`의 moveNow면 맨 위 `Notice`("기록이 많이 쌓였어요. SSD로 옮겨 주세요" + 설정으로), exportDaysAgo면 작은 caption. 첫 안내 문구를 "음성은 이 폰에만 저장되고 서버로 보내지 않아요. 글자로 바뀐 내용만 서버를 거쳐 OpenAI로 보내 답변을 받아요."로.
- Modify: 처음 archive 열 때 `migrateRecords`(SpeakingHome 또는 store load 시 RoutineProvider data로 한 번).
- Test: new `src/__tests__/speakingHistoryScreens.test.tsx`, `speakingConsentInset.test.ts` 문구 갱신

**화면 내용:** 스펙 4장 그대로. 용량은 회차 상세 "…"과 설정 화면에서만. 녹음 지우기·전체 녹음 목록 지우기는 확인 단계(같은 화면 안 확인 카드, 브라우저 alert 금지 아님 — RN `Alert.alert` 대신 앱의 기존 확인 패턴이 있으면 그것)를 거친다. 나란히 보기는 질문 상세 안의 펼침 영역: 1회차·최근 회차 답, 최근 답의 `newSentences` 문장은 `primarySoft` 배경.

- [ ] **Step 1:** 테스트 먼저(목록 순서 due→marked→rest, 회차 2개 이상일 때만 그래프, 나란히 보기 표시, 지우기 확인 후에만 deleteAudio, 설정에서 녹음 끄기 저장).
- [ ] **Step 2:** 구현, 테스트·타입 검사, 커밋 `feat(speaking): 내 질문 기록 화면`.

### Task 8: 빌드 67 확인표

**Files:**
- Modify: `src/lib/buildChecklist.ts` (맨 위 build 67 항목), Test: new `src/__tests__/buildChecklist67.test.ts` (buildChecklist66 테스트 방식), 기존 buildChecklist6x 테스트가 "맨 위" 가정을 하면 `some(...)`로.
- 항목: self-check, speaking-edit(고쳐 보내기), speaking-reward(500자 넘으면 반드시 보상), speaking-model(모범답안·고친 버전·점수), speaking-read(따라 읽기 보상), speaking-history(내 질문 기록·다시 답하기·나란히 보기), speaking-audio(녹음 듣기·용량·지우기), speaking-files(파일 앱에 '말하기 기록' 폴더, 8kHz 받아 적기 정확도), later: speaking-review(3일 뒤 다시 답할 질문).
- notes: speaking-coach 서버 배포가 끝나야 모범답안이 나온다는 안내.
- [ ] 테스트·커밋 `chore: 빌드 67 확인표`.
