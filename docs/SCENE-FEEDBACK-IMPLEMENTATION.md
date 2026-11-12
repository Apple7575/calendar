# 공용 전체화면·벌점 결과 연결 · Felix · 2026-11-11

기준 `4b2af79d`, 브랜치 `feature/felix-scene-feedback-20261111`, worktree `cardinalfish/scene-feedback`예요. 기존 BL-102/13 tree와 calendar WIP는 보존해요. 정책·원장·상한·금액·분 계산 모듈은 수정하지 않아요.

## API와 결과의 경계

`docs/SCENE-FEEDBACK-API-v1.md`의 Vera용 show/dismiss/active/block 계약은 그대로예요. Context는 가벼운 별도 파일이고 Provider가 hook을 재export해요. RootNavigator와 웹 루트에 host를 한 번 설치해요. owner가 다른 계정 이벤트는 받지 않고, 앱 재시작·초기 로딩·복원/import 원장을 관찰해 팝업을 재생하지 않아요.

`RoutineProvider.update(fn, {penaltyReason})`는 기존 저장 큐에서 받은 최신 before/next를 비교하되, AsyncStorage.setItem이 성공하고 current/setData를 갱신한 다음에만 UI receipt를 전해요. updateNow는 낙관 상태에서 후보 key만 잡고, 실제 저장된 snapshot과 직전 저장 데이터에서 다시 읽은 확정 값만 전해요. UI callback 예외가 저장 실패로 바뀌지 않아요.

분수는 새 focusPenalties/emergencyUnlocks/약속 missed outcome 행에서, 돈은 동일 id의 새 음수 adjustment에서 읽어요. 화면 예상치나 지갑 총잔액 증감은 영수증 근거가 아니에요. 금액 없는 새 행은 0원, 분수 없는 차감은 0분으로 명시해요. 둘 다 0이면 팝업을 만들지 않아요. 이미 있던 id·실패·취소도 새 성공으로 안내하지 않아요. 예치금 lost는 추가 차감이 아니므로 대상에서 제외해요.

| 실제 저장 경로 | UI 연결 |
|---|---|
| FocusTimer 마치기 | 기존 finishWithoutPhoto + update 옵션 |
| BookStudy 마치기·과목 전환 | 기존 finishFocusRun + update 옵션 |
| PriorityPause 저장하고 멈추기·메모 없이 멈추기 | 기존 함수 + update 옵션 |
| PriorityMission 다른 과제 시작 | 기존 updateNow Promise 확정 뒤 신규 행 |
| EarnedReward 마치기 | 기존 choose 저장 + update 옵션, 현재 벌점 예상치를 버튼에 표시 |
| 긴급 해제 | begin 무과금 → native open → finish 저장 성공 후에만 receipt |
| 약속 자동 정산 | 현재 프로세스의 후속 정산에서 새 missed 행만; 초기 정산/복원은 무안내 |

기존 벌점 정책의 0분/양수원, 양수분/0원, 일상한·잔액 하한·04시 경계는 바꾸지 않아요. 기존 정책 함수가 반환한 현재 예상 값을 버튼에 붙이고, 저장 뒤에는 실제 확정 값으로 바꿔 안내해요. PriorityMission의 다른 과제 행·PriorityPause의 접근성 이름에도 현재 비용이 들어가요.

## 긴급 해제의 정직한 상태

- 준비 저장 실패: 기기 해제를 요청하지 않았다고 안내해요.
- native 실패: 기존 pending 취소 경로를 사용하고 기기 해제 완료를 확인하지 못했다고 안내해요.
- native 성공 + finish 저장 실패: 이미 기기에서 열린 사실과 앱 기록 확인 실패를 나눠 말해요. 기존 pending을 보존하고 새 id/새 native 호출로 자동 재시도하지 않아요.
- 복구 대기 중에는 새 요청을 막고 상태 확인만 제공해요. 기존 native-log 정산으로 동일 id가 기록되면 그 복구 사실을 인라인으로 안내해요. 옛 원장을 새 차감 팝업으로 재생하지 않아요.
- 기존의 ‘열리지 않았고 벌점도 없어요’ 단정과 ‘누르는 순간 벌점 기록’ 문구를 제거했어요. 대기 시간과 차감 규칙은 그대로예요.

## 모달·동물·접근성

한 번에 공용 화면은 한 장이에요. 새 이벤트 key는 실제 세션/확정 행에 고정해요. 강제 2초 대기나 랜덤 재요청은 없고 확인·닫기·뒤로가기에서 원장을 호출하지 않아요. 배경 전환은 현재/대기 UI 이벤트를 정리해요.

기존 20개 RN Modal 소비자의 import만 `ExperienceModal` 어댑터로 옮겼어요. 기존 props/callback/내부 UI는 유지해요. 열려 있는 모달은 화면을 점유하고, 공용 화면이 먼저 있으면 새 모달은 그 화면이 닫힌 뒤 보여요. iOS에서 실제 onShow가 난 모달은 onDismiss까지 점유를 유지해 닫힘 애니메이션 중 결과 화면을 겹쳐 열지 않아요. 기존 축하 host와 native-stack modal 경로도 점유를 등록해요. 새 모달은 같은 어댑터 또는 block API를 사용해야 해요. OS 권한/시스템 시트의 실제 동작은 실기기 검수에 남아요.

대표님이 허용한 Ian `5c017981`만 cherry-pick해 `993ec02d`로 반영했어요. `resolveFeedbackAnimal(kind, selected, {mode:'scene', reducedMotion})`의 실제 character/action/frame/render를 사용해요. 새13종만 출력하고 역할 후보인 선택 친구는 유지해요. 미준비 동작은 같은 친구 idle로 정직하게 표시해요. 기존 AnimalMascot/animalCast/fit 및 에셋 원본은 수정하지 않았어요. fit f1af 승인/통합은 별도예요.

전체화면이 활성화되면 뒤쪽 친구는 MascotVisible=false로 정지해요. 화면별 제목·결과 정보 순서와 휴식/복습 톤을 구분하고, 벌점은 시간·돈을 별도 줄로 표시해요. 큰 글자는 스크롤로 읽고 닫기/다음 버튼은 고정해요. 색 외에 제목·단위·부호로 결과를 구분해요. VoiceOver 안내와 reduce-motion poster를 구현했지만 실제 iPhone VoiceOver는 검수 전이에요.

## 검증과 남은 범위

새 모듈 부재, 저장 전/후 영수증 미발행, iOS onDismiss 전의 중첩 표시를 먼저 실패로 확인하고 수정했어요. 신규 시험은 실제 RoutineProvider + 가짜 AsyncStorage/native를 사용해 저장 지연/실패/중복/0/화면 닫기/계정/백그라운드를 확인해요. 긴급해제 실제 버튼의 비용과 빠른 두 번, 열린 뒤 저장 실패의 복구 필요 문구도 렌더해서 확인해요. 기존 rewardTwoStep 소스 검사의 마치기 label은 동적 비용이 붙는 새 요구에 맞췄어요. 동시 작업 환경의 5초 첫 렌더 제한 때문에 관련 최종 Jest는 testTimeout=30000으로 실행해요. 성능 개선/실기기 응답속도 통과로 해석하지 않아요.

실제 ExperienceOverlay를 390×844 light/dark/텍스트160%로 렌더한 12개 검사를 했어요. 단일 SVG·가로 글자 잘림 없음·닫기/다음 버튼 범위·즉시 닫기를 확인하고 대표 PNG를 직접 봤어요. 웹 큰 글자는 CSS 텍스트 확대 시뮬레이션이며 iOS Dynamic Type 검증은 아니에요.

처음에는 앱 개발 미리보기에서 검사했고, 추가 보완 뒤 전체 앱 Metro가 4GB/6GB 힙 한도로 두 번 종료됐어요. 기존 다른 프로세스는 종료하지 않았어요. 최종 검수는 `.expo/feedback-visual`에서 실제 공용 컴포넌트를 가져오고 RoutineProvider를 무원장 fixture로 격리해 진행했어요. UI의 실제 저장/차감 증거가 아니에요. Chrome 도구 프로필 충돌을 우회해 제 전용 headless CDP를 사용했고 HTTPS를 차단했어요. Chrome 프로필은 Metro 감시 밖 Temp에 만들어요. 다른 사람 브라우저를 종료하지 않아요.

증거: `.expo/scene-feedback-evidence/web-qa.json`, `*-390.png`, `coverage/`예요. 판정 JSON SHA256은 `00C171BF800847B2AFA36F4BD2B205B84496877D374D35ECAF991FEAC1CD913B`예요. 재현 스크립트는 `scripts/check-experience-feedback-web.cjs`, 개발 전용 진입은 `?feedbackPreview=1`이에요. 브라우저 fixture와 테스트만 있고 build/export/EAS/push/서버 배포는 하지 않았어요.

Vera 비벌점 leaf는 별도 `3a48b3ad`예요. 제 브랜치에 합치지 않았고, API는 같은 v1이에요. FocusTimer는 Felix onFinish/Vera onBreak의 같은 물리적 줄을 만지므로 Paul 통합 때 두 구간을 함께 보존해야 해요. 실제 세 트리거를 합친 앱·모든 모달의 기기 전환·VoiceOver·iPhone 13 Pro·June1차/Diana최종 및 독립 돈/코드 리뷰는 아직 미검증이에요. 리뷰 통과/실기기 검증/배포 완료라고 부르지 않아요.

## 최종 저장 경계 보완

실패한 복원은 이후 새 약속 마감 안내를 묵음으로 만들지 않아요. 실제 import를 적용하기 직전에만 초기 정산 안내를 억제해요. 형식이 깨진 과거 원장 때문에 결과를 재구성하지 못하면 receipt를 생략해요. 이미 저장된 동작을 실패로 바꾸거나 금액을 추측하지 않아요. 두 경우 모두 먼저 실패하는 회귀 검사로 확인했어요.

긴급해제는 같은 pending ID의 재실행을 중복으로 구분하고 native를 다시 부르지 않아요. native가 열린 뒤 finish가 저장되어도 해당 확정 행이 없으면 성공 대신 복구 필요를 안내해요. 기존 begin/finish/취소/정산 함수는 수정하지 않았어요.

최종 관련 전체 검사는 20묶음 354개 통과예요. 마지막 긴급해제 재호출/확정행 누락 보완 뒤 영향 범위 7묶음 92개를 다시 실행해 통과했어요. 최신 두 신규 순수 모듈만의 커버리지는 문장 96.21%, 분기 92.85%, 줄 98.30%예요. 전체 앱 커버리지가 아니에요. 자세한 커밋과 tsc 결과는 외부 Felix 보고서에 남겨요.
