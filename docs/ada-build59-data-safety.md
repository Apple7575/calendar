# Ada 저장 안전 점검 — 2026-11-11

기준은 `develop`의 `6eaf8152`예요. 가짜 기록만 썼어요. 실제 백업·계정·서버·기기 저장소는 열지 않았어요. 앱 동작·돈·스크린타임 규칙은 바꾸지 않았어요.

| 대상 | 이 기준 코드의 실제 상태 | 시험과 한계 |
|---|---|---|
| `days.*.plan.deferredIds` | 저장됨 | 정상 왕복, null·숫자·문자열·객체·혼합 목록 시험. 원값은 남고 `deferredIdsOf`가 문자열만 읽어요. 격리 검사는 없어요. |
| 내 단어 덱·덱별 추가 학습 | `decks`, `words`, `additionalByDeck`에 저장됨 | 정상 왕복, 깨진 카드 날짜·학습 목록 격리, 다른 카드·덱 유지, 입력 불변 시험. |
| `words.*.memo.image` | 저장됨 | 알려진 그림 ID 왕복, 잘못된 타입·알 수 없는 ID·URL은 그림으로 쓰지 않음. 원값은 남아요. |
| `streakRescue` | 별도 저장 필드 없음 | `routineActivity.ts`가 아침·단어·집중 기록에서 계산해요. 왕복 뒤 다시 계산, 깨진 집중 기록 격리 뒤 구조한 날이 늘지 않는지 시험했어요. |
| 라디오 진행 | 별도 영구 저장 없음 | 두 player 모듈의 메모리 상태예요. 기존 player 시험과 함께 확인해요. 앱 종료 뒤 진행 복원은 지원하지 않아요. |
| `smallGoals`, `bonus.smallGoal` | 타입·구현·검증 없음 | 임의의 확장 필드는 왕복 보존되지만 유효성 검사는 통과시켜요. `smallGoal` 보상도 계산하지 않아요. 이 시험을 기능 지원·안전성 합격으로 해석하면 안 돼요. |

`build59DataSafety.fixture.ts`는 별도 덱·내 단어·메모·이연 카드·연속일 기록을 만드는 재현용 가짜 기록이에요. `build59DataSafety.test.ts`가 실제 `makeBackup → JSON → openBackup` 경로를 세 번 거치고 손상·계정·버전·재실행도 검사해요.

BL-11은 `walletCarryoverNextDay.test.ts`에 있어요. 기존 함수로 약속·휴식·이자를 지급한 날에 가짜 지출 종류를 깨뜨려 지갑 전체를 보관시켜요. 잔액 -6,000원·0원·5,000원 각각에서 잔액 이월, 04시·재시작·다다음 날, 이미 정산된 보상 중복 없음, 다음 날 스크린타임 보상 초기값을 확인해요. 04시 전에 보관하면 새로 도래한 이자만 한 번 지급되는지도 검사해요. 이월 뒤 새 아침 보상은 기존 규칙대로 한 번 지급되는지도 확인해요.

대표님 확인 필요: 요청 목록의 작은 목표는 지정 기준에 아직 없어요. 통합 담당이 작은 목표 코드가 들어간 기준을 정하면 실제 스키마와 중복 지급 표식까지 다시 검사해야 해요. 임의 스키마나 보상은 만들지 않았어요.

못 본 것: iPhone 13 Pro 실제 실행·자정/04시 장시간 대기·실제 파일 공유/클라우드 업로드·복원·실제 스크린타임 동기화는 검증하지 않았어요. 자동 시험의 날짜 이동과 직렬화 검증이에요.

검사 결과: `npm.cmd run typecheck` 종료 0, 새 시험 24개 통과, 관련 14개 suite·267개 시험 통과예요. 명령은 `npm.cmd test -- --runInBand --runTestsByPath`에 `build59DataSafety`, `walletCarryoverNextDay`, `safeLoad`, `safeLoadWallet`, `safeLoadLedger`, `setAsideRestore`, `commitments`, `breakReward`, `myWords`, `streakRescue`, `reviewBalance`, `lapseWords`, `longRadioPlayer`, `commuteRadioPlayer`의 `.test.ts` 파일을 넘겼어요. 전체 Jest는 실행하지 않았어요. 앱 코드 변경이 없어 export·EAS 빌드·배포는 실행하지 않았어요.
