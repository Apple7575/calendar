# 알람 "앱 열기" 버튼 (S2-19, AlarmKit 2단계) — 조사 메모

2026-11-07 · Ian(iOS 네이티브) · 조사만 함(코드·빌드 없음). 기준: develop `65e2712`.
표시: **확인** = 문서·코드에서 직접 봄 / **추정** = 근거는 있으나 직접 확인 못 함 / **확인 못 함** = 빌드나 실기기에서만 알 수 있음

## 0. 한 줄 요약

"앱 열기" 버튼 자체는 AlarmKit이 지원한다(**확인**). 어려운 점은 버튼에 붙일 AppIntent를 **어디에 두느냐**다.
- 알람을 거는 코드는 `modules/routine-alarm`(pod, 정적 라이브러리) 안에 있다. 그래서 Intent 타입도 pod 안에서 이름으로 불러야 한다.
- `_shared`처럼 앱 타깃에만 두면 시스템은 찾겠지만, pod 코드가 그 타입을 볼 수 없다(모듈이 다르다). 그래서 **`_shared`만으로는 안 된다.**
- 추천은 **Intent를 pod 안에 두고 `AppIntentsPackage`로 앱에 이어 주는 길**(B안)이다. Apple이 WWDC25에서 정적 라이브러리도 된다고 했다. 다만 CocoaPods 타깃에서도 되는지는 빌드 전에는 알 수 없다. 실패해도 알람과 끄기는 그대로라서 팀장에게 해가 없다.

## 1. 확인한 사실

| 항목 | 내용 | 근거 |
|---|---|---|
| 두 번째 버튼 종류 | `SecondaryButtonBehavior`는 `.countdown`(다시 울림)과 `.custom` 두 가지. "The secondary button displays if you use custom." | [SecondaryButtonBehavior](https://developer.apple.com/documentation/alarmkit/alarmpresentation/alert-swift.struct/secondarybuttonbehavior-swift.enum) |
| 앱 열기 = `.custom` | Apple 샘플: "If the secondaryButtonBehavior is set to custom, the alarm alert displays an Open action to launch the app." 샘플은 `.openApp → .custom`, 버튼 `.openAppButton`. | [Scheduling an alarm with AlarmKit](https://developer.apple.com/documentation/alarmkit/scheduling-an-alarm-with-alarmkit) |
| 동작은 Intent로 | `AlarmConfiguration.alarm(..., stopIntent: (any LiveActivityIntent)?, secondaryIntent: (any LiveActivityIntent)?, ...)`. 샘플도 `secondaryIntent: secondaryIntent(alarmID:userInput:)`를 넘긴다. | S2-09 때 확인한 시그니처, 위 샘플 |
| LiveActivityIntent의 기본 | "the system launches your app process **without opening the app**, performs the intent". 그래서 앱을 앞으로 띄우려면 따로 지정해야 한다. | [LiveActivityIntent](https://developer.apple.com/documentation/appintents/liveactivityintent) |
| 앞으로 띄우는 법 | iOS 26: `static let supportedModes: IntentModes`에 `.foreground(.immediate)`("launch the app before running the intent"). 옛 방식 `openAppWhenRun`은 26.0에서 deprecated. AlarmKit 자체가 iOS 26 전용이라 **supportedModes를 써도 버전 문제가 없다**(S2-08 버튼과 다른 점). | [supportedModes](https://developer.apple.com/documentation/appintents/appintent/supportedmodes), [WWDC25 275](https://developer.apple.com/videos/play/wwdc2025/275/) |
| 앱 번들 밖의 Intent | 기본은 "your app intents are part of your application bundle". 다른 곳에 두려면 그 쪽에 `AppIntentsPackage`를 만들고, 앱에도 그것을 `includedPackages`로 포함하는 패키지를 만든다. | [AppIntentsPackage](https://developer.apple.com/documentation/appintents/appintentspackage) (iOS 17) |
| 정적 라이브러리도 됨 | WWDC25: "Previously, we've enabled packaging your AppIntents code with frameworks and dynamic libraries. Now you can put them in Swift Packages and static libraries." 버전 조건은 영상에 없다. | [WWDC25 275](https://developer.apple.com/videos/play/wwdc2025/275/) |
| 우리 pod 모양 | `RoutineAlarm.podspec`: `static_framework = true`, Swift 5.0. 앱 타깃에 정적으로 링크된다. | `modules/routine-alarm/ios/RoutineAlarm.podspec` |
| `_shared` | apple-targets 3.0.7은 `targets/<target>/_shared/*`를 앱 타깃과 그 확장 둘 다에 넣는다. 확장 없이 앱 타깃에만 파일을 넣는 기능은 없다. | README "_shared", `build/with-xcode-changes.js` (S2-08에서 확인) |
| apple-targets `app-intent` 타입 | App Intent Extension(`com.apple.appintents-extension`)을 만들 수 있다. 하지만 새 확장이라 **새 번들 ID와 프로비저닝**이 필요하고, 앱을 여는 Intent는 앱 안에 있어야 한다(S2-08의 포럼 763851과 같은 이유). | `build/target.js`, README 표 |

## 2. 왜 `_shared`(앱 타깃)만으로는 안 되나

```
modules/routine-alarm (pod, 모듈 RoutineAlarm)
  └ BreakAlarm.schedule()  ── AlarmConfiguration(secondaryIntent: ???) ← 여기서 타입 이름이 필요
targets/widget/_shared/OpenFromAlarmIntent.swift (앱 타깃 + widget 확장)
  └ struct OpenFromAlarmIntent: LiveActivityIntent ← 앱 메타데이터에 등록됨
```

- 앱 타깃은 pod를 import할 수 있다. 반대로 pod는 앱 타깃을 import할 수 없다. 그래서 pod 코드에서 `OpenFromAlarmIntent()`를 만들 수 없다.
- 같은 이름의 Intent를 pod에도 하나 더 만들면 컴파일은 된다. 하지만 시스템은 Intent를 "모듈 이름 + 타입 이름"으로 찾는다(**추정**). 그러면 `RoutineAlarm.OpenFromAlarmIntent`는 앱 메타데이터에 없어서 버튼을 눌러도 아무 일도 없을 것이다. 1단계 때 걱정한 것과 같은 실패다.
- 앱 타깃 코드가 앱 시작 때 pod에 "이 Intent를 써라" 하고 넘겨주는 방법(등록 훅)도 있다. 하지만 그러려면 앱 시작 코드(AppDelegate)를 고쳐야 한다. Expo prebuild는 AppDelegate를 매번 새로 만들어서 config plugin이 하나 더 필요하다. 일이 커지고 실패할 곳도 늘어난다.

## 3. 선택지

| 안 | 내용 | 바꾸는 곳 | 위험 | 판단 |
|---|---|---|---|---|
| A | 두 번째 버튼 없이 1단계 그대로(알람 화면을 누르면 앱이 열리는 기본 동작) | 없음 | 없음 | 빌드 54 실기기 확인 7번에서 "누르면 열린다"가 되면 **충분할 수 있다** |
| **B (추천)** | Intent를 pod 안에 둔다(`public struct OpenFromAlarmIntent: LiveActivityIntent`, `supportedModes = .foreground(.immediate)`) + pod에 `public struct RoutineAlarmPackage: AppIntentsPackage {}` + 앱 타깃에 `AppIntentsPackage`(includedPackages = [RoutineAlarmPackage.self]) 한 파일 | `modules/routine-alarm` Swift 2곳, `targets/widget/_shared/` 한 파일(`#if canImport(RoutineAlarm)`으로 감쌈. widget 확장은 pod를 링크하지 않음) | **확인 못 함**: CocoaPods가 만든 정적 라이브러리 타깃에서 Xcode가 App Intents 메타데이터를 뽑는지. 안 되면 버튼은 보이지만 눌러도 앱이 안 열린다(알람·끄기는 그대로) | Apple이 공식으로 열어 둔 길. 실패해도 해가 없다 |
| C | `.custom` 버튼만 두고 `secondaryIntent: nil` | pod Swift 몇 줄 | **확인 못 함**: Intent 없이 시스템이 앱을 열어 주는지. 샘플 문장 "displays an Open action to launch the app"을 그렇게 읽을 수도 있지만, 샘플은 Intent를 넘긴다 | 가장 싸지만 근거가 약하다. B와 같이 시험할 수는 없다(둘 중 하나만 고를 수 있음) |
| D | 등록 훅(앱 타깃이 시작할 때 pod에 Intent를 넘김) | AppDelegate용 config plugin + Swift | prebuild 결과를 Windows에서 볼 수 없음. 실패 지점이 많음 | 추천하지 않음 |
| E | App Intent Extension 새 타깃 | 새 번들 ID·프로비저닝·EAS appExtensions | 서명 바꿈. 앱 여는 Intent는 앱 안에 있어야 함 | 추천하지 않음 |

## 4. B안을 고를 때 미리 정할 것

1. **앱이 열리면 어디로?** "다음 공부 화면"이면, Intent의 `perform()`은 앱 상태를 건드리지 않고 S2-08의 `holdFocusLink('calendarapp://focus')`와 같은 길로 화면만 연다. 보상·잠금 규칙은 바꾸지 않는다(Sophie 보안 메모와 같은 원칙). Swift에서 JS로 넘기는 방법은 두 가지다. ① `OpenURLIntent`를 결과로 돌려준다(S2-08 방식) ② 이벤트를 보낸다. ①이 이미 검증된 길이라 ①을 추천한다(**추정**: LiveActivityIntent가 `OpensIntent` 결과를 돌려줄 수 있는지 문서로 더 볼 것).
2. **버튼 글자**: "앱 열기". SF Symbol 하나(예: `arrow.up.forward.app`).
3. **2단계 카운트다운(Live Activity)과 같이 할지**: 카운트다운을 하면 widget 확장에도 Intent가 있어야 할 수 있다(**추정**). 그러면 `_shared`가 필요해지고 B안과 섞인다. 버튼을 먼저 하고 카운트다운은 따로 하는 것을 권한다.

## 5. 빌드에서만 알 수 있는 것 (B안 기준 확인 목록)

- [ ] EAS 빌드 로그에 pod 타깃(RoutineAlarm)의 "Extract app intents metadata" 단계가 있는지
- [ ] 앱 번들의 `Metadata.appintents` 안에 `OpenFromAlarmIntent`가 있는지(로그나 ipa로)
- [ ] 알람이 울릴 때 "앱 열기" 버튼이 보이는지
- [ ] 누르면 잠금 상태에서 Face ID 뒤 앱이 열리는지, 앱이 꺼져 있어도 되는지
- [ ] 열린 화면이 정한 화면인지(4-1)
- [ ] 끄기 버튼과 알람 자체는 전과 같이 동작하는지
- [ ] 실패해도(버튼이 아무 일도 안 함) 다른 기능에 영향이 없는지

## 6. 다음 행동 제안

1. **빌드 54 실기기 확인 7번 결과를 먼저 본다.** 알람 화면을 눌러서 앱이 잘 열리면 A안으로 충분할 수 있다. 팀장 결정은 "두 번째 버튼=앱 열기"였지만, 실제로 써 보고 다시 물어볼 가치가 있다.
2. 버튼이 꼭 필요하면 B안으로 3점짜리 카드를 만든다. Sophie가 문서 대조하고, 빌드 55에서 위 목록으로 확인한다.

## 출처

- https://developer.apple.com/documentation/alarmkit/alarmpresentation/alert-swift.struct/secondarybuttonbehavior-swift.enum
- https://developer.apple.com/documentation/alarmkit/scheduling-an-alarm-with-alarmkit (샘플 설명, `.custom` = Open action)
- https://developer.apple.com/documentation/appintents/liveactivityintent
- https://developer.apple.com/documentation/appintents/appintentspackage
- https://developer.apple.com/documentation/appintents/appintent/supportedmodes
- https://developer.apple.com/videos/play/wwdc2025/275/ (정적 라이브러리·Swift Package 지원, supportedModes)
- https://developer.apple.com/forums/thread/763851 (앱 여는 Intent는 앱 안에)
- 우리 코드: `modules/routine-alarm/ios/*`, `targets/widget/_shared/FocusControl.swift`, `node_modules/@bacons/apple-targets/README.md`·`build/target.js`
