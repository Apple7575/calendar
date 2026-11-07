import AppIntents
import SwiftUI
import WidgetKit

// S2-08 제어 센터·잠금 화면의 "집중 시작" 버튼. 앱을 calendarapp://focus 로 열기만 한다.
// 집중 시작·계획·보상 규칙은 앱 안 JS(FocusStart)가 그대로 맡는다. 이 파일은 상태를 읽지도 쓰지도 않는다.
//
// 이 파일은 반드시 targets/widget/_shared/ 에 둔다. @bacons/apple-targets 3.0.7은 _shared 안 파일을
// 앱 본체와 widget 확장 두 타깃에 모두 링크한다(node_modules/@bacons/apple-targets/README.md "_shared",
// build/with-xcode-changes.js). openAppWhenRun 인텐트는 두 타깃에 다 있어야 동작한다.
//   https://developer.apple.com/forums/thread/763851
// 앱 본체 최소 iOS는 16.4라서 @available(iOS 18.0, *)를 지우면 안 된다.
// 모양은 apple-targets README "Control widgets" 예시를 따랐다.

@available(iOS 18.0, *)
struct OpenFocusIntent: ControlConfigurationIntent {
  // protocol ControlConfigurationIntent : AppIntent (iOS 18.0)
  //   https://developer.apple.com/documentation/appintents/controlconfigurationintent
  static let title: LocalizedStringResource = "집중 시작"
  // AppIntent 요구는 `static var description: IntentDescription?`(옵셔널). 타입을 적지 않으면 IntentDescription으로 추론되어
  // 요구를 채우지 못하고 기본값(nil)이 쓰인다(Sophie 문서 대조). README 예시도 같은 모양이라 따라 하지 않는다.
  static let description: IntentDescription? = IntentDescription(stringLiteral: "루틴 친구들을 집중 화면으로 열어요.")
  static let isDiscoverable = true
  // static var openAppWhenRun: Bool { get } — iOS 16.0, 26.0에서 deprecated("Please provide 'supportedModes' instead", 경고만).
  // supportedModes는 iOS 26.0 전용이라 18~25에서 못 쓴다. 그래서 openAppWhenRun을 쓴다.
  //   https://developer.apple.com/documentation/appintents/appintent/openappwhenrun
  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult & OpensIntent {
    // OpenURLIntent init(_ url: URL) (iOS 18.0)
    //   https://developer.apple.com/documentation/appintents/openurlintent/init(_:)
    .result(opensIntent: OpenURLIntent(URL(string: "calendarapp://focus")!))
  }
}

@available(iOS 18.0, *)
struct FocusControl: ControlWidget {
  // ASCII만. 위젯 타깃 이름 규칙과 같다(targets/widget/expo-target.config.js 주석).
  static let kind: String = "com.newblueday.mycalendar.focusControl"

  // protocol ControlWidget (iOS 18.0), struct StaticControlConfiguration (iOS 18.0), struct ControlWidgetButton (iOS 18.0)
  //   https://developer.apple.com/documentation/swiftui/controlwidget
  //   https://developer.apple.com/documentation/widgetkit/staticcontrolconfiguration
  //   https://developer.apple.com/documentation/widgetkit/controlwidgetbutton
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: Self.kind) {
      ControlWidgetButton(action: OpenFocusIntent()) {
        // 그림은 SF Symbol만 된다(README).
        Label("집중 시작", systemImage: "timer")
      }
    }
    // ControlWidgetConfiguration: displayName(_:), description(_:)
    //   https://developer.apple.com/documentation/swiftui/controlwidgetconfiguration
    .displayName("집중 시작")
    .description("제어 센터와 잠금 화면에서 바로 집중 화면을 열어요.")
  }
}
