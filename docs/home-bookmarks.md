# 홈 책갈피 카드

기준 `764abe0a`. Today 전체를 다시 만들지 않고 `PriorityHomeScreen`의 기존 HomeNowCard 자리만 교체해요. 메트릭·지갑·일정·기록 진입과 하단 주 내비게이션은 유지해요.

추천은 `homeNowCard` selector와 `PriorityMissionCard` controller를 그대로 사용해요. 시작, 중단 확인, updateNow, 보상 처리는 복제하거나 바꾸지 않아요. `HomeBookmarkPresentation`은 표시 크기와 숨은 카드의 시계/재생 활성 여부만 전달해요. 기본 context는 기존 표시와 같아요.

책갈피는 추천 고정 + 선택 기능 최대 4개예요. 별도 장면을 mount하지 않고 작은 소개/진입 콘텐츠만 바꿔요. 실제 학습/루틴은 기존 화면에서 계속해요. 추천 컨트롤러는 카드 전환 시 보존하고 숨긴 캐릭터와 시계를 멈춰요. 캐릭터는 승인된 AnimalMascot의 fit/실제 idle을 재사용해요.

기기 내 UI 목록만 `routine.home.bookmarks.v1`에 저장해요. RoutineData/백업/보상/추천 규칙에는 넣지 않아요. 설정은 명시 저장하며 취소는 쓰지 않아요. 빈 목록은 추천만 남기는 유효한 선택이에요. 잘못된 JSON/비배열은 기본값, 중복·알 수 없는 값은 제거하고 최대 4개로 제한해요. 저장 실패는 창에서 안내하고 재시도하며 성공 상태로 닫지 않아요.

참고 이미지는 카드/우측 책갈피/하단 톱니 구조만 참고했고 외부 캐릭터나 브랜드 색은 사용하지 않아요. 우리 브랜드 CTA/테마와 실제 에셋을 사용해요. 오른쪽 열을 실제 flex 공간으로 예약해 버튼/본문을 덮지 않아요. 큰 글자는 높이를 늘리고 기존 Page 스크롤을 사용해요.

검증과 미리보기는 후속 결과에 기록해요. Windows 웹 확인은 iPhone 실기기 검증을 대신하지 않아요. 배포/빌드하지 않아요.

Felix 보존 계약(`team-reports/contracts/felix-home-priority-preservation-v1.md`) 및 통합 후보 `7b5123c1`의 `764abe0a` 이후 controller/view 전체 diff를 확인했어요. 그 후보에는 PriorityMissionCard의 updateNow `penaltyReason` 및 view의 `penaltyFor` 추가가 있어요. 이 브랜치는 그 시작/확인/저장 콜백과 props 줄을 수정하지 않아요. 통합 시 파일을 통째로 대체하지 말고 3-way merge로 그 변경을 유지해야 해요. compact에서는 기존 nudge의 보조 action만 숨겨 주 CTA와 중복되지 않게 해요.

SDK54 문서 확인: `https://docs.expo.dev/versions/v54.0.0/sdk/async-storage/`가 latest로 redirect되어 공식 SDK54 source `https://raw.githubusercontent.com/expo/expo/sdk-54/docs/pages/versions/v54.0.0/sdk/async-storage.mdx`도 확인했어요. 기존 AsyncStorage 2.2.0만 재사용하고 설치/SDK 변경은 없어요.

통합 후보는 최신 develop `64ba6920`에서 기존 홈 `650a82a9`를 실제 3-way 병합했어요. PriorityMissionView의 한 충돌은 최신 penaltyFor props/문구와 홈 compact 표현을 함께 유지해 해결했어요. Picker는 ExperienceModal alias로 공용 네이티브 lease/dismiss 계약을 사용해요. 첫 읽기 실패 때는 오류와 재시도를 보여 주고 성공 전 설정 저장을 막아 기존 미확인 책갈피를 보존해요.

통합 검사: 카드 관련6개 PASS, typecheck PASS, diff --check PASS. 기존8359 한 서버를 순차 재기동해 실제 RN 웹카드/ExperienceNativeModalHost+공개가짜RoutineContext로 390 light/dark, 설정실패·취소·재시도·reload복원 확인. 주 CTA1개, pageerror0/가로overflow없음. 증거는 원본홈tree `.expo/home-bookmarks/evidence-final/`에 있어요. iPhone/네이티브Modal dismiss·VoiceOver 미검증이며 June→Diana 최종검수 후 통합해야 해요.
