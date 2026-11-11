# 실제 두 화면 후속 적용 · 2026-11-11

Paul이 GoalHomeScreen·WeekCheckScreen 실제 적용 소유권을 확정한 후 공용 helper 990caea0 위에 별도 커밋으로 제출해요. 두 파일의 다른 신규 예약은 contracts/orders 읽기 확인에서 발견하지 못했어요. 계약과 Ethan/Paul 보고서에 두 화면 예약을 먼저 추가했어요.

- GoalHome: learning 작은 라벨+책 아이콘 한 곳이에요. 자체 await가 없어 새 가짜 loader는 없고 기존 ready LoadingState는 그대로예요.
- WeekCheck: record 작은 라벨+노트 아이콘 한 곳이에요. 실제 PromiseLater update await에 LoadingNotice를 연결해 지연/실패/종료/focus 이탈을 처리해요. 주간 저장에는 기존 Action loading과 작업 문구를 쓰고 finally로 busy를 정리해요.
- CTA/성공/오류/위험색·수치·계산·update 콜백·저장/보상 함수는 그대로예요. provider/root/nav/전역ui/radio/gate는 수정하지 않았어요.

## 실제 웹 증거

`C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/review/ethan-loading-accent/screen-followup/`에 `index.html`(PNG10장 Base64 내장), 원본 PNG, `web-result.json`이 있어요. 390×844 light/dark에서 실제 screen/ui 컴포넌트·테마를 사용하고 실제 계정/디스크/클라우드 대신 메모리 예시 context만 주입했어요. 앱 root/provider 구현은 변경하지 않고 RoutineProvider를 마운트하지 않아요. 준비용 entry는 앱에서 import하지 않아요.

light/dark 각 역할칩·저장대기·실패·재시도·완료정리·주간저장 Action busy/문구·완료 후 이동·저장 중 닫기를 확인했어요. JS pageerror0, 외부요청0이에요. 저장지연은 실제 update Promise를 완료/실패시키는 검수 주입이며 실제 저장 성능 수치가 아니에요. GoalHome에 새 progressbar가 생기지 않은 것도 확인했어요.

PNG 중 light/dark 목표·light 주간 첫 화면·dark 저장대기 이미지를 직접 확인했고 칩/아이콘·문구·기존CTA·대기 안내가 표시됐어요. 웹 자동검사는 품질 최종 승인이 아니에요. 독립 읽기 리뷰에서 중간/치명 결함을 발견하지 못했어요. June1차→Diana최종, iPhone13Pro/VoiceOver/큰글자/실제 사용자 저장 세션은 별도 대기예요.

회귀 검사는 기존 WeekCheck 선택이 실제 같은 주에 저장되는 것·선택완료/미선택 UI·신규 실제 pending update의 지연표시/실패정리/재시도를 확인해요. native renderer 내부 애니메이션 타이머가 섞이므로 전체화면 테스트에서 전역 타이머 개수를 leaf 소유 타이머로 간주하지 않아요. LoadingNotice의 소유 타이머 정리는 별도 14검사에서 검증해요.

## 최종 검사 결과

- `tsc --noEmit`: 최종 종료0, 진단없음이에요.
- loadingNotice/accentRoles/weekCheckPromiseLater: 3 suites / 23 tests PASS예요.
- weeklyReview/weeklyCheck2: 2 suites PASS, weeklyNumbers는 기본5초 화면 import timeout 후 30초 제한으로 7/7 PASS를 확인했어요. 이어 숫자 카드 테스트가 화면의 테마/focus 통합을 불필요하게 불러오지 않도록 대역을 분리하고 기본 제한으로도 7/7 PASS를 확인했어요. 고유 관련 검사는 총6 suites / 51 tests가 최종 통과했어요. 전체 앱 테스트는 실행하지 않았어요.
- 최초 화면 테스트의 ThemeContext native storage 대역 누락과 전역 타이머 개수 가정은 테스트 격리/cleanup을 수정한 후 재검사했어요. 계산/보상 코드를 고쳐 통과시킨 것이 아니에요.
- 독립 읽기리뷰: 두 화면 후속 diff에서 중간/치명 결함을 발견하지 못했어요. 실제 focus 이탈은 위 웹 검사에서 별도 확인했어요.
- `node --check` 검수 스크립트 통과, PNG source SHA256 일치 확인 후 오프라인 HTML 패키징했어요. 빌드/merge/push/유료/키/원본캐릭터 수정은 없어요.
