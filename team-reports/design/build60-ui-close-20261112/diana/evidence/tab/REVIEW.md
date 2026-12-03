# 탭 후속 · June PASS_WEB_CHANGED_SCOPE → Diana

2026-11-11 · ff5e083de6aa7359986555472ae7e9df23e39d36 · feature/paul-tab-response-20261111예요. 앞서13130d8a의 후속만 판정해요.

13130→ff5e diff로 동일한 EntryWelcomeBanner/MeasuredTabScreen/TabTransitionFeedback/tabPerformance와 관련 검사·후속 스크립트의 변경을 확인했어요. 기존 StudyHome 등 leaf 화면 파일은 이 후속 diff에 없어요. 환영은 pending 탭 전환 때 숨기고, 로딩 문구는 ‘학습 불러오는 중’, blur는 소유 요청과 프레임을 취소하는 변경이에요.

8345 390폭 격리 실제 앱에서 기존8탭전환·환영1회·일반 지연해제를 다시 확인했어요(../tab-response-ff5e083/result.json). 별도4000ms rAF 지연 fixture에서 로딩 중임을 먼저 확인한 후 ‘프로필·설정’으로 이동했어요. 환영/로딩 동시표시0, 설정 이동 시 로딩 해제·이후1100ms 재출현0, JS0이에요. loading-explicit-390.png와 stack-blur-no-loading-390.png를 직접 확인했어요. 제목/프로필/하단 탭과 새 로딩 문구가 겹치지 않아요.

수정된 P2의 환영/로딩 상호 겹침·stack blur 잔류는 이 웹 fixture에서 해결됐어요. 첫진입 환영이 상단 실천/잔액 요약 일부를 약1초 덮는 기존 경미 의견은 배치가 동일해서 유지해요. 이 의견을 후속이 해결했다고 보고하지 않아요. 실제 iPhone 체감속도·JS완전블록·OS background·VoiceOver는 미검증이에요.

base4b2이며 newfit764abe0 미포함 후보예요. 캡처 기존동물/크기를13종 fit 승인으로 세지 않아요. wallet/gate/Commute/LongRadio/Felixbee15 통합은 별도예요. native_iphone_verified:false, 앱전체PASS 아님이에요. 앱 수정/커밋/merge/push/build 없어요.
