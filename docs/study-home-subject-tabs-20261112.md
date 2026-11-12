# Study 주제 진입과 4탭 · 좁은 검증

2026-11-12 · #9SL5U/#GLB5G · 기준 `e29ed04f3ca85a842d48d1c1295bfc3bec84b1e5` · `feature/grace-study-tabs-20261112`예요.

## 소유와 UX 계약

`StudyHomeScreen.tsx`와 새 전용 `StudyLandingControls.tsx`, 전용 시험/이 문서만 변경해요. `StudyScreens.tsx`는 재export 그대로예요. Diana의 `team-reports/design/study-ux-contract-20261112/diana/CONTRACT-GRACE.md` 및 Grace의 `team-reports/contracts/grace-study-tabs-20261112.md`를 공유했고 leaf 범위/기존 진입 경로 재사용에 동의받았어요. UX 계약이며 코드/실물 PASS는 아니에요.

Page ‘학습’+설정 한 벌, 기존 Segments의 word/focus/speak/content·단어/집중/말하기/콘텐츠 순서와 44pt 이상/selected 접근성 표현은 유지해요. 각 패널에 같은 전용 섹션 헤더를 사용해요. 기존 주요 Action은 그대로이고 새 주제/단어장 선택·관리는 보조 영역이에요. SectionPane의 마운트 유지/친구 숨김과 route section 일회소비도 그대로예요. 공통 UI/전역 tokens/FocusStart 구현은 수정하지 않아요.

## 주제를 혼동하지 않는 연결

|화면|고르는 값|기존 도착점|선택만으로 저장 여부|
|---|---|---|---|
|단어|실제 설치된 `deckId` / 전체|`RoutineStudySession {level:'full',deckId}`|화면 로컬 필터만, write0|
|집중|기존 `SUBJECTS`+habitOrder의 사용자 subject|`BookStudy {subject}`|기존 준비/확인 화면 진입만, write0|
|말하기|기존 topicId·질문 묶음|기존 SpeakingHome→SpeakingSession|기존 동의·주제·언어 규칙 그대로|
|콘텐츠|기존 링크/아이디어|기존 ContentHome 인증/기록|공통 과목/언어를 붙이지 않음|

영어 집중을 고른다고 단어장/말하기 언어를 함께 바꾸는 새 schema/상태는 없어요. 영어 단어장이 없다면 가짜 선택지를 만들지 않아요. 실제 단어장 관리 경로만 위로 노출해요.

## #9SL5U 원인 후보와 영어 실제 payload

소스에서 `bookStudy.SUBJECTS`에 영어는 이미 있어요. `FocusRampStart`는 과목 Choice를 `status.needsPlan`에서만 보여 주고, 이후 `outputDraft`가 있으면 주제 Field도 숨겨요. 계획/완료 복귀 후 주제 선택이 사라져 보일 조건은 확인했지만, 실제 RN/기기 재현은 아직 실행하지 않았어요.

새 `FocusSubjectChoices`는 학습 홈 집중 패널의 위쪽에 항상 있어요. 선택 표시는 현재 draft/진행 타이머의 실제 subject를 읽어요. 준비 안 됐거나 필기 확인이 pending이면 disabled이고 handler도 진입을 막아요. 새 선택을 현재 저장된 과목처럼 미리 표시하거나 타이머/계획을 덮지 않아요.

1. 영어 준비 선택 → `StudyHomeScreen.openSubject('영어')` → `navigate('BookStudy',{subject:'영어'})`예요.
2. BookStudy에 다른 draft가 있으면 기존 `switchTo`/`switchConfirm` 확인과 기존 벌점·저장 guard가 먼저예요. 필기 submit/review 중에는 기존 controller가 바꾸지 않아요. 이 파일/정책은 수정하지 않았어요.
3. 기존 BookStudy는 새 준비 화면의 `FocusStart compact initialSubject={route.params?.subject}`로 넘겨요. 영어 선택은 FocusRampStart의 초기/Choice/Field 값에 들어가요.
4. 계획 저장 handler는 `saveFocusPlan(s,id,subject,plan)`→`claimFocusPlan`에서 그 subject를 새 plan과 outputDraft에 보관해요. 기존 계획은 단순 새 선택으로 고치지 않아요.
5. 시작 handler는 `startOutputStudy(s,id,subject)` 뒤 `startBookTimer(next,id,next.outputDraft.subject,...)`를 호출해요. 저장된 draft subject를 타이머에 쓰는 기존 guard를 유지해요.

`initialSubject`는 기존 FocusStart의 초기값이며 현재 draft를 몰래 교체하는 새 prop 동기화 코드를 넣지 않았어요. 다른 과목 전환은 기존 BookStudy 확인 흐름을 통해요.

## 요청한 복귀 경로의 확인 범위

읽은 경로는 Study→기존 FocusStart→FocusTimer→BookStudy(capture)→필기 확인/EarnedReward→공부 마침의 `popTo('Main',{screen:'Study'})`/NextStudyGate→NextStudy `goBack()`→Study예요. 실제 stack·사진 인증·보상 완료·실기기 경로를 실행한 것은 아니에요.

새 시험 정의는 같은 순수 `finishFocusRun`/`askNextStudy`/`answerNextStudy`로 합성 완료·예약 복귀 상태를 만든 뒤 실제 StudyHome의 집중 진입에서 영어 BookStudy payload가 다시 노출되는지 확인하게 했어요. 실제 FocusTimer/BookStudy/EarnedReward/NextStudy 화면 전체 통합 재현을 대신하지 않아요. 해당 파일은 다른 오너 영역으로 수정하지 않았어요.

## 승인된 좁은 검증과 미확인

시험 8개를 제품 코드보다 먼저 작성했고, Paul의 소스 우선 지시에 따라 실행은 후속 CPU 승인 뒤 했어요. 제품 4파일과 원래 NM 링크를 본인 `.expo/grace-study-validation-20261112/`에 보존한 뒤, 본인 StudyHomeScreen만 e29ed04f 기준 blob으로 임시 대조하고 finally에서 제품 바이트를 복원했어요. 다른 WIP는 건드리지 않았어요.

|단계|실제 결과|의미|
|---|---|---|
|첫 RED 대조|신규8 중2통과/6실패|featureSwitches getter 대역 누락이므로 유효 RED 아님|
|첫 영향 검사|4suite25 중18통과/7실패|신규 getter·기존 탭 시험 useRoute 대역 누락. 과목1/진입단계15는 통과|
|대역 보완 후 기준 대조|신규8 중3통과/5실패|영어 주제 진입 부재 assertion으로 실패하는 유효 RED|
|제품 복원 후 영향 재검사|신규8+기존 탭1 = 9/9 PASS|영어 subject·plan/timer payload·탭/실패 값 보존 확인|
|기존 통과16|첫 결과 재사용·재실행0|subjectOther1+focusFlowStage15, 중복 가산 없이 관련25개 확인|
|tsc --noEmit|exit0|정책 변경 전에 이미 시작한 검사를 중단하지 않고 결과 수집. 추가 owner tsc 반복0, root 결합 tsc는 별도|

첫 자동 summary의 RED 판별은 setup 실패까지 유효로 분류한 오류가 있어 원본을 보존하고 `run01-assessment.json`에서 명시적으로 무효 판정했어요. 후속 summary는 실제 누락 진입 assertion과 fixture 오류 여부를 구분해요. 실패 기록은 지우지 않았어요.

검사는 `Local\RoutineAppReviewCPU` 공용 runner `Mode node`, `WaitSeconds50` 아래 직렬이었고 busy75는 없었어요. 첫 fixture 실패 후 허용된 영향2suite만 재검사했어요. 기존 탭 시험은 route 대역과 관계없는 radio/search leaf 대역만 보완했고 기존 마운트/테마/친구 숨김 assertions는 유지했어요. 제품 source SHA256은 기준 대조 전후 모두 `c454e59081fada27edb165a888284d0b7771385126a3cc42dc115d1e9fa185e8`로 복원됐어요.

실행 범위는 기존 plan이 있어도 영어 진입 표시·선택만 write0, 4탭 순서/Page·패널 마운트 유지, route 일회소비, 실제 deckId 전달, 미준비 disabled, 실제 기존 FocusStart의 영어 Field→plan/timer payload, 저장 실패 값 보존, 합성 복귀 후 영어 진입이에요. UI primitive/플랫폼/Provider는 대역이고 데이터는 합성이에요. 실제 계정·사진·외부 API·원장 지급은 사용하지 않았어요.

증거는 본인 `.expo/grace-study-validation-20261112/run01-{red,green,summary,assessment}.json`, `run02-{red,green,summary}.json`과 회사 `team-reports/review/grace-study-tabs-20261112/`에 있어요. 첫 CPU 종료는 exit1, 후속 종료는 exit0이며 둘 다 finally 해제를 확인했어요.

새 Metro·브라우저·렌더는 실행하지 않았어요. 기존 경량 RN390 표면에서 영어·4탭·실패/비활성, June→Diana 동일 SHA 순서가 남아 있어요. 실제 전체 복귀 stack·큰 글자·키보드·가로·native는 미검증이에요. 새 저장/과목/보상 정책 결정은 없어요.
