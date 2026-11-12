# Scene Feedback API v1 · Felix → Vera / Ian / Paul · 2026-11-11

계약 고정 v1이에요. 기준 develop `4b2af79d`, Felix 브랜치 `feature/felix-scene-feedback-20261111`, 폴더 `cardinalfish/scene-feedback`예요. 기존 WIP는 보존해요.

## Vera leaf 연결 API

```ts
// src/lib/experienceFeedback.ts
export type ExperienceKind = 'focus-start' | 'focus-rest' | 'review-complete';
export type ExperienceEvent = {
  key: string; // 같은 실제 세션/단계/학습완료에 고정된 key. Date.now/random으로 매번 새로 만들지 않아요.
  kind: ExperienceKind;
  title: string;
  result: string; // 실제 시작/휴식/복습 결과. 예측 보상이나 지급 성공을 쓰지 않아요.
  detail: string;
  next?: {label: string; onPress: () => void}; // 탐색/닫기만. 보상/벌점 저장을 다시 호출하지 않아요.
};
// src/features/routine/ExperienceFeedbackProvider.tsx
export function useExperienceFeedback(): {
  show: (event: ExperienceEvent) => boolean;
  dismiss: () => void;
  active: boolean;
  block: (owner: string) => () => void;
};
```

- `useExperienceFeedback`는 Provider 밖에서는 안전한 no-op을 반환해요(leaf 단독 시험용). 실제 앱에는 Felix가 한 번 설치해요.
- 상태를 바꾸는 동작은 `await update(fn)` 성공 후에만 `show`해요. 실패/cancel/같은 상태 재실행/0보상에는 성공 보상 문구를 쓰지 않아요. 단순 집중 시작·휴식 시작은 보상 성공과 구분해요.
- 예: `show({key:'focus-start:'+savedTimer.id, kind:'focus-start',title:'집중을 시작했어요',result:'지금 할 일 한 가지',detail:'...',next:{label:'타이머로 가기',onPress:...}})`.
- `show`가 false면 중복/백그라운드/다른 화면 점유 때문에 표시하지 않았다는 뜻이에요. leaf에서 다시 강제 재시도하거나 타이머를 걸지 않아요.
- 다른 modal/축하를 띄운 상태에는 effect에서 `return block('leaf:기능명')`으로 점유하고, 닫을 때 release해요. 동일 트리거의 기존 축하와 새 show를 동시에 호출하지 않아요. 기존 축하가 있으면 새 화면으로 대체하거나 이번 이벤트를 생략해요.
- Vera 수정 허용: 비벌점 3경험의 leaf 화면/leaf 시험만이에요. 공용 파일·RoutineProvider·nav root·정책 계산은 Felix 소유예요.
- 캐릭터/동작 인자를 leaf에서 넣지 않아요. 공용 렌더러가 Ian의 상황별 역할을 선택하고, 준비된 새13종+기본 idle만 표시해요. 역할표가 아직 없으면 준비된 새 친구의 idle로 표시해요.
- 동작만 있는 가짜 예시 경로는 성공 증거로 삼지 않아요. 실제 저장 트리거와 세션 key를 Vera 보고서에 남겨요.

## Felix 벌점 저장/표시 계약

`RoutineProvider.update(fn, {penaltyReason: '실제 동작 이유'})`의 두 번째 인자는 선택 항목이에요. 기존 한 인자 호출은 동작을 바꾸지 않아요. 실제 AsyncStorage 저장 성공 뒤, 그 저장 전후에 새로 생긴 focusPenalties/emergencyUnlocks/약속 미이행 원장행만 읽어 UI receipt를 만들어요. 예상 focusQuitPenalty를 확정 결과로 복사하지 않아요. hydration/복원/import에는 이 옵션을 주지 않아요. receipt는 메모리 UI event이고 RoutineData/원장/백업에 저장하지 않아요.

실제 신규 확정분·금액이 모두 0이면 차감 성공 화면을 만들지 않아요. 취소·실패·동일 id는 안내하지 않아요. 결과 화면을 열고 닫아도 저장 함수는 실행하지 않아요. 실제 긴급해제는 begin 저장→native open→finish 저장으로 구분하며, native open 이후 finish 저장 실패는 복구 필요 안내로 보여요. 이 상태를 미해제/무벌점으로 안내하거나 자동 재과금하지 않아요.

버튼 예상 안내는 기존 정책 함수가 반환한 현재 minutes/won을 그대로 표시해요. 실제 영수증은 확정 원장행에서 읽어요. 0인 항목은 그대로 0/해당 없음으로 구분해요. 계산·원장·상한·차감 시점은 바꾸지 않아요.

## 표시 수명

공용 전체화면은 한 장만 표시해요. 중복 key는 앱 프로세스 내에서 한 번, 백그라운드 전환/계정 전환/뒤로가기 때 정리해요. 강제 대기·무작위 팝업·자동 재표시·앱 재진입 옛 원장 안내는 없어요. 큰 글자·스크롤·명확한 닫기/다음·VoiceOver·reduce-motion을 지원해요.

## v1 유지 · 모달 상호배제 통합 보완

Vera용 show/dismiss/active/block API는 그대로예요. 최신 Provider는 가벼운 `ExperienceFeedbackContext.ts`에서 hook을 재export해요. 기존 RN Modal 소비자는 `ExperienceModal.tsx` 어댑터를 사용해 화면 점유를 등록해요. 기존 모달이 열려 있으면 새 receipt를 기다리게 하고, 공용 전체화면이 먼저 있으면 새 모달은 그 화면이 닫힌 뒤 보여요. UI props/callback은 그대로 전달하고, 원장 동작은 넣지 않아요. 새로운 모달도 이 어댑터 또는 block API를 써야 해요. ExperienceOverlay 자체는 어댑터로 감싸지 않아요.

최신 전체 host 검증에는 Context/Modal 두 파일도 필요해요. e42fa6f8 초기 4파일 스냅샷만 최신 파일로 일부 교체하면 안 돼요. 실제 통합은 Felix 최종 커밋 전체와 Ian 역할 의존성을 사용해요. FocusTimer의 onFinish는 Felix, onBreak는 Vera 구간이에요. 기존 동물 fit 파일은 계속 별도 담당 소유예요.
