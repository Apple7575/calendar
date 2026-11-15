# 긴 라디오 팟캐스트 UI 개편 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 긴 라디오 화면들을 애플 팟캐스트처럼(글래스 버튼, 아트 색 배경, 진행 알약, 가사형 대본, 떠 있는 미니 플레이어) 바꾼다. 기능은 그대로 두고 자리만 옮긴다.

**Spec:** `docs/superpowers/specs/2026-11-15-radio-podcast-ui-design.md` — 모든 화면 결정은 거기에 있다. 각 Task는 해당 절 번호를 그대로 구현한다.

**Tech Stack:** Expo/React Native TypeScript, `expo-blur`, `expo-linear-gradient`(둘 다 이미 설치), RN `Animated`(reanimated 없음), jest.

## Global Constraints

- 범위: `src/features/routine/LongRadio*.tsx`, `RadioPodcastUI.tsx`, `RadioCovers.tsx`, `radioPodcast.ts`, 새 파일은 `src/features/routine/radio/` 아래. 다른 화면은 건드리지 않는다(`RadioShadowing.tsx`는 진입 경로만).
- 기능 삭제 금지: 재생/일시정지, 문장 이동, 속도, 따라 말하기, 단어 고르기(길게 누르기), 듣기 전 단어, 내 링크 라디오 +, 보상·기록 저장 로직은 그대로.
- 순수 로직은 `src/features/routine/radio/radioPodcastModel.ts` 같은 순수 파일로 빼서 jest로 검사.
- iPhone 13 Pro 하나만 대상. 웹 미리보기는 깨지지 않게만(BlurView 없으면 반투명 배경).
- 문구는 짧은 존댓말 한국어. 터치 영역 최소 44.
- 기존 테스트는 지우지 말고 새 구조에 맞게 고친다. 기능 검사는 유지.
- 테스트 실행: `powershell -File C:/Users/SSAFY/Desktop/routine-portfolio/ops/run-routine-check.ps1 -Mode jest -ProjectPath C:/Users/SSAFY/orca/workspaces/routine/claude/radiopod -TestsJson '["src/__tests__/<file>"]' -WaitSeconds 50` (타입 검사 `-Mode typecheck`). `npx jest` 직접 실행 금지.
- 커밋 메시지에 AI 서명·Co-Authored-By 금지. 테스트 결과를 읽은 뒤 커밋. push·빌드 금지.
- 워크트리 `C:/Users/SSAFY/orca/workspaces/routine/claude/radiopod`, 브랜치 `feature/claude-radio-podcast`.

---

### Task 1: 공통 부품과 순수 로직

**Files:** Create `src/features/routine/radio/GlassButton.tsx`, `ProgressPill.tsx`, `ArtBackdrop.tsx`(대표색 → 검정 그라데이션), `radioPodcastModel.ts`; Modify `RadioCovers.tsx`(표지마다 대표색 `coverTint(id)`); Test `src/__tests__/radioPodcastModel.test.ts`, `radioGlass.test.tsx`.

**Produces (radioPodcastModel.ts):**
- `continueList(programs, progress, limit=6)`: 듣던 회차(최근 순) 다음 아직 안 들은 다음 회차, 기록 없으면 각 프로그램 첫 회차.
- `newEpisodes(programs, progress, limit=5)`.
- `pillLabel({state:'new'|'listening'|'done', remainingSec, totalSec})` → 예 '3분', '2분 남음', '다 들음'; 1분 미만 '1분 미만'.
- `timeLabels(positionSec,totalSec)` → {elapsed:'0:23',remaining:'-2:37'}.
- `segmentBounds(sentenceDurations|count)` → 진행 막대 칸 경계(0~1 비율 배열).
- `nextInQueue(program, currentId)` → 다음 회차 목록.
- `scrollHideReducer(state,{y,dy,contentHeight,viewport})` → {hidden:boolean,acc:number}: 같은 방향 누적 12px 넘으면 전환, 맨 위/맨 아래 끝이면 보임.
- 진행 상태(들은 문장 수 등)는 기존 저장 구조에서 읽는 어댑터를 같은 파일에 둔다 — 기존 코드에서 진행을 어디에 저장하는지 찾아 그대로 쓴다.

- [ ] 테스트 먼저, 구현, 테스트·타입 검사, 커밋 `feat(radio): 글래스 버튼·진행 알약·팟캐스트 표시 로직`.

### Task 2: 첫 화면·프로그램·에피소드 줄·회차 상세 (스펙 1~4)

**Files:** Modify `LongRadioPodcast.tsx`(browse 화면들), 필요 시 Create `radio/LibraryView.tsx`, `radio/ProgramView.tsx`, `radio/EpisodeRow.tsx`, `radio/EpisodeDetailView.tsx`; Test: 기존 긴 라디오 테스트 갱신 + `radioBrowseViews.test.tsx`.

- [ ] 스펙 1~4 그대로. 미니 플레이어 자리는 Task 3이 채우므로 지금의 mini를 그대로 둔다.
- [ ] 테스트(이어 듣기 카드가 듣던 회차 먼저, 줄 누르면 상세, 알약 누르면 재생, + 버튼 유지, 상세의 듣기 전 단어 유지), 타입 검사, 커밋 `feat(radio): 팟캐스트식 첫 화면·프로그램·회차`.

### Task 3: 전체 플레이어·속도 말풍선·⋯ 메뉴·대기열·미니 플레이어·잠자기 (스펙 5, 6, 8, 9, 10)

**Files:** Modify `LongRadioPodcast.tsx`(listen 뷰, controls, mini), `RadioPodcastUI.tsx`(속도 → 말풍선); Create `radio/FullPlayer.tsx`, `radio/SpeedBubble.tsx`, `radio/PlayerMenu.tsx`, `radio/QueueView.tsx`, `radio/MiniPlayer.tsx`, `radio/SleepTimer.ts`; Test `radioPlayer.test.tsx`.

- [ ] 스펙 5·6·8·9·10. 손잡이 아래로 끌기 → 미니(PanResponder, 80px 또는 빠른 속도), 미니 왼쪽 밀기 → 닫기. 자동 다음 회차 설정은 기존 라디오 설정 저장 방식과 같은 곳에.
- [ ] 테스트(속도 고르기, ⋯ 메뉴 항목 동작, 대기열 다음 회차 재생, 회차 끝 자동 다음/끔, 잠자기 시간 지나면 멈춤, 미니 누르면 전체), 타입 검사, 커밋 `feat(radio): 팟캐스트식 플레이어·미니 플레이어`.

### Task 4: 가사형 대본 + 스크롤하면 컨트롤 숨김 (스펙 7)

**Files:** Modify `LongRadioTranscriptRow.tsx` 또는 Create `radio/LyricsTranscript.tsx`; `LongRadioPodcast.tsx` transcript 뷰; Test `radioLyrics.test.tsx`.

- [ ] 스펙 7. `scrollHideReducer`(Task 1) 사용, Animated translateY+opacity 220ms native driver. 자동 스크롤 멈춤/재개, "지금 문장으로" 알약.
- [ ] 테스트(지금 문장 강조, 문장 누르면 seek, 길게 누르면 단어 시트, 아래로 스크롤 시 hidden, 위로 스크롤 시 보임), 타입 검사, 커밋 `feat(radio): 가사형 대본·스크롤 숨김`.

### Task 5: 웹 미리보기 캡처
- [ ] 컨트롤러가 직접: 웹 미리보기로 각 화면 캡처해 대표님께 보여 드림.
