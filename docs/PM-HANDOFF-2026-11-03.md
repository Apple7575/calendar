# PM 인수인계 — 2026-11-03

새 에이전트 탭으로 PM 역할을 넘기기 위한 최신 인수인계다. 코드·작업 폴더 상태는 **2026-11-03 16:11 KST 관측값**이다. 담당자들이 계속 작업 중이므로 시작할 때 반드시 다시 확인한다. 이번 문서 작성 중 다른 담당자의 파일·서버·병합 상태는 수정하지 않았다.

이 문서는 PM 역할 이전의 최신 기록이다. docs/HANDOFF-2026-11-02.md 등 과거 문서의 브랜치·배포 상태를 현재 값으로 사용하지 않는다. 충돌하면 최신 사용자 지시와 실제 Git 상태를 우선한다.

## 1. 새 PM의 역할과 첫 행동

사용자는 새 탭 에이전트에게 PM 역할을 넘긴다. 담당자별 범위와 완료 기준을 정하고, 사용자 피드백을 배분하고, 공통 디자인·저장·정책 충돌을 조율한다. 검증한 결과를 develop에 통합하고 배포는 별도 사용자 요청에 따른다.

먼저 할 일:

1. 이 문서, AGENTS.md, docs/GIT_WORKFLOW.md, docs/AGENT_PREVIEW_PORTS.md를 읽는다.
2. 모든 worktree의 브랜치·미커밋 변경·진행 중 병합을 읽기 전용으로 확인한다. **디자인 worktree에 실제 병합 충돌이 관측됐다.** 담당자의 작업을 무단 abort/reset/자동 해결하지 않는다.
3. 담당자별 최신 보고와 추가 사용자 지시를 확인한다. 다른 탭의 대화가 PM에게 자동 공유된다고 가정하지 않는다.
4. 공용 포트 수정을 아직 받지 않은 담당자에게 최신 develop 반영을 요청한다. 미커밋 작업은 해당 담당자가 먼저 보존한다.
5. 디자인 공통 API와 집중 테마의 결합부터 조율한다. 기능별 수정과 공통 수정을 나눠 리뷰한다.

각 담당자는 사용자가 별도 탭에서 연 에이전트다. 이 대화에서 spawn한 하위 에이전트가 아니며 메시지를 받을 agent ID도 제공되지 않았다. 실제 연결 가능한 도구가 없다면 사용자에게 전달할 메시지·공유 문서로 조율한다. 도구로 보내지 않은 메시지를 이미 전달했다고 말하지 않는다.

## 2. 저장소·Git 상태

- PM 기본 작업 폴더: C:/Users/SSAFY/orca/projects/routine/calendar
- 원격: https://github.com/Apple7575/calendar.git
- PM 현재 브랜치: **feature/preview-tooling**, HEAD **f32edec**.
- **develop / origin/develop: 9540be6** — 공용 포트 수정과 PM 피드백 문서를 병합·push했다.
- **main / origin/main: a9fdf9f** — 최신 앱 작업 전체를 보존한 Git Flow 도입 기준.
- master는 로컬·원격에 없었다. 새로 만들지 않는다.
- feature/japanese-learning은 a9fdf9f에서 만든 예비 브랜치로 별도 worktree는 없다. 현재 일본어 샘플은 vocabulary 담당이 수정 중이다.
- 기존 feat/n3-concept-flashcards, feat/priority-first-start, backup 브랜치는 보존했다. 무단 삭제·강제 push 금지.
- backup/pre-gitflow-main-20261103는 도입 전 main인 a91ac5e를 보존한다.
- 16:11 기준 PM 폴더는 clean이었다. **이후 새로 작성한 인수인계 문서와 포트 문서 갱신은 아직 커밋·push하지 않았다.** 시작 시 status로 확인한다.

사용자 확정 Git Flow:

feature/* → develop → release/* → main. hotfix는 실제 배포 기준에서 시작해 main/develop에 반영한다. main에서 일상 기능 개발을 하지 않는다.

이번 main=a9fdf9f에는 사용자의 명시적 지시로 미배포 샘플도 포함했다. 따라서 **main HEAD와 실제 설치된 앱이 같다고 가정하면 안 된다.** 브랜치의 위아래는 폴더 계층이 아니라 역할과 병합 흐름이다.

원격 fetch 설정은 main 단일 브랜치에서 +refs/heads/*:refs/remotes/origin/*로 넓혔다. 다시 main만 받도록 바꾸지 않는다.

## 3. 담당자·작업 폴더·포트

| 담당 | 브랜치 / 16:11 HEAD | 작업 폴더 | 포트 |
|---|---|---|---:|
| PM·통합 | feature/preview-tooling / f32edec | C:/Users/SSAFY/orca/projects/routine/calendar | 8082 |
| 집중 학습 | feature/focus-ux / f67ed45 | C:/Users/SSAFY/orca/workspaces/routine/cardinalfish/focus-ux | 8123 |
| 단어장·일본어 학습 | feature/vocabulary / a0ac614 | C:/Users/SSAFY/orca/workspaces/routine/driftfish/vocabulary | 8092 |
| 친구들 | feature/friends-ux / 1000238 | C:/Users/SSAFY/orca/workspaces/routine/cormorant/friends-ux | 8093 |
| 디자인 시스템 | feature/design-system / 9589782 | C:/Users/SSAFY/orca/workspaces/routine/harlequin/design-system | 8094 |

위 다섯 포트의 실제 LISTEN을 확인했다. 8766은 당시 LISTEN이 없었다. 집중 담당의 8123을 8091 등으로 임의 변경하지 않는다.

각 담당자는 자기 worktree·서버·브라우저 탭을 사용한다. 같은 폴더에서 서로 checkout하지 않는다. worktree끼리 Git 브랜치 참조는 공유하지만 작업 파일·node_modules·검수 결과는 별도다. 작업 파일을 복사해 섞지 말고 합의한 커밋을 병합한다.

### 집중 담당

원래 사용자 요구:
- 휴식 중에도 더 공부하고 싶으면 건너뛰고 공부할 수 있어야 한다.
- 필기 제출의 앨범 선택을 없앤다.
- 시작·공부·휴식·촬영·제출·결과에서 다음 행동을 명확히 한다.

담당 커밋:
- 6498c01: 휴식 건너뛰기와 단계별 주요 행동.
- 679282e: 타이머 중심 집중 흐름, 기존 공부 중 페이지 정리.
- f67ed45: 보상 화면 유지, 휴대폰 타이머 헤더 조정.

해당 worktree의 docs/focus-ux-2026-11-03.md와 HANDWRITING_STUDY.md를 읽는다.

담당 문서상 구현: skipBookBreak, 일시정지된 휴식 지원, 타이머 ID로 중복 전환 방지, 과목·초안·실제 공부 시간 보존. 고정 25분이 아니라 기존 focusRamp 단계 사용. 앨범 선택을 해당 촬영 흐름에서 제거하고 권한 거부 시 설정·재시도 제공. BookStudy의 capture:true 같은 내비게이션 계약이 바뀌었으므로 통합 시 호출부를 확인해야 한다.

미정: 담당 문서에 휴식 자연 종료는 단계 시간 전체로 재시작하고, 건너뛰기는 남은 시간부터 재시작한다고 적혀 있다. 둘을 맞출지는 미정이다. PM이 새로운 시간·보상 정책을 임의로 확정하지 않는다.

16:11 기준 clean. develop의 공용 포트 수정 d2a65b6는 미포함이었다. scripts/check-action-flow-ui.cjs, themes.ts, ThemeContext.tsx, StudyHomeScreen 등에서 디자인 담당과 겹친다.

### 단어장·일본어 학습 담당

담당 커밋:
- 238d691: 정답 사전 노출, 상황/보기 순서 일치, 오답 때 성공 버튼이 보이는 문제 등 수정.
- c4abf6f: 샘플 주소를 8092로 변경.
- 69e995c: 안내 문구·버튼 말투 정리.
- a0ac614: 학습 카드 보조 버튼의 터치 영역 44px.

16:11 기준 다음 네 파일을 수정 중이었다. 건드리지 않는다:
- docs/japanese-session-sample-2026-11-03.md
- src/__tests__/japaneseSample.test.ts
- src/features/conceptLab/JapaneseSampleScreen.tsx
- src/lib/japaneseSample.ts

이 브랜치도 d2a65b6 미반영이었다. origin/feature/vocabulary는 a9fdf9f에 머물고 로컬 커밋이 앞선다. 원격만 보고 담당자 결과가 없다고 판단하지 않는다.

PM 후속 방향은 docs/PM-REVIEW-vocabulary-2026-11-03.md에 있다:
1. 문제·상황은 충분한 문장을 유지하고 상단 반복 안내만 정리한다.
2. 〜つもりだ의 PDF200쪽 근거가 needs_review이므로 확정 출처로 표시하지 않는다. 개념 ID를 보존하고 근거 확인 필요·샘플 별도 작성으로 구분한다.
3. 종이 쓰기는 사용자의 원래 요구에 따라 선택 경로로 유지한다. 말하기가 기본이고 종이에 써 볼게요를 선택하면 작성 안내와 사진 제출 링크를 보여 준다. BookStudy 이동과 샘플 완료·25분 공부·보상 성립은 별개임을 표시한다.
4. 다섯 표현의 뜻 보기를 쓴 응답은 도움을 받은 회상으로 구분하는 방향이다. 기존 저장값 호환성을 지킨다.

### 친구들 담당

1000238에서 탭 목적·친구 선택·실천 흔적을 정리했다. BoriHomeScreen.tsx, AnimalCharacterPicker.tsx, friendTraces.ts와 관련 테스트를 변경했다. 16:11 기준 clean이고 포트 수정은 미반영이다.

추가 방향 확인 필요: 디자인 담당 문서에는 사용자가 친구들 탭을 목표 탭으로 바꾸는 안을 검토 중이라고 적혀 있다. 이 PM 대화에서는 목표 탭 전환 확정 지시를 받지 않았다. 담당자에게 최신 사용자 지시를 확인하고, 친구들 유지가 확정됐다고 가정해 큰 통합을 하지 않는다. AnimalCharacterPicker는 설정 화면에서도 쓰므로 탭과 함께 삭제하지 않는다.

### 디자인 담당 — 통합 시 가장 중요한 상태

공통 색상·간격·글자·버튼·카드·폼을 정리한다. 해당 worktree의 docs/design-system.md를 읽는다.

커밋: 7c9aaf1(tokens/roles/공통 컴포넌트) → 886b66d → dbe84f9 → 9589782(담당자 확인·측정 기록).

16:11 기준 디자인 worktree는 집중 브랜치 f67ed45를 시험 병합 중이었다:
- MERGE_HEAD=f67ed45e9b12c5cafa1d47e86167889898b08076
- UU scripts/check-action-flow-ui.cjs
- 집중 담당의 여러 파일이 index에 올라와 있다. 이를 전부 디자인 담당이 새로 구현한 것으로 세지 않는다.
- 8094는 순수 디자인만이 아니라 시험 통합 변경을 포함할 수 있다.
- 무단 abort/reset/commit하지 말고 디자인 담당에게 현재 진행 상황을 확인한다.

디자인 브랜치는 d2a65b6 포트 수정을 포함한다. 충돌 해결 시 공통 previewUrl/PREVIEW_PORT와 집중 담당의 새 화면 흐름에 맞는 검수 내용을 모두 남긴다. 앨범 선택이 없어졌는데 filechooser를 기다리는 옛 검사를 되살리지 않는다.

디자인 문서의 공통 API: Action, Field, Choice, NavCard, Notice, EmptyState, LoadingState, Copy variant 등. Page는 오른쪽에 닫기/나가기/중단을 주면 뒤로 화살표를 자동 숨기는 설계다. 각 화면에서 의도대로 동작하는지 확인한다.

주요 충돌 지점: themes.ts와 집중의 focusTheme, ThemeContext와 FocusThemeProvider, 학습 탭 기본 버튼 경쟁, 카드 보조 버튼 44px, 동물 선택 라벨 크기. 공통 UI는 디자인 담당, 기능 상태·보상은 기능 담당/PM이 조율한다.

## 4. 공용 검수 포트 수정 — 이미 처리 완료

PM이 구현하고 develop과 원격에 반영했다. 다시 같은 수정을 만들 필요 없다.
- d2a65b6: scripts/lib/preview-url.cjs 및 검수 12개의 8082 고정 주소를 PREVIEW_PORT로 변경.
- f32edec: 종이 쓰기 경로의 PM 지시를 원래 사용자 요구에 맞게 명확히 함.
- develop 최신 병합 커밋: 9540be6.

PowerShell 사용 예:

```powershell
# 담당 worktree에서 미커밋 작업을 해당 담당자가 보존한 뒤
 git fetch origin
 git merge origin/develop
 $env:PREVIEW_PORT = '8092'
 node scripts/check-bundled-deck-web.cjs
```

미지정 기본값은 8082. 잘못된 값은 다른 서버로 대체하지 않고 오류를 낸다. 경로·쿼리는 유지한다. 원본 복사본은 필요 없다. 검사 기대 문구가 최신 UI와 맞는지는 별개이므로 모든 스크립트가 최신 화면에서 성공한다고 말하지 않는다.

Dot scripts/dot-learning-mcp.cjs --pair도 같은 환경 변수로 선택한 포트의 localhost/127.0.0.1만 허용한다. 다른 포트·외부·Origin 없는 요청은 403. 페어링 서버 자체는 127.0.0.1:8766이므로 하나씩 실행한다. 실제 로그인 토큰 전송·DPAPI 저장·Supabase 연결은 이번에 검증하지 않았다.

## 5. 사용자 확정 사항과 일하는 방식

- 가장 큰 문제는 화면마다 무엇을 눌러야 할지 모르겠다는 점이다. 주요 행동·상태·결과를 명확히 한다. 장식과 설명 패널을 늘리는 것만으로 해결하지 않는다.
- 기존 동물4종(북극곰/고슴도치/수달/고양이), 실제 Lottie, 브랜드 자산과 제품 규칙을 유지한다. 임의 친밀도·허기·과금·성장 보상을 추가하지 않는다.
- 스마트폰 일본어 타이핑을 싫어한다. 플래시카드에서 떠올린 뒤 뒤집고 자기 평가하는 방식이 기본이다.
- 이전의 아주 짧은 문제·해설 말투 요구는 철회됐다. 마지막 요구는 처음 봐도 상황과 질문을 이해할 수 있는 충분한 문장이다. 여러 줄의 시작 x값을 맞추고 필요한 조건을 삭제하지 않는다.
- 원래 N3/N2 어휘와 개념서를 섞지 않는다. 기존 진도·음성·복습 이력을 보존한다.
- AI 변형은 후보 보기 → 체크 → 생성 → 검증 → 검토 → 추가. 전체 선택 제공. 자동으로 문제를 늘리지 않는다.
- 같은 개념의 기존 문제/새 상황 결과를 구분한다. 새 문제 한 번 실패로 전체 능력을 초기화하지 않고, 빠른 응답만으로 답을 외웠다고 판단하지 않는다.
- 작은 수정까지 TDD/ECC 절차로 오래 걸리는 것을 싫어한다. 관련 스킬을 필요한 만큼 적용한다. 문구·배치는 해당 화면 확인 중심, 타이머·저장·보상은 관련 테스트. 매번 전체 검사나 새 iOS 빌드를 반복하지 않는다.
- 사용자가 Git Flow·별도 worktree·포트 배정을 채택했다. 스타트업 운영 사례를 설명했지만 그것만으로 현재 조직을 전면 재편하라는 지시는 없었다.

## 6. 일본어 자료와 샘플의 실제 상태

### 기존 어휘 덱

N3/N2는 별도 덱. N2는1774카드이며 원본은 C:/Users/SSAFY/Downloads/JLPT_N2빈출단어문형.pdf다. PDF_VOCABULARY_MANUAL.md, AUDIO_PRODUCTION_GUIDE.md, RESUME_WORD_WORK.md를 참조한다. 다른 PDF의 단어를 원래 N3 덱에 추가하지 않는다.

### N3 개념서

PDF는 C:/Users/SSAFY/Downloads/개념서.pdf, 374쪽 스캔본이다. 어휘를 제외한 PDF166–374, 209페이지가 추출 대상이었다.

모든 대상 페이지의 1차 추출·검사는 끝났지만 **모든 내용을 학습 가능한 카드로 완성한 것은 아니다.** 이 표현 때문에 사용자에게 혼동을 준 적이 있다.
- 처음 교재 추출776 = 학습 가능562 / 확인 필요214.
- 기존 실험까지 합쳐903 = 학습 가능686 / 보류217로 TestFlight39 배포.
- 이후 彼は留学生だ＿＿。에 답 ようだ를 넣은 잘못된 접속 카드1건을 보류했다. 현재 기준 학습 가능685. 현재 수치를 보고할 때는 다시 집계한다.
- 원문·그림·대본 누락, 언어·청취 검수 등이 남아 있다. 전체 카드화 완료라고 말하지 않는다.
- 저장한 합성 음성8개. 원음 전체 확보·전체 청해 완성을 뜻하지 않는다.
- assets/concept-lab/sourceCorpus.json, src/lib/conceptLabContent.ts, conceptLab.ts, src/features/conceptLab/를 사용한다.
- docs/n3-corpus-2026-11-03.md 참조. 옛 문서의 짧은 말투·배포 전 표현은 당시 기록이므로 최신 지시·배포 기록을 우선한다.

AI 누적 상한은 **$5**. 이전 종료 시 추정 실비 약$3.441160, 서버 사용·예약$3.539922, 남은 예약 가능$1.460078였다. **이번 인수인계에서 과금 원장을 다시 조회하지 않은 과거 값이다.** 추가 호출 전 최신 원장을 확인한다. N2의 이전 $15 한도와 별개다. 비밀 키를 클라이언트에 넣거나 키·JWT·서명 업로드 URL을 출력하지 않는다.

### 오늘의 일본어 샘플

각 담당 포트의 /?japaneseDemo=1로 체험한다. 사용자가 제공한 구성으로 문법 개념5개와 독해1개를 만들었다.
- 권장5분: 기본 예문5개의 이해·회상.
- 권장8분: 클럽 안내문1개, 근거 선택2문항, 모두 응답 후 해설.
- 권장7분: 새 상황5개, 표현 선택·문장 회상.
- 권장5분: 직접 정한 계획을 한 문장 말하고 예시와 자기 비교.
- 13응답을 기본/새 상황/독해/말하기로 나눠 저장하고, 중단·복귀와 결과 복원을 제공한다.

코드: src/lib/japaneseSample.ts, src/features/conceptLab/JapaneseSampleScreen.tsx. 저장 키 routine.japanese-sample.v1.<accountId>. 예문·지문은 샘플용 새 작성이며 교재 원문이 아니다.

미연결: 실제25분 타이머, 기존 FSRS due큐, 실제 시간·돈 보상, 녹음/음성 인식/AI 채점, 샘플-사진 검수-보상의 정산 통합, 새 청해 문제. 5/8/7/5는 권장 구성이고 처음5개도 고정 샘플이다. 완료 보상은 미리보기이며 실제 적립하지 않는다. 기존 개념서 FSRS와 진도는 그대로다. vocabulary 담당이 현재 문구·도움 사용·종이 쓰기 경로 등을 수정 중이다.

## 7. 기술·검증 경계

Expo SDK54 고정, RN0.81.5, React19.1이다. 업그레이드 금지. 설치된 Taste/ECC를 해당 작업에 맞게 사용한다. React Native 공통 컴포넌트를 쓰고 웹 전용 HTML/CSS로 대체하지 않는다.

검증 이력:
- a9fdf9f 기준 전체 Jest58 suites/344 tests 및 typecheck 통과.
- 초기 샘플 관련6 suites/36 tests, 웹13응답·복귀·결과 저장·360/390/768px 가로 넘침 없음. 이를 최신 담당 수정까지 통과한 증거로 사용하지 않는다.
- PM 포트 수정: node --test scripts/lib/preview-url.test.cjs 5개 통과, 변경 실행 파일14개 문법 검사, 실제8092에서 check-bundled-deck-web.cjs 통과.
- vocabulary 담당 문서는 관련49 tests 등을 보고한다. 담당별 최신 상태는 재확인한다.
- 디자인20개 화면 검수 명령·측정은 그 worktree의 docs/design-system.md 참조. 담당 보고와 PM 직접 검증을 구분한다.

실제 iPhone의 Screen Time·카메라 권한·가로 전환·음성·Lottie·키보드를 Windows 웹으로 검증 완료했다고 말하지 않는다. 공유 보상 변경은 저장/이력/Swift bridge까지 영향을 확인한다.

## 8. 마지막 실제 TestFlight 배포

**1.0.0(39)**. 2026-11-03 13:09 KST Apple VALID/IN_BETA_TESTING, 기존 내부 그룹 Team (Expo) 연결을 실제 조회로 확인했다. 이번 인수인계에서는 재조회하지 않았다.

- 개인 앱 bundle: com.newblueday.mycalendar
- Expo: hey9991s-team/calendar-app
- Expo project: 389de53e-8eb9-49bf-962c-b63d9a09bcdd
- 개인 Apple team: NR4Y2WD2S7
- ASC app: 6789025200
- EAS build: 38ea7466-e718-4c17-a405-7f925d1fcd9e
- Apple build: 88184262-704c-43b6-b30f-e053106e3230
- 기록: docs/release-concept-n3-2026-11-03.md

39 이후의 UI·일본어 샘플·담당별 기능은 미배포다. 다른 회사 앱의 기업용 Apple 계정과 혼동하지 않는다. App Store 공개 심사·출시는 실행하지 않았다.

새 배포 지시 없이 EAS Build/Update/Submit을 실행하지 않는다. 음성 포함 자산6766개라 과거 EAS Update는 플랫폼당1000개 한도에 걸렸다. AGENTS의 일반 OTA 우선 지시만 보고 같은 게시를 재시도하지 않는다. 대상 바이너리별 자산 검증 없이 음성을 빼고 배포해서도 안 된다. SDK·서명을 임의 변경하지 않고 필요한 경우에만 새 바이너리를 판단한다.

.expo/concept-release-20261103/에 IPA·해시·배포 결과·검수 이미지·직접 업로드 보조 코드가 있다. **옛 업로드 스크립트는 재실행하지 않는다.** .expo는 Git 제외이며 대량 백업이 있어 Metro/Jest 탐색 제외를 유지한다.

## 9. 이어서 할 우선순위

1. 디자인 시험 병합 상태를 담당자와 확인한다. 충돌 양쪽 의도를 이해하고 진행 중 작업을 버리지 않는다.
2. 담당자에게 최신 사용자 지시·잔여 작업·검증·미리보기 URL을 받는다. 특히 친구들→목표 탭 논의 상태를 확인한다.
3. 공통 디자인 API와 focusTheme를 맞추고 각 담당 화면의 적용 범위를 정한다.
4. focus/vocabulary/friends에 빠진 공용 포트 수정을 develop에서 반영한다. UI가 바뀌어 낡은 E2E는 최신 흐름으로 수정하고, 통과하려고 폐기한 UI를 되살리지 않는다. 짧은 말투를 전제로 하는 옛 검수도 최신 요구에 맞춘다.
5. 작은 기능 단위로 리뷰·통합한다. main/TestFlight는 유지하고 사용자 승인 후 release를 준비한다.

이번 인수인계 작업에서는 각 담당의 새 기능·충돌을 해결하거나 develop에 병합하지 않았다.

## 10. 보고·협업 원칙

짧고 구체적인 한국어로 무엇이 동작하고 무엇을 확인했으며 무엇이 남았는지 설명한다. 미연결 기능을 작동하는 것처럼 말하지 않는다. 이미 승인된 일반 작업을 같은 질문으로 반복 확인하지 않는다. 필요한 작업은 계획만 세우고 멈추지 않고 구현·검증까지 한다.

커밋 Author는 기존 사용자 설정을 유지한다. 담당자들의 새 커밋에 Co-Authored-By: Claude ...가 붙은 것을 실제 확인했다. 사용자는 외부 Git 기록의 AI 서명을 선호하지 않으므로 이후 추가하지 않도록 조율한다. 기존 커밋을 무단 rebase/force-push하지 않고 필요한 정리는 담당자와 합의한다.

관측 스냅샷: .expo/pm-handoff-20261103/snapshot.json. 비밀·토큰을 담지 않았다. 이것은 16:11의 기록이며 현재 상태를 대신하지 않는다.
