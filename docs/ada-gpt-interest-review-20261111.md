# Ada GPT 이자 제외 교차리뷰 — 2026-11-11

- 대상: `9a21dc0e0bb5ada2a1e0b2d52b5fa636d3e2e3a1`.
- 판정: **보류**예요. 정상 저장 자료의 제외 계산은 합격이고, 손상 기록 격리 뒤 제외가 풀리는 경우가 남아요.
- worktree: `catshark/review-gpt-interest`, 브랜치 `feature/ada-review-gpt-interest-20261111`.

`src/__tests__/adaExternalInterestReview.test.ts` 새 교차시험 2/2, `tsc --noEmit` 종료 0이에요. 기존 commitments/speaking 검사는 diff와 작성자 증거를 읽고 의미 없이 반복하지 않았어요.

## 새로 확인한 것

- 가짜 GPT 가져오기로 얻은 15분과 미사용 기록 15분은 백업 codec 왕복 뒤에도 그대로예요. 정상 기록에서 외부 15분을 빼므로 다음 04시 이자는 0원이고 재정산도 그대로예요.
- **높음:** 같은 가짜 행의 `confirmedChars`만 -1로 깨뜨리면 `openSavedData`가 행을 보관하고 활성 목록에서 빼요. `bonus.speaking=15`는 남지만 `speaking.ts:63-65`의 externalSteps/externalSpeakingMinutes는 활성 목록만 읽어 0이 돼요. 이후 백업을 왕복하고 04시에 정산하면 외부 시간 15분에 가짜 계산상 이자 300원이 생겨요. 실제 돈 지급·API는 없어요.
- 시험의 PASS는 위 문제 재현 성공도 포함하므로 이 SHA를 안전하다고 승인하지 않아요.

## Leo 연결

기존 중복표식 상실의 재현은 `41b6870d`의 `src/__tests__/build59AdditionalStorage.test.ts:36`에 있어요. `setAside` 원형은 남지만 새 붙여넣기의 상태가 already에서 new로 바뀌어요. 이번 시험은 같은 격리가 이자 제외 표식에도 영향을 준다는 추가 증거예요. 외부 대화의 중복 방지와 외부 시간 제외를 둘 다 유지해야 하며, 보관된 행을 새 보상으로 복원해서는 안 돼요. 최소 수정의 회귀 기준으로 넘겨요.

작은 목표 이자 제외와 payable 계산이 겹쳐 통합 SHA에서 두 제외가 함께 보존되는 확인도 필요해요. 새 보상 정책·수치는 바꾸지 않았어요. 실제 백업·지급·iPhone 13 Pro는 미검증이에요.
