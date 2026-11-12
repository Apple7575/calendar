# Vera 단어 초 적립 표시 · 2026-11-12

기준 e29ed04f3ca85a842d48d1c1295bfc3bec84b1e5, feature/vera-study-seconds-toast-20261112 / driftfish/study-seconds-toast예요. StudyScreens.tsx·전용 helper/test만 소유하고 StudyHome·model·Provider·원장·돈·native·공용 host는 변경하지 않아요.

## 실제 저장 경계

- 저장 전 toast.capture(dayKey)와 계정/day/focus/foreground 세대를 잡아요. updater 실행 때마다 before→after의 gradeBonus.seconds 실제 증가량을 새 review ID/after reps와 함께 덮어써요. Good/Easy 예상값이나 saved 총액을 새 보상으로 계산하지 않아요.
- 저장 ack 뒤 readSaved에서 비취소 review ID/day/word/reps, gradeBonus ID와 누적초 포함을 확인해요. eventKey는 review ID(카드 ID 포함)+after reps예요. 서로 다른 +1초는 별개이며 같은 receipt는 leaf Set과 공용 API에서 중복 방지해요.
- ownwords·switch off·same-day 중복·Again/Hard·no-op은 실제 delta0이라 receipt가 없어요. 기존 지급/60초 환산/정책은 그대로예요.
- focus/account ABA·day 변경·background 복귀·unmount는 늦은 표시를 폐기해요. 저장 실패는 재채점 잠금을 항상 풀고 stale 화면의 오류 표시만 억제해요.

## 표시 계약

- 완료 full scene.detail에 실제 '+N초 적립'을 넣고 show accepted일 때만 covered=true예요. rejected면 일반 reward 요청이며 실제 기기 표시 성공으로 주장하지 않아요.
- wordStep은 title에 '+5분 · 채점 +2초 적립'처럼 합쳐 medium과 야간 small pill 모두 숫자가 보여요. 기존 sound/tier/지급은 유지하고 해당 분기의 별도 초 toast0/covered 기록0이에요. celebrate(void) 요청의 표시 성공을 주장하지 않아요.
- 초만 있을 때 공용 reward toast 1개예요. API/Root/CelebrationHost의 실제 통합은 Felix/root 소유예요.

## 검사 결과와 한계

- 공용 Local\RoutineAppReviewCPU mutex, Wait50, node child 직렬로 실행했어요. 첫 전용2suite는 helper12 PASS + leaf12 PASS/1 FAIL이었어요. 이중 클릭 fixture가 재렌더 뒤 다음 카드의 handler를 읽은 오류라 같은 handler를 같은 act에서 두 번 호출하도록 fixture만 교정했어요.
- 영향 leaf suite만 재검사 **13/13 PASS**, helper 최초 **12/12 PASS**, 최종 유효 합계 **25/25**예요. 첫 실행 CPU09:47:53.950Z~09:47:59.631Z, 교정 재검 CPU09:48:30.110Z~09:48:33.941Z, exit0/2.891s예요.
- 실제 StudyScreens+실제 model transaction, 저장 ack/실패/rollback stub 및 toast/scene spy 경계 시험이에요. 실제 RoutineProvider 저장큐·네이티브·기기·스크린타임 반영·브라우저 시각 검증은 이번 시험 범위가 아니에요.
- Paul 지시로 own tsc 생략, root 결합 최종1회로 위임해요. 전체suite/Metro/빌드/merge/push0이에요.
- 검사용 Felix8b096490의 NudgeToast.tsx/nudgeToast.ts snapshot은 untracked로 보존하고 commit에 포함하지 않아요. sound/라디오/타팀 WIP 보존해요.
- 공용 source 지적: reward가 이미 표시된 뒤 useToastSource blur/unmount cleanup이 live token만 비우고 표시 item을 cancel하지 않는 P2예요. 독립 보고 contracts/vera-study-seconds-toast-20261112.md에 남겼고 Felix 보완/최종 exact source 재검토가 필요해요.
