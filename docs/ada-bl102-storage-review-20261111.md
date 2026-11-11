# Ada BL-102 저장 교차리뷰 — 2026-11-11

- 대상: `ce9d65c2b3b6448a083a18da09ac31c2c10f7ffa`.
- 판정: **보류**예요. 원장 자체의 중복·불일치 방어는 확인했고, 하루 보너스와 원장의 불일치가 남아요.
- worktree: `catshark/review-photo`, 브랜치 `feature/ada-review-photo-20261111`.

`src/__tests__/adaEffortPhotoStorageReview.test.ts` 새 교차시험 4/4, 최종 `tsc --noEmit` 종료 0이에요. 작성자 기존 126개·tsc·screen-time 검사 증거는 재사용하고 반복하지 않았어요. 새로 추가한 교차시험의 타입 검사는 별도로 확인했어요.

## 결과와 blocker

- 정상 partial +5 기록은 백업 codec 왕복 뒤 재정산으로 늘지 않고, 같은 사진 hash도 다시 쓸 수 없어요.
- 깨진 effortPhotos가 격리되면 `beginEffortPhoto`는 추가 지급을 막아요. 기존 speakingImports의 격리 뒤 신규 등록 허용과 다르게 이 경로는 닫혀 있어요.
- **높음:** partial 지급 원장은 5분인데 `days.*.bonus.effortPhoto`만 10으로 깨뜨린 기록은 `openSavedData → makeBackup → JSON → openBackup → validateRoutineData`를 통과해요. 지급 원장이 아예 없는 경우도 같아요.
- 이때 네이티브 `rewardSyncExtras.handwriting`는 원장 기준 5/0으로 안전해요. 그러나 `routineModel.ts:193`의 `earned`는 day bonus만 읽어 10이 돼요. 가짜 미사용 0분·기존 가짜 지갑을 붙여 다음 04시 이자를 계산하면 잘못된 10분에 300원이 붙어요. 실제 지급은 없어요.
- `safeLoad.ts:44`의 validateEffortPhotos는 원장 내부만 확인하고 day bonus와 대조하지 않아요. 정상 partial 5분 또는 원장 없음 0분의 분모로 모든 경로가 일치하도록 기존 자료 모순 방어가 필요해요. 돈 수치나 보상 정책 변경 제안이 아니에요.

첫 새 시험에서 native도 10일 것이라는 예상은 실제 5/0이라 틀렸고, 소스와 결과를 확인해 바로 정정했어요. 최종 재현은 earned/이자와 native가 서로 다른 숫자를 읽는다는 내용이에요.

서버 초안·실제 AI·촬영·파일 삭제·iPhone 13 Pro는 이번 리뷰의 합격 범위가 아니에요. 실제 서버 미연결과 작성자의 실기기 미검증 경계는 유지해요. 실제 백업·실제 돈 지급·보상규칙 변경은 하지 않았어요.
