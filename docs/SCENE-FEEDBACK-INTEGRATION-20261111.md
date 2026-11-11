# scene-feedback 통합 검수 인계 · 2026-11-11

Paul 지시 기준 develop `764abe0aeeb26c80462f9013bfee126b0502a1ed`에서 새 `feature/felix-scene-integration-20261111` / `cardinalfish/scene-integration`을 만들었어요. 본repo와 기존 scene-feedback/BL WIP는 수정하지 않았어요.

## 통합 구성과 충돌

- Felix e42fa6f8 → `490f10ec`, bee15c73 → `2829cb5f`, Ian 승인 역할993ec02d → `b50c5768`예요. 세 커밋 전체 의존성을 포함해요.
- Vera3a48b3ad → `13924d14`예요. 유일한 충돌은 FocusTimerScreen의 JSX 한 줄이에요. Vera incoming의 takeRest/onBreak, 저장후 readSaved/실제전환 확인, active 동물 숨김을 그대로 두고 Felix onFinish의 update 두번째 penaltyReason 옵션을 보존했어요. 양쪽 소유권은 기존 계약과 같아요. Vera에게 직접 충돌 내용/해소/검사 결과를 전달했어요. 터미널 입력 접수와 실제 회신 확인은 구분해 외부 보고에 남겨요.
- Ethan990caea → `fd3ce828`예요. 신규7파일만인 helper/검사/문서 커밋을 읽고 반영했어요. LoadingNotice는 helper로 포함되며 여기서 새 중복 spinner를 만들지 않아요.
- 첫 worktree checkout이 끝나기 전 적용 시도가 거부됐어요. 생성 완료와 빈 index/worktree를 확인한 뒤 제 대기 sequencer만 계속했고, 첫 역할 커밋의 누락을 확인해 별도로 명시 적용했어요. reset/abort/삭제 또는 다른 사람 작업 복원은 하지 않았어요.

## 새 적용

Overlay는 학습(start/review) 또는 휴식(rest) 역할 하나를 작은 라벨 칩+아이콘 한 곳에만 써요. Diana SPEC-ETHAN.md/accentRoles의 ink/soft/icon 쌍을 그대로 사용해요. 휴식 전체 배경은 중립 기본면으로 맞추고 큰 결과·동물·본문은 역할색으로 칠하지 않아요. 기존 main CTA/실제 성공 의미/벌점 화면 색은 유지해요.

FocusStart의 기존 busy를 계획 저장·집중 시작·휴식 건너뛰기·secondary 이어하기 Action loading에 연결했어요. 요청·정책·저장 로직은 바꾸지 않았고 Action 기존 spinner 하나만 표시해요. 저장을 지연시킨 실제 flow 검사에서 spinner 누락을 먼저 실패로 확인하고 보완했어요.

## main N2 WIP 경계

본repo WIP와 통합 diff의 교집합은 `src/features/routine/LongRadioScreen.tsx`의 Modal import예요. 해당 통합파일은 커밋된764abe0 기준에 import만 적용했고 본repo N2 파일을 복사하지 않았어요. JapaneseQuizScreen 및 N2 콘텐츠/음성/대본 파일은 이번 diff에 없어요. 추후 root 적용 시 LongRadio의 owner WIP에 어댑터 import 한 줄만 수동 보존 통합해야 해요. 파일 통째 덮어쓰기를 하면 안 돼요.

본repo tracked WIP 해시의 전후 자료는 외부 `team-reports/review/felix-scene-integration/main-wip-before.json`, `main-wip-after.json`, `main-wip-comparison.json`에 보관해요. 이 자료는 실제 백업이 아니라 작업 파일의 SHA256 목록이에요. 캐릭터 원본/포스터/fit와 벌점/보상 정책 원장 함수는 baseline과 diff가 없어요.

## 검증 해석

`experienceIntegratedFlows.test.tsx`는 실제 FocusStart 버튼/FocusTimer onBreak·onFinish/RoutineStudySessionScreen의 답변 핸들러, 실제 도메인 함수, RoutineProvider의 AsyncStorage 저장큐, 실제 ExperienceFeedbackRoot/Provider를 함께 실행해요. 안내가 디스크 전에는 없고 성공 뒤에만 보이며 닫기가 재저장/재차감을 하지 않는지 확인해요. 같은 벌점 종료 재실행과 저장실패도 확인해요. AsyncStorage/native·시각적 주변 컴포넌트/Overlay 렌더는 테스트 대역이에요. iPhone 물리적 버튼/OS 상태 검증은 아니에요.

웹 검수는 최신 실제 Overlay/fit/포스터를 격리한 무원장 fixture예요. 본 앱 실제 계정/저장/Screen Time을 연결하지 않아요. 학습/rest 보조 아이콘 SVG와 실제 동물 SVG를 구분해 동물은 한 개만 확인해요. 390×844 light/dark/웹160%글자/reduced-motion과 닫기/버튼 범위를 기록해요. 전체 앱 통합 브라우저/기기 검증과 구분해요. 재현은 `.expo/feedback-visual` 전용 Metro8899와 `FEEDBACK_PREVIEW_URL=http://localhost:8899`, `FEEDBACK_CDP_PORT=8900`으로 scripts/check-experience-feedback-web.cjs를 실행해요.

최종 해시/검사 수치는 외부 codex-reports/felix.md 마지막 통합 항목이 기준이에요. Ada+독립 code/money·June→Diana·iPhone13Pro/VoiceOver/DynamicType/OS 모달 검수는 별도이며 root merge/push/build/export/EAS/배포/유료 호출은 하지 않아요.

## 최종 시각 보완

처음 PNG에서 Ionicons 글꼴이 준비되기 전 네모가 보였어요. 새 상황 아이콘만 기존 react-native-svg의 작은 Path로 그려 외부 글꼴 준비에 의존하지 않도록 보완했어요. 캐릭터/자산 원본은 바꾸지 않았어요. 보완 뒤 웹12개를 다시 실행했고 대표 이미지를 직접 확인했어요. 최종 JSON/PNG는 통합 tree `.expo/scene-feedback-evidence/`에 보존해요.
