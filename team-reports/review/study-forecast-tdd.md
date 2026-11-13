# 미룬 카드 복습 예측 · Theo · 2026-11-11

오늘 분량을 나눠 미룬 카드를 예측 화면에서도 내일 이후로 볼 수 있게 해요. 실제 복습일·계획·학습 기록·보상은 수정하지 않아요.

- RED: 기준 `6eaf8152`에서 새 테스트 2개 실패, 기존 3개 통과예요. 실제 120장 계획은 오늘 40장·미룸 80장이지만 기존 예측은 오늘 120장이었어요. tsc 통과 후 실패 재현을 `0509687a`에 남겼어요.
- GREEN: `studyForecast`에서 오늘 저장된 `deferredIds`를 읽고, 오늘 또는 밀린 카드만 내일로 이동해요. 이미 추가 복습으로 미래에 잡힌 카드는 실제 due를 따르고, 숨김과 미룸이 겹쳐도 한 번만 세요. 어제 미룬 기록은 오늘 예측을 밀지 않아요.
- 관련 검사: `studyForecast`, `reviewBalance`, `routineModel`, `studyExclusion` 4파일 50개 통과예요. 예측 파일 줄/함수 커버리지 100%, 문장 96%, 분기 94.59%예요.
- 명령: `npm.cmd test -- --runInBand src/__tests__/studyForecast.test.ts src/__tests__/reviewBalance.test.ts src/__tests__/routineModel.test.ts src/__tests__/studyExclusion.test.ts --coverage --collectCoverageFrom=src/lib/studyForecast.ts`
- 못 본 것: iPhone 13 Pro와 브라우저 화면은 확인하지 않았어요. 계산 경로만 바꿨고 빌드·배포·전체 Jest는 실행하지 않았어요.
- 대표님 확인 필요: 내일의 실제 분산 계획은 아직 없어 내일을 가장 이른 예상일로 표시해요. 미래 재분산·응답은 예측하지 않아요.

후속 검증: 손상된 deferredIds(문자열·숫자/null 혼합)와 어제 미룸 만료·조회 시 계획을 만들지 않는 검사 2개를 보강했어요. 예측 테스트 7개가 통과했어요. 전체 관련 검사의 고유 테스트는 52개이고, 시뮬레이션은 별도 1개예요. 앞의 커버리지 수치는 보강 전 5개 예측 테스트로 측정한 결과예요.
