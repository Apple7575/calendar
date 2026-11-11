# 729 후속 P2 수정 · 복원/Modal 수명

대상은 feature/felix-scene-integration-20261111의729abbb7 이후예요. 기존 writer scene-feedback/다른 agent branch는 수정하지 않아요. 독립 리뷰의 late restore 실패와 Modal 양방향 재현을 안전 기대값으로 옮겼어요.

## 복원 안내 경계

실제 RoutineProvider + 가짜 AsyncStorage/cloud/native에서 restoreBackup/restoreSetAside의 보존 snapshot 쓰기 성공 뒤 본문 저장 실패를 재현했어요. 이전에는 다음 missed 원장은 정상 저장되어도 receipt가0이었어요.

복원 안내 억제는 본문 setItem 성공 후, 같은 계정/정산 세대에서 실제 다른 데이터가 적용될 때만 state 갱신 전에 확정해요. 실패와 no-op은 armed를 바꾸지 않아요. hydration/import 세대가 바뀌기 전에 예약된 정산 안내는 새 세대에서 발행하지 않아요. 실제 도메인 정산·분/돈·원장 계산은 바꾸지 않았어요.

같은 계정으로 A→B→A 복귀해도 이전 복원 완료가 새 scope를 묵음으로 바꾸지 않아요. 늦은 가짜 cloud 응답은 현재 계정의 snapshot을 옛 계정 before-restore key에 쓰기 전에 거절해요. 실제 백업·계정·키에 접근하지 않았어요. private FeedbackBoundary는 Provider 내부 인자이며 공개 update API/저장 스키마에 추가하지 않아요.

## Native Modal 닫힘 경계

ExperienceNativeModalHost가 native Modal 인스턴스를 소유해요. 조건부 호출자가 unmount되어도 이미 표시를 요청한 인스턴스는 visible=false로 닫힘을 요청하고 실제 onDismiss까지 보존해요. 새로운 feedback이나 반대 종류의 legacy presentation을 그 전에 허용하지 않아요. 호출자의 ref/props/onShow/onDismiss와 현재 사용하는 theme/navigation/route/PageScroll/mascot 문맥을 전달해요. 새 종류의 로컬 Context를 Modal 안에서 사용한다면 해당 bridge도 명시 확인해야 해요.

공용 Overlay도 같은 host를 사용해요. dismiss는 닫힘 요청이고 active/current는 실제 onDismiss까지 유지해요. 대기 receipt flush·legacy presentation·next callback은 그 통지 뒤로 넘겨요. 중복/옛 epoch callback은 무시해요. 계정 UI scope는 새로 만들지만 닫히는 native lease는 root에 남겨요. 이전 계정과 background에서 예약한 next callback은 버려요.

native에 visible=true가 한 번도 commit되지 않은 요청이 취소되면 별도 onUnpresentedClose로 정리해요. 이것은 native dismiss라고 부르지 않고 next callback도 실행하지 않아요. 이미 commit되어 onShow를 기다리는 단계는 그 예외를 쓰지 않고 onDismiss를 기다려요. 정리 callback이 오지 않으면 시간만으로 풀지 않아요.

iOS와 설치된 react-native-web의 실제 onDismiss를 사용해요. Android는 이 iPhone 앱의 지원 검증 범위 밖이며 기존 legacy Modal은 그대로 전달하고 새 feedback show는 false예요. 강제 대기/닫힘 추정 timer는 없어요. 기존0ms flush는 호출자의 UI 갱신 뒤 queue 확인용일 뿐 종료의 증거가 아니에요.

## 회귀와 남은 검수

조건부 legacy→feedback, raw Overlay→legacy/next, 대기 receipt, onShow 전 closing, 계정/foreground 정리, 미표시 취소, 로컬 문맥 전달을 검사해요. 10초를 진행해도 onDismiss를 전달하지 않으면 native 점유를 풀지 않는 assertion이 있어요. 이 검사는 가짜 native callback 경계이며 iPhone 물리적 fade/OS 동작을 증명하지 않아요.

중단 전 좁은6묶음33개와 tsc0을 읽었고, 마지막 미표시 취소 보완 뒤 영향2묶음17개를 --runInBand로 한 번 실행해 통과했어요. 최종 tsc/커밋 해시는 외부 Felix 보고서에 기록해요. 전체354/406 반복, 새 Metro/빌드/merge/push는 하지 않아요. 기존 preview/학습/타팀 프로세스는 유지해요.

이번 후속에서 PriorityMissionCard는 변경하지 않아요. home compact prop의 원래 onStart/confirm/updateNow/벌점 옵션/원래 props는 모두 보존해야 해요. 729의 onFinish/onBreak 양쪽 연결도 그대로예요. 공용 API의 dismiss/active 수명 변경은 contracts/scene-feedback-v1.md 추가 항목을 사용해요. 실제 iPhone13Pro/VoiceOver/Native-stack 전환/OS sheet와 독립 재검수는 별도예요.

## 실제 account-key 루트 배치 후속

실제 native/web 루트의 RoutineProvider는 계정 key로 remount돼요. 따라서 native host를 그 바깥에 놓고, 내부 ExperienceFeedbackProvider는 이미 존재하는 host를 재사용해요. 계정/예시 모드 전환에도 host 자체가 남아 이전 native onDismiss를 받을 수 있어야 해요. root 밖으로 옮긴 Modal 내용에는 RoutineContext와 NavigationContainerRefContext도 명시 bridge해요.

이 실제 keyed-container와 같은 회귀를 먼저 실패로 확인했고, 배치를 보완한 뒤 Modal 수명 파일7개를 --runInBand 한 번 실행해 모두 통과했어요. 현재 실제 루트 JSX의 host 위치도 읽었어요. 최종 tsc를 순차 확인하며 새 Metro/전체 suite는 실행하지 않아요. cb3194a만이 아니라 이 루트 배치 후속까지 포함한 최종 tip을 재검수해야 해요.
