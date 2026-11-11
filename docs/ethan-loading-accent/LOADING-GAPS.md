# 주요 화면 비동기 표시 누락표

2026-11-11, develop `764abe0`의 소스를 읽기만 했어요. 아래는 누락/추가확인 항목만이며 실제 요청·음성·백업은 실행하지 않았어요. 최신 leaf 오너 브랜치에서는 이미 달라졌을 수 있으므로 합치기 전에 오너가 비교해요. 수정 예약은 0개예요.

| 화면 / 근거 | 빠진 표시 또는 확인할 부분 | 전달 오너 / 권장 연결 |
| --- | --- | --- |
| `RecordsHomeScreen.tsx:21-23` DiaryShelf | 최초/재시도는 설명 Copy만 있고 spinner/busy가 없어요. 더보기는 문구/disabled만 있고 Action loading이 없어요. 당겨새로고침은 기존 Page refreshing이 있으니 중복 표시를 피해야 해요. | 기록 leaf 오너 미확정 → Paul 배정. 최초/재시도 LoadingNotice, 더보기 기존 Action loading 권장 |
| `UseGateScreen.tsx:33-36,68` | 통행권 적용/refreshNative 동안 busy가 있어도 버튼 disabled만 있어요. hold 경로도 작업 설명/spinner가 없어요. | Leo. 현재 관문 최신 구현과 대조 후 Action loading/LoadingNotice 연결, 정책 변경 없음 |
| `RoutineScreenTimeScreen.tsx:13-16,25-29,34-38` | 권한/앱선택/연결/중단은 busy에 따른 disabled만 있어요. 알림권한 요청은 별도 pending 표시가 없어요. OS 시트가 떠 있는 시간과 앱이 기다리는 시간을 구분해야 해요. | 스크린타임 leaf 오너 미확정 → Paul. 현재 실행 작업 이름+spinner, 기존 Action 재사용 |
| `GoalDetailScreen.tsx:88-93,117-121` | 재개/기존 끝내기/삭제 run은 await update 중 표시가 없어요. GoalWrapStep에 넘기는 busy 경로와 분리해서 확인해야 해요. | 목표 leaf 오너 미확정 → Paul. 기존 Action/Notice 소유자에 loading 계약 전달 |
| `SpeakingImportScreen.tsx:55` | Clipboard 붙여넣기 await 중 pending 표시가 없어요. 등록 Action loading은 이미 있어요. | 말하기 leaf 오너. 붙여넣기 버튼 Action loading 또는 지연 Notice, 클립보드 호출 검증은 미실행 |
| `SpeakingPackScreen.tsx:42` | 삭제 await 동안 해당 행의 busy 표시가 없어요. 저장 Action loading은 이미 있어요. | 말하기 leaf 오너. 삭제 중복 방지와 Action loading, 데이터/정책 수정 없음 |
| `SpeakingSessionScreen.tsx:62,70,99,127` | 캡처 시작/정지 await와 말하는 화면의 완료 버튼은 loading 표시가 없어요. 질문/AI응답 화면은 LoadingState가 있으나 캡처 단계까지 같은 표시라고 볼 수 없어요. | Sophie/음성 leaf agent. 작업별 pending 계약 확인 후 연결; 음성/API 호출하지 않았어요 |
| `LongRadioScreen.tsx:55,67,119-130`, `CommuteRadioScreen.tsx:54-57` | 화면 leaf에는 준비/전환 pending spinner가 없어요. hook/오디오엔진이 idle/playing 상태로 준비 시간을 어떻게 표현하는지는 별도 확인이 필요해요. | Sophie/radio agent. 실제 엔진 상태 확인 후 짧은 작업 설명, 탭 loader와 분리 |

읽은 범위는 GoalHome/GoalDetail/WeekCheck/Backup/RecordsHome/UseGate/RoutineScreenTime/SpeakingImport/SpeakingPack/SpeakingSession/LongRadio/CommuteRadio/SettingsHub예요. root/nav/provider 및 전체 앱 완전성 감사는 범위 밖이에요. 타이머/요청취소 누락 여부는 이 UI 표시표만으로 판정하지 않아요.

후속 소유권 확정으로 WeekCheck PromiseLaterCard의 실제 await 저장에는 LoadingNotice를 적용해 위 누락표에서 제외했어요. 주간 저장 Action은 기존 spinner에 작업 문구와 finally 정리를 연결했어요. GoalHome은 자체 await가 없어서 기존 초기 LoadingState만 유지했어요. 두 화면의 계산/데이터/보상 함수는 그대로이며 다른 표 항목은 여전히 해당 오너 범위예요.
