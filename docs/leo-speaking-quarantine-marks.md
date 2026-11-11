# speakingImports 격리 뒤 중복표식 보존 · Leo

2026-11-11 · 기준 develop `6eaf8152` · `fix/leo-speaking-quarantine-marks`

## 재현

Ada 보고 `41b6870d`를 바탕으로 별도 가짜 자료 시험을 만들었어요. 정상 등록 뒤 `confirmedChars=-1`로 손상시키면 `openSavedData`가 원형을 `setAside`의 `speakingImports[0]`에 보존해요. 활성 목록은 비어 중복 검사에서 이전 발화를 못 찾고 `already → new`가 돼요. 오래된 선택도 다시 인정돼요.

RED `f9f3490d`: `npm.cmd run typecheck` 종료 0 뒤 `npm.cmd test -- --runInBand --runTestsByPath src/__tests__/speakingImportQuarantine.test.ts`를 실행해 7개 실패·2개 통과를 읽었어요. 환경 오류가 아니라 중복 차단 실패였어요.

## 최소 수정

`src/lib/speakingImport.ts`만 바꿔요. `setAside`에서 정확히 `speakingImports[숫자]` 또는 전체 `speakingImports` 배열인 항목을 찾아 문자열 fingerprint와 등록 ID를 차단용으로만 읽어요. 다른 경로·배열이 아닌 값·비문자 표식은 섞지 않아요.

- 화면 준비와 저장 직전 재검사가 같은 중복표식 집합을 사용해요. 이미 열린 오래된 선택도 막아요.
- 격리된 ID로 재등록하는 것도 막아요.
- 손상 행을 활성 목록으로 되살리지 않아요. 글자 수·분·지급 단계·일일 상한 계산·보상 상수·원문 저장·safeLoad·백업 스키마는 바꾸지 않았어요.
- 원본 손상 값과 setAside를 그대로 보존해요. 읽기만 해도 새 지급 내역이나 저장 데이터가 생기지 않아요.

## 검사

GREEN: 같은 새 시험 9/9 통과, 최종 tsc 종료 0이에요. 이후 다음 회귀 검사를 함께 실행했어요.

```powershell
npm.cmd test -- --runInBand --runTestsByPath src/__tests__/speakingImportQuarantine.test.ts src/__tests__/speakingImport.test.ts src/__tests__/safeLoad.test.ts src/__tests__/safeLoadProvider.test.ts src/__tests__/routineBackupFlow.test.ts --coverage --collectCoverageFrom=src/lib/speakingImport.ts --coverageReporters=text
git diff --check
```

5 suite·109/109 통과, speakingImport 문장 98.75%·분기 95.23%·함수/줄 100%, 공백 검사 통과예요. 가짜 백업 2회 왕복, 손상/정상 행 공존, 전체 목록 격리, 혼합 손상 표식, 무관한 경로 무시, 읽기 전용성, 정상 새 발화의 기존 계산을 확인했어요. 실제 백업이나 계정·기기·돈 지급은 쓰지 않았어요.

## 인계와 한계

- 상태는 **review-ready**예요. 자기 기능을 자체 승인하지 않아요. Ada의 저장·보상 독립 리뷰가 필요해요.
- Ada `41b6870d`의 기존 characterization 시험은 의도적으로 `new`를 기대해요. 이 수정과 함께 통합할 때 `already`와 재등록 차단을 기대하도록 그 시험도 갱신해야 해요. Ada 원본 브랜치와 시험은 수정하지 않았어요.
- 이 브랜치는 이전 Leo 말하기 다듬기 `ce1bbcdc`를 포함하지 않은 별도 기준이에요. 공통 파일은 `speakingImport.ts`이고 이번 수정은 중복 검사/등록 부분이에요.
- fingerprint와 ID 자체가 모두 손실된 원문은 복원할 수 없어요. 격리된 지급 수치를 복원하거나 상한을 재계산하는 변경도 이번 범위가 아니에요.
- 전체 Jest·실제 백업·클라우드·iPhone 13 Pro는 미검증이에요. merge/push/빌드/배포는 하지 않았어요. 대표님 확인 필요: 독립 리뷰 뒤 통합 여부예요.
