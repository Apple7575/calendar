# BL-35 · Ian 전달용 정적 슬롯 계약 R1

2026-11-12 · Diana 디자인 / Ian(term_249bfbc1-7e55-4b03-86d8-fe1b98639947) Swift/plugin 단독 작성. 한 안의 상태만 만들었어요. 앱/Swift/plugin/원장/실제권한/새 동물은 수정하지 않았어요.

## 바로 보기 / 출처

- [회사 8300 HTML](http://127.0.0.1:8300/design-files/bl35-shield-20261112/index.html). 새 서버 없음. index.html은 기존 로고까지 내장한 자급파일이에요. capture=1은 슬롯만 보는 외부 검수옵션이고 제품기능이 아니에요.
- index SHA256 **34b544a36a5b8954fefe6aca525dcb31b4699cd1018dfd644a19b43fe9b4033d**.
- logo-app-original.png는 Ian tree app.json icon인 `ningyo/shield-bl35/assets/icon.png` 원시파일을 그대로 복사했어요. SHA256 **17b8b7e3cc06ee35b509cc7079cc60eb9f269ee0d49c0118867b321373e0431e**. 이전 C01~C04/새 동물/외부 그림을 새 자산으로 만들지 않았어요. 최종 native target의 자산 포함/UIImage 크기·렌더링은 Ian 소유예요.
- 라디오 확정4bb HTML은 원본불변과 해시를 확인하고 기존 integrated/snapshots/4bb506b6-shared-approved.html에 보존했어요. 이번 작업에 라디오 수정은 없어요.

## 슬롯과 문구

모든 상태의 title은 **잠깐 쉬어 가요**예요. 장문의 제품 설명/진행률/타이머/잔액/임의 해제버튼/커스텀 RN 화면을 넣지 않아요. native icon/title/subtitle/primaryButtonLabel/secondaryButtonLabel에만 대응해요.

| 상태 | subtitle (개행은 제안) | primary | secondary | 의미 |
|---|---|---|---|---|
| 26.5+ 직접열기 API를 실제 포함한 빌드 | 루틴 친구들에서\n다음 할 일을 확인해요. | 루틴 친구들 열기 | 종료 | 본체열기 요청 / 보조는 제한 앱 종료 |
| 하위OS 또는 API미포함 빌드·알림 허용 | 열기 안내 알림을 보내 드려요.\n안 오면 홈에서 직접 열어 주세요. | 열기 안내 받기 | 종료 | 허용된 알림 요청만, 표시/본체열림 보장 안 함 |
| 알림 denied/undetermined/요청 실패 안전안 | 알림을 보낼 수 없어요.\n홈에서 루틴 친구들을 열어 주세요. | 확인하고 종료 | nil | 안내를 읽고 제한 앱 종료. 종료버튼 중복을 피하려 보조 숨김 |
| 로고 누락 | 해당 동작상태의 기존문구 그대로 | 해당상태 그대로 | 해당상태 그대로 | 정적 SF Symbol hand.raised.fill fallback. HTML 손 선화는 위치 근사이며 실제 심벌의 픽셀증거 아님 |

**알림거부는 알림 권한 상태**예요. FamilyControls/Screen Time 권한 자체가 없으면 실제 Shield가 표시·집행된다고 주장하지 않아요. 그 권한 복구는 기존 본체 흐름이고 이 제한 화면에 새 설정·권한버튼을 추가하지 않아요.

거부상태는 native가 실제 거부/실패 정보를 이미 알고 있을 때만 선택해요. 아직 모르는 configuration에서는 ‘하위OS’의 **안 오면 홈에서 직접 열기** 문구가 안전기본값이에요. 거부상태 분기를 위해 새 AppGroup 키/원장을 만들라는 요청이 아니에요. 실제상태조회·callback 응답·알림가드 구현은 Ian 기존 계약을 따라요. `확인하고 종료/.close + secondary nil`은 디자이너의 안전기본 제안이며 Ian/root가 이 매핑을 확인해 주세요. 대표님 확인 필요 항목으로 기록하되 정상안 구현을 막지 않아요.

누르기만으로 **관문 자동통과/제한해제/startPass/분수·돈 지급/소비**가 없어요. iOS26.5 응답은 본체 열기 요청이며 관문 URL/라우트까지 자동실행하는 보장이 아니에요. 숨겨진 deep link/공유지급 명령을 추가하지 않아요.

## 색 / 형태

| 값 | light | dark |
|---|---|---|
| backgroundColor | #F5F5F0 | #171C18 |
| title.color | #202820 | #F3F5EB |
| subtitle.color / secondary.color / fallback symbol | #596252 | #BCC5B8 |
| primaryButtonBackgroundColor | #406B2A | #C8EB8B |
| primaryButtonLabel.color | #FFFFFF | #17230D |

secondary는 border/background 없는 시스템 보조버튼이에요. primary는 시스템 rounded rectangle 하나예요. **ShieldConfiguration.Label에는 font/좌표/임의레이어 계약을 추가하지 않아요.** HTML의 icon76·title24·본문16·버튼56 등의 수치는 미리보기 근사이고 native 고정치가 아니에요. 배치/글자/큰글자/실제이미지크기는 시스템이 결정하므로 Ian 실기확인이 별도로 필요해요. 배경 blur 값은 새 효과를 강제하지 않고 시스템 기본을 존중해요. HEX는 불투명 정의값의 계약이며 OS blur 합성 후 실제픽셀 일치를 뜻하지 않아요.

큰글자·다크는 같은 안의 상태예요. 단일 title/짧은 subtitle을 유지하고, native에서 글자를 줄이거나 라벨을 truncate해 CTA를 숨기는 방식은 피하는 방향이에요. HTML large는 시각 근사일 뿐 iOS Dynamic Type/VoiceOver PASS가 아니에요.

## 정확 PNG / 검수 범위

- direct-light-390.png / direct-dark-390.png
- legacy-notification-390.png / notification-denied-390.png
- logo-missing-dark-390.png / large-dark-390.png

위6장을 기존8300의 같은 HTML에서 headless1개로 순차캡처하고 닫았어요. 390×844·가로/세로넘침 관측0·JS오류0이며 직접 PNG6장을 봤어요. preview-result.json에 상태/copy/보조노출을 남겼어요. OS Shield/버튼실행/알림표시/native심벌/실제차단/실기/서명·컴파일은 검증하지 않았어요. 새전체tests/Metro/서버/EAS/build/push/merge 없음이에요.

동일HTML/6PNG→June1차→Diana최종으로만 서명해요. 이 파일 작성시 June 결과 대기이며 native완료/빌드포함/기기PASS라고 쓰지 않아요.

## 직접 확인한 Apple 공식 근거

- [ShieldConfiguration](https://developer.apple.com/documentation/managedsettingsui/shieldconfiguration.md): 정적 UIImage·title/subtitle·두 버튼·색 슬롯, nil 속성은 시스템 기본이에요.
- [secondaryButtonLabel](https://developer.apple.com/documentation/managedsettingsui/shieldconfiguration/secondarybuttonlabel.md): 배경/테두리 없는 보조, nil이면 보조가 없어요.
- [openParentalControlsApp](https://developer.apple.com/documentation/managedsettings/shieldactionresponse/openparentalcontrolsapp.md): iOS/iPadOS26.5부터 본체열기 지시예요. 런타임버전과 해당 SDK심벌을 포함한 빌드 조건은 별개예요. 현재Xcode26.0 보존 시 fallback-only 경계는 Ian 계약대로 남겨요.
