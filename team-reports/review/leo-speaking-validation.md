# Leo 말하기 검증 · 2026-11-11

기준 `6eaf8152`, 브랜치 `feature/leo-speaking-import-polish-20261111`예요.

## BL-101

대표님이 가짜 대화의 내 말만 선택하고 GPT 답변·코드 속 예제를 잘못 등록하지 않는 흐름을 시험했어요.

- RED `8bf4c8c4`: `npm.cmd test -- --runInBand src/__tests__/speakingImport.test.ts`에서 8개 실패, 81개 통과를 읽었어요. 단독 역할명·Markdown·미지원 역할·코드 예제가 재현 원인이었어요. tsc도 종료 0이었어요.
- GREEN `196a71da`: 같은 시험 89개 통과예요. 화자명 외 문장은 그대로 남기고, 불명확한 역할은 자동 선택하지 않아요. 코드 블록 안 화자명은 외부 화자 전환으로 해석하지 않아요.
- 커버리지: `npm.cmd test -- --runInBand src/__tests__/speakingImport.test.ts --coverage --collectCoverageFrom=src/lib/speakingImport.ts --coverageReporters=text`에서 문장 99.41%, 분기 96.35%, 함수·줄 100%예요.
- 정산·보상 상수·중복 지문·저장 형식은 바꾸지 않았어요. 기존 가짜 백업 round-trip 시험은 통과했고 실제 백업은 열지 않았어요.

## BL-94

핵심 질문은 ‘이번 답변을 어느 속도로 말했고 어떤 군말이 인식됐나요?’예요. 주요 행동은 기존 ‘말한 내용 보기’ 하나예요. 분당 글자 수와 인식된 군말을 별도 묶음으로 보여 주고 폭이 좁으면 줄을 바꿔요. 설명은 펼친 상태에 둬요. 속도 좋고 나쁨을 판정하거나 새 목표를 만들지 않았어요.

- `npm.cmd test -- --runInBand src/__tests__/speakingKoLines.test.ts src/__tests__/speakingReview.test.ts`: 12/12 통과예요. 숫자의 단위·접기/펼치기·짧은 답변·외부 대화의 측정치 부재를 확인했어요.
- 기존 시험의 unmount를 act로 감싸서 React 경고 없이 통과했어요.
- 빈 기록은 기존처럼 카드를 만들지 않아요. 짧은 기록·외부 붙여넣기에는 녹음 기반 수치를 만들지 않아요. 저장·오류·진행·보상 흐름은 그대로예요.

## 확인 경계

실제 iPhone 13 Pro·음성 인식·ChatGPT 복사 payload·웹 화면 캡처·VoiceOver·큰 글씨는 아직 확인하지 않았어요. React 렌더러 확인은 실제 화면 확인과 달라요. 적용한 Taste 스킬 버전에는 저장소가 지목한 `references/app-screens.md`가 없어 기존 앱 토큰과 네이티브 View/Copy를 유지했어요. 웹사이트용 레이아웃·색상 생성은 적용하지 않았어요.

전체 Jest·EAS 빌드·배포·merge·push는 하지 않았어요. package.json에 build/lint 스크립트는 없어요. 네이티브·타이머·보상 규칙을 바꾸지 않아 screen-time 검사는 이번 변경 범위 밖이에요. 대표님 확인 필요: 실제 복사 형식과 기기의 가독성이에요.

최종 UI 변경 뒤 
pm.cmd run typecheck 종료 0과 git diff --check 통과를 확인했어요.
