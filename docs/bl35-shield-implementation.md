# BL-35 구현 인계

기준 `2227a29e` · `feature/ian-shield-bl35-20261112`예요. 소스 구현과 Windows 정적 검사이며 iOS 컴파일·실기·서명·배포 완료가 아니에요.

## 실제 추가한 경로

- `native/shield/ShieldConfiguration.swift`: Diana R1 색·‘잠깐 쉬어 가요’·원본 앱 로고와 로고 누락시 hand.raised.fill을 사용해요. 26.5+는 ‘루틴 친구들 열기’/‘종료’, 하위OS에서 명시적 알림 허용은 ‘열기 안내 받기’/‘종료’, 거부·미정·alert disabled·25ms 설정조회 timeout은 **‘확인하고 종료’ 단일 버튼**이에요. 네 configuration overload에 같은 정책을 적용해요. 25ms만 제한적으로 기다리고 nil을 허용으로 가정하지 않아요.
- `ShieldAction.swift`: 세 token overload가 같은 응답을 사용해요. 26.5+는 `.openParentalControlsApp`, 구버전은 현재 `.authorized` + alert enabled일 때만 로컬 알림을 요청해요. 알림 payload는 빈 값이며 UseGate·잠금 해제·보상을 호출하지 않아요. 거부/무응답/실패 시에도 `.close`와 홈에서 직접 열기 안내예요. NSLock으로 completion을 정확1회 소비하고1초 timeout을 둬요.
- `ShieldContext.swift`: 기존 App Group `goalWidget` v1/목표 존재만 읽을 수 있는 helper와 고정 상태별 문구가 있어요. Diana 고정 문구를 적용한 화면은 이 helper로 개인 목표를 표시하지 않아요. 새 공유키·intent·원장·writer가 없어요.
- `plugins/with-routine-shield.js`: 기존 apple-targets의 지원 type을 위장하지 않고 이름+bundle suffix로 두 target을 생성/재사용해요. 소스·framework별 target membership·Info/principal·entitlement·본체 dependency/embed·버전·최소OS17.4를 연결해요. 생성물은 `ios/BL35Shield/<target>/`이며 prebuild 때 앱 원본 `assets/icon.png`를 그대로 복사해요. 반복 실행 중복·타 target 이름/ID 충돌을 검사해요.
- app.json의 local plugin 및 EAS appExtensions 두 선언, eas.json의 **별도 shield-bl35 profile**을 추가했어요. 기존 production/preview는 그대로예요. 계정/실제 ID 등록·프로파일은 확인하지 않았어요.

## SDK와 이미지 경계

Root가 준비를 승인한 정확한 이미지 `macos-tahoe-26.5-xcode-26.6`에 pin했어요. [Expo 공식 infrastructure](https://docs.expo.dev/build-reference/infrastructure/)의 Xcode26.6(17F113) 이미지이며 alias sdk-57은 빌드 이미지 분류이지 이 앱의 Expo SDK54를 바꾸는 설정이 아니에요. `package.json`·lockfile·Expo SDK54를 변경하지 않았어요.

[Apple Xcode26.6 release notes](https://developer.apple.com/documentation/xcode-release-notes/xcode-26_6-release-notes)는 Swift6.3/iOS26.5 SDK를 포함한다고 명시해요. [openParentalControlsApp](https://developer.apple.com/documentation/managedsettings/shieldactionresponse/openparentalcontrolsapp.md)은 iOS26.5+예요. 최소OS17.4와 실행 availability는 별개이며 enum을 컴파일하려면 SDK26.5 이상이 필요해요.

plugin은 Mac에서 xcrun SDK version과 `ShieldSDKProbe.swift`의 실제 swiftc typecheck를 먼저 실행해요. Xcode target에도 잘못된 SDK를 명확히 실패시키는 phase가 있어요. 원래 Xcode26.0 profile로 이 기능을 컴파일할 수 있다고 주장하지 않아요. Windows에는 xcrun/Apple SDK/Swift가 없어 이 probe의 실제 성공과 전체 iOS 빌드는 미검증이에요. 새 profile 준비는 빌드 실행 승인이 아니에요.

## 사용자 흐름과 불변조건

26.5+ 주 버튼은 담당 본체를 여는 시스템 응답뿐이에요. URL/관문 자동 이동은 제공하지 않아요. 구버전 알림은 기본 알림 탭으로 본체를 활성화하고 기존 notificationRoute의 빈 payload는 화면 이동/행동을 하지 않아요. 앱이 이미 열려 있으면 기존 화면을 복원할 수 있어요. 자동 관문 통과·startPass·ManagedSettingsStore 해제·잔액/돈/FSRS/기록 수정은 없어요.

확장에서 알림 권한을 요청하지 않아요. 권한은 기존 본체의 알림 설정 경로에서 사용자가 허용해야 해요. provisional/denied/notDetermined, alert disabled, add 오류/늦은 응답은 본체가 열렸다는 성공 표시를 만들지 않아요. Configuration은 명시적 true만 notification 상태로 표시하고 unknown/nil도 unavailable로 닫혀요. Action에서 알림 추가 실패/무응답은 제한 앱을 닫고 수동 안내로 끝내요. 실패 상태를 다음 configuration에 전달하는 새 공유 저장은 없으므로 ‘요청 실패를 영속 기억해 다음 shield에 보여 줌’은 구현/주장하지 않아요. 실제 알림 표시·집중 모드·잠금 상태의 전달은 기기 확인이 필요해요. [Apple 알림 권한](https://developer.apple.com/documentation/usernotifications/asking-permission-to-use-notifications.md).

## 로컬 검사와 디자인

`node scripts/check-shield-bl35.cjs`는 작은 단일 프로세스 검사예요. synthetic Xcode 프로젝트에서 widget/screentime 보존, 반복/직렬화/설치된 @bacons parser roundtrip, build phases·target별 framework·dependency/embed, 최소OS/서명 설정, EAS 충돌·반복, SDK 구버전 거부, 생성 plist/PNG/권한 최소화, Swift 금지 writer/권한 요청/API 경로를 검사해요. iOS 실행·Swift runtime 검사가 아니에요.

`node scripts/preview-shield-bl35.cjs <Diana-folder> <output-folder>`는 Diana의 정확 HTML SHA `34b544a36a5b8954fefe6aca525dcb31b4699cd1018dfd644a19b43fe9b4033d` 및 원본 로고 해시를 확인하고 PNG6장 등12파일을 그대로 복사해요. 별도 UI/새 브라우저 캡처를 만들지 않아요. canonical은 `team-reports/design/bl35-shield-20261112`, 회사 복사본은 `company/design/bl35-20261112/`예요. 같은 폴더의 이전4개 unnumbered PNG는 실패한 초안이며 `IAN-NATIVE-STATUS.md`에 폐기 대신 superseded를 표시했어요. 최초 초안은 HTML script 줄바꿈 오류로 안내가 비어 있었고 직접 이미지 검토에서 발견했어요. 코드/최종 디자인 근거로 사용하지 않아요. 실제 UI 배치/잘림은 Apple이 정하므로 이6장도 iOS 실기 증거는 아니에요.

## 남은 승인/실기 작업

[Apple 배포 권한 공식 기준](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement.md)에 따라 Account Holder가 **두 Shield 확장 각각** Family Controls distribution을 요청하고 Assigned·해당 배포 방법 지원을 확인해야 해요. 두 Explicit App ID 등록, 기존 App Group 연결, target별 profile·Family Controls/App Group·embed 서명 일치도 남아요. 이 작업에서 계정·credentials를 조회하거나 등록하지 않았어요.

Root 독립 구조 리뷰와 Diana/대표님 로고·문구 확인, Mac의 정확 SDK probe/본체+확장 컴파일·embed 확인, iPhone13Pro에서 앱/카테고리/웹 shield·두 버튼·26.5 직접열기·이전OS 알림 허용/거부/timeout·권한 철회·큰 글자/다크·잠금/보상 불변을 확인해야 해요. 현재 원본 앱 로고는 기존 수달 로고 그대로이며 선택 친구 교체/새 PNG 생성은 하지 않았어요. 배포 실행·merge/push는 없어요.
