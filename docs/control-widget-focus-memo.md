# 제어 센터에서 바로 집중 시작 — 구현 메모 (S1-20 → S2-08)

2026-11-07 · Theo(트렌드) · 조사만 함(설치·실행·prebuild 안 함). 구현 담당은 PM이 정한다.
표시: **확인** = 문서·코드에서 직접 봄 / **추정** = 근거는 있으나 직접 확인 못 함 / **확인 못 함** = 구현 전에 볼 것

## 0. 한 줄 요약

기존 `widget` 확장 안에 **Control Widget 버튼 하나**를 더한다. 버튼은 `calendarapp://focus` 딥링크로 **앱을 열기만** 하고, 집중 시작은 지금처럼 앱 안 `FocusStart`가 한다.
새 확장 타깃, 새 번들 ID, 새 권한은 필요 없다. 새 네이티브 부품은 필요하다(빌드 54).

## 1. 왜 "열기만" 하나 (코드에서 확인)

- 집중 시작은 JS 상태 변경이다. `src/features/routine/FocusRampStart.tsx`의 `start()`가 `focusRampStatus`로 계획이 필요한지 보고, `startOutputStudy` → `startBookTimer`를 `update()`로 저장한다. 오늘 계획이 없으면(`needsPlan`) 계획 한 줄부터 받는다.
- 이 규칙(계획 → 단계별 분 → 보상)을 Swift로 다시 만들면 보상·잠금 규칙이 두 군데로 갈라진다. 그래서 버튼은 앱을 `FocusStart`가 있는 화면으로 열기만 한다. **보상·잠금·돈 규칙은 바뀌지 않는다.**
- 열 화면(제안):
  - 집중 중(`data.bookTimer?.phase==='focus'`)이면 `FocusTimer`
  - 그 밖에는 `BookStudy`(안에 `<FocusStart compact/>`). 학습 탭의 focus 구역(`StudyHomeScreen`)도 후보다. Felix가 고른다.

## 2. 만드는 순서

### 2-1. Swift: 버튼과 인텐트 (`targets/widget/`)

1) `targets/widget/_shared/FocusControl.swift`를 새로 만든다. `_shared` 안의 파일은 **앱 본체와 위젯 확장 둘 다에** 링크된다(확인: expo-apple-targets README).

```swift
import AppIntents
import SwiftUI
import WidgetKit

@available(iOS 18.0, *)
struct OpenFocusIntent: ControlConfigurationIntent {
  static let title: LocalizedStringResource = "집중 시작"
  static let description = IntentDescription("루틴 친구들을 집중 화면으로 열어요.")
  static let isDiscoverable = true          // 단축어 앱에서도 보이게(선택)
  static let openAppWhenRun: Bool = true    // 앱을 연다 → 반드시 _shared에 둔다

  @MainActor
  func perform() async throws -> some IntentResult & OpensIntent {
    .result(opensIntent: OpenURLIntent(URL(string: "calendarapp://focus")!))
  }
}

@available(iOS 18.0, *)
struct FocusControl: ControlWidget {
  static let kind = "com.newblueday.mycalendar.focusControl"
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: Self.kind) {
      ControlWidgetButton(action: OpenFocusIntent()) {
        Label("집중 시작", systemImage: "timer")   // 그림은 SF Symbol만 된다
      }
    }
    .displayName("집중 시작")
    .description("제어 센터와 잠금 화면에서 바로 집중 화면을 열어요.")
  }
}
```

2) `targets/widget/index.swift`의 `ExportedWidgets`에 `FocusControl()`을 **손으로 추가**한다. `_shared` 파일은 번들에 자동으로 등록되지 않는다(확인: README).
   - 지금 위젯 `deploymentTarget`은 `"17.0"`이다. 두 가지 방법이 있다.
     - (권장) `expo-target.config.js`에서 `deploymentTarget: "18.0"`로 올린다. 기기가 iPhone 13 Pro, iOS 26 하나뿐이라 잃는 것이 없고, 버전 분기도 필요 없다(**추정**: 기존 위젯 3개는 그대로 보인다).
     - 17.0을 유지하면 번들 안에서 `if #available(iOS 18.0, *) { FocusControl() }`로 감싼다. **확인 못 함**: `WidgetBundleBuilder`가 이 문법을 받는지(빌드 오류가 나면 위 권장안으로 간다).
3) `OpenFocusIntent`는 `_shared`에 있어서 앱 본체에도 들어간다. 앱 본체의 최소 iOS는 18보다 낮을 수 있으므로 `@available(iOS 18.0, *)`는 꼭 남긴다.

### 2-2. JS: 딥링크 받기 (`App.tsx`)

- 확인: `NavigationContainer`에 `linking` 설정이 없다. 지금 외부에서 화면을 여는 길은 알림의 `data.screen`뿐이고, `App.tsx`의 `navigationRef.navigate(screen)`이 받는다(로그인 전이면 조용히 무시).
- 같은 방식으로 `react-native`의 `Linking`을 쓴다(새 패키지 없음).
  - `Linking.getInitialURL()`: 앱이 꺼져 있다가 버튼으로 켜질 때
  - `Linking.addEventListener('url', …)`: 앱이 뒤에 있다가 돌아올 때
  - URL이 `calendarapp://focus`이면 1절의 규칙대로 `FocusTimer` 또는 `BookStudy`로 `navigate`한다.
  - `navigationRef.isReady()`가 아니거나 로그인 게이트라 라우트가 없으면, 대기열에 한 번 넣었다가 준비되면 연다. 알림 경로처럼 그냥 버리면 콜드 스타트에서 버튼이 아무 일도 안 하는 것처럼 보인다.
- `linking` prop 전체 설정(경로 표)은 지금 필요 없다. 화면 하나라서 작은 처리 함수가 덜 위험하다.
- 웹(`App.web.tsx`)은 바꿀 것 없음.

### 2-3. 설정 파일

- `app.json`: 바꿀 것 없음. `scheme: "calendarapp"`, App Group `group.com.newblueday.mycalendar`, `@bacons/apple-targets` 플러그인, EAS `appExtensions`의 `widget` 항목이 이미 있다(확인).
- 버튼은 앱 데이터를 읽지 않는다. 그래서 App Group 키와 `ExtensionStorage.reloadControls()`는 1차에선 필요 없다.
  - 나중에 "집중 중이면 버튼 글자가 '타이머 보기'로 바뀜"을 하려면, `src/lib/widget.ts`처럼 App Group에 상태를 쓰고 `reloadControls()`를 부른다.

## 3. 바꾸는 곳 한눈에

| 파일 | 변경 | 담당(제안) |
|---|---|---|
| `targets/widget/_shared/FocusControl.swift` | 새 파일: 인텐트 + 버튼 | iOS 네이티브(채용 전이면 Diana) |
| `targets/widget/index.swift` | `ExportedWidgets`에 `FocusControl()` 한 줄 | 같음 |
| `targets/widget/expo-target.config.js` | `deploymentTarget` 18.0(권장안일 때) | 같음 |
| `App.tsx` | `calendarapp://focus` 처리 + 준비 전 대기열 | Felix |
| 테스트 | URL → 화면 고르는 순수 함수(`focusLinkTarget(data, url)`) jest | Felix |

## 4. 위험한 점과 줄이는 법

1. **인텐트를 `_shared` 밖에 두면 버튼을 눌러도 아무 일도 없다.** 로그에는 빈 오류(`ChronoKit… Code=1`)만 남는다. `openAppWhenRun` 인텐트는 앱과 확장 양쪽에 있어야 한다(Apple 포럼 763851, README). → 파일 위치를 리뷰 항목에 넣는다.
2. **플러그인 버전**: 앱은 `@bacons/apple-targets ^3.0.7`, 최신은 5.0.0이다. **확인 못 함**: v3가 `_shared`와 `reloadControls`를 지원하는지. → 구현 담당이 설치된 v3의 README·소스에서 먼저 확인한다. 없으면 v4/v5로 올려야 하고, 그러면 기존 widget·screentime 타깃 전체를 다시 확인해야 해서 일이 커진다(점수 다시 매기기).
3. **빌드 환경**: README 요구는 Xcode 16 이상, CocoaPods 1.16.2 이상, Expo SDK 53 이상이다. EAS 이미지 쪽에서 지금 위젯이 빌드되고 있으니 맞을 것으로 **추정**한다.
4. **Windows라 미리 볼 수 없다**: 웹 미리보기와 jest는 Swift를 확인하지 못한다. 실기기 확인은 빌드 54 설치 뒤에만 된다. → 빌드 확인표에 아래 6절 항목을 넣는다.
5. **콜드 스타트 경쟁**: 로그인·데이터 불러오기 전에 URL이 오면 이동이 사라진다. → 2-2의 대기열.
6. **우회 경로가 되지 않게**: 버튼은 화면을 열 뿐이다. 계획 확인, 사진 확인, 보상 계산은 지금 흐름 그대로다. 스크린타임 잠금(`screentime` 확장)은 건드리지 않는다.
7. **이름 충돌**: 위젯 타깃 이름은 ASCII `widget`으로 유지한다(`expo-target.config.js`의 기존 주석). 새 파일과 kind 문자열도 ASCII로 쓴다. 보이는 글자만 한글로 쓴다.
8. **iPhone 13 Pro에는 동작 버튼이 없다.** 제어 센터와 잠금 화면 아래 두 칸만 쓴다.

## 5. 크기

- Swift 약 40줄, JS 약 30줄과 테스트. 2절의 v3 지원이 확인되면 **3점**(반나절) + 실기기 확인.
- v3에서 안 되어 플러그인을 올려야 하면 **5점 이상**. 올리는 일을 따로 카드로 나눈다.

## 6. 실기기 확인 항목 (빌드 54)

- [ ] 제어 센터 편집 → "컨트롤 추가"에서 "집중 시작"이 보인다
- [ ] 잠금 화면 사용자화 → 아래 왼쪽·오른쪽 칸에 넣을 수 있다
- [ ] 앱이 꺼진 상태에서 누름 → Face ID 해제 → 집중 화면이 열린다
- [ ] 앱이 뒤에 있을 때 누름 → 집중 화면으로 바뀐다
- [ ] 집중 중에 누름 → 큰 타이머(`FocusTimer`)가 열린다
- [ ] 오늘 계획이 없을 때 누름 → 계획 한 줄 화면이 보인다(바로 타이머가 돌지 않는다)
- [ ] 기존 위젯(오늘·월간·연속 실천)이 그대로 보인다

## 출처

- https://github.com/EvanBacon/expo-apple-targets, README(raw): `_shared`, 제어 위젯 예시, `ExtensionStorage.reloadControls`, 요구 사항. 2026-11-05 push, npm 최신 5.0.0, MIT
- https://developer.apple.com/forums/thread/763851: `openAppWhenRun` 인텐트를 두 타깃에 다 넣어야 함, 커스텀 스킴 URL을 `OpenURLIntent`로 연 예시
- https://dev.to/oddeggs/widgets-controls-and-live-activities-from-an-expo-app-2i28: Expo 앱에서 위젯 확장 배포 대상 17을 유지하고 제어 위젯만 iOS 18로 감싼 사례(검증 안 함)
- 우리 코드(develop 기준 feature/trend-scout `a20f0f4`): `App.tsx`, `targets/widget/*`, `app.json`, `src/features/routine/FocusRampStart.tsx`, `src/navigation/types.ts`
