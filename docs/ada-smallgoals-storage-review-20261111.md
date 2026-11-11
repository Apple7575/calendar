# Ada 작은 목표 저장 교차리뷰 — 2026-11-11

- 대상: `87e22644fedccc3e62cb1188ccca4fe75b58280c`, Grace 후속 `65d6ccd2e8b97bcb5f81a5015e55013607ba5193`.
- 판정: 두 SHA 모두 돈·저장 통합은 **보류**예요. Grace 추가 diff 자체는 돈·저장 무변경으로 합격이에요. 아래 문제는 부모 구현에서 이어져요.
- 분리 worktree: `catshark/review-goals`, 브랜치 `feature/ada-review-goals-20261111`.
- `87e22644 → 65d6ccd2`의 `src/lib`·safeLoad·routineBackup·RoutineProvider 차이가 없고 조상 관계도 확인했어요. 같은 로직 검사를 두 번 반복하지 않고 후속 SHA에서 한 번만 했어요. Grace 기존 57개 시험·tsc 보고도 재사용했어요.

## 새 가짜 기록 시험

`src/__tests__/adaSmallGoalStorageReview.test.ts` 5/5, `tsc --noEmit` 종료 0이에요. 문제를 고정한 characterization 시험은 PASS가 안전성 합격을 뜻하지 않아요.

1. 정상 작은 목표 +5 완료는 `makeBackup → JSON → openBackup` 뒤 같은 목표를 다시 눌러도 보상이 늘지 않아요.
2. **높음:** 완료한 목표가 전혀 없는 기록에 `days.*.bonus.smallGoal=31/35/999`를 넣어도 `openSavedData`·실제 백업 codec·`validateRoutineData`가 통과해요. `earned`와 `rewardSyncExtras.handwriting`도 그 숫자를 그대로 읽어요. 구현에 있는 하루 상한 30분을 넘으며 31분은 5분 단위도 아니에요. `routineModel.ts:192`는 양의 안전 정수만 확인하고 행 합계나 상한을 확인하지 않아요.
3. **높음:** 정상 완료 행의 `doneAt`만 빠지고 `rewardMinutes=5/rewardDay`와 하루 보너스 +5가 남은 가짜 손상 기록을 열면, 같은 행을 완료할 때 +10이 돼요. `smallGoals.ts:37`은 이 모순을 허용하고 `:88`은 doneAt만으로 재지급을 막아요.

안전한 다음 조치는 기존 완료·지급 표식과 하루 원장의 모순을 새 지급 근거로 쓰지 않도록 하는 최소 방어예요. 새 수치·보상 규칙은 이 리뷰에서 만들거나 바꾸지 않았어요. 손상 원형을 버리지 않아야 해요.

## 통합 의존성

작은 목표의 이자 제외와 `9a21dc0e` GPT 이자 제외는 `commitments.ts`의 같은 payable 계산을 각각 바꿔요. 아직 두 제외를 함께 담은 통합 SHA는 검증하지 않았어요. 한쪽 공식을 고르는 것으로 통합 완료로 세면 안 돼요. 이 리뷰는 merge하지 않았어요.

실제 백업·서버·기기·실제 지급은 쓰지 않았어요. iPhone 13 Pro·네이티브 반영·시각 검수는 미검증이에요. 대표님 확인 필요: 모순 기록의 최소 방어 후 재리뷰와 통합 SHA 지정이에요.
