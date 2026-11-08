import ExpoModulesCore
import Foundation
#if canImport(AlarmKit)
import AlarmKit
import AppIntents
import SwiftUI
#endif

// S2-09 쉬는 시간 끝 진짜 알람 1단계: 고정 시각 알람 하나. iOS 26 미만에서는 아무것도 하지 않는다(앱 최소 16.4).
// 세 겹으로 감싼다: #if canImport(AlarmKit) (Xcode 26 미만 SDK), #available(iOS 26.0, *) (실행 기기), podspec weak_frameworks (iOS 26 미만에서 앱 시작 때 죽지 않게).
// entitlement는 넣지 않는다. Info.plist NSAlarmKitUsageDescription만 필요하다.
//   https://developer.apple.com/documentation/alarmkit/scheduling-an-alarm-with-alarmkit
// 아래 시그니처는 2026-11-07 Apple 문서 JSON(developer.apple.com/tutorials/data/documentation/alarmkit/...)에서 그대로 옮겼다.
// 1단계 범위(PM 결정): 두 번째 버튼·AppIntent·카운트다운·Live Activity 없음. 알람 화면을 누르면 앱이 열리는 기본 동작만 쓴다.

public class RoutineAlarmModule: Module {
  public func definition() -> ModuleDefinition {
    Name("RoutineAlarm")

    AsyncFunction("isSupported") { () -> Bool in
      #if canImport(AlarmKit)
      if #available(iOS 26.0, *) { return true }
      #endif
      return false
    }
    // "authorized" | "denied" | "notDetermined" | "unsupported"
    AsyncFunction("requestAuthorization") { () async throws -> String in
      #if canImport(AlarmKit)
      if #available(iOS 26.0, *) { return try await BreakAlarm.requestAuthorization() }
      #endif
      return "unsupported"
    }
    AsyncFunction("schedule") { (atMs: Double, title: String) async throws -> Void in
      #if canImport(AlarmKit)
      if #available(iOS 26.0, *) {
        try await BreakAlarm.schedule(at: Date(timeIntervalSince1970: atMs / 1000), title: title)
      }
      #endif
    }
    AsyncFunction("cancel") { () -> Void in
      #if canImport(AlarmKit)
      if #available(iOS 26.0, *) { BreakAlarm.cancel() }
      #endif
    }
  }
}

#if canImport(AlarmKit)
// protocol AlarmMetadata : Decodable, Encodable, Hashable, Sendable  (iOS 26.0)
//   https://developer.apple.com/documentation/alarmkit/alarmmetadata
@available(iOS 26.0, *)
struct BreakAlarmMetadata: AlarmMetadata {}

@available(iOS 26.0, *)
enum BreakAlarm {
  // Alarm.id 는 UUID 다. 쉬는 시간 알람은 늘 하나라 고정 UUID 하나를 쓴다(JS의 'routine.break-end'와 같은 역할).
  //   https://developer.apple.com/documentation/alarmkit/alarm
  static let id = UUID(uuidString: "DE5C129F-87F9-482E-B354-DCF46C7B34F0")!

  // var authorizationState: AlarmManager.AuthorizationState { get }  — .authorized / .denied / .notDetermined
  // func requestAuthorization() async throws -> AlarmManager.AuthorizationState
  //   https://developer.apple.com/documentation/alarmkit/alarmmanager/requestauthorization()
  static func requestAuthorization() async throws -> String {
    let manager = AlarmManager.shared
    let state = manager.authorizationState == .notDetermined ? try await manager.requestAuthorization() : manager.authorizationState
    switch state {
    case .authorized: return "authorized"
    case .denied: return "denied"
    case .notDetermined: return "notDetermined"
    @unknown default: return "denied"
    }
  }

  static func schedule(at date: Date, title: String) async throws {
    // init(text: LocalizedStringResource, textColor: Color, systemImageName: String)
    //   https://developer.apple.com/documentation/alarmkit/alarmbutton/init(text:textcolor:systemimagename:)
    let stop = AlarmButton(text: "끄기", textColor: .white, systemImageName: "stop.circle")
    // S2-19 (decision #48, B in docs/alarmkit-open-app-button-memo.md): a second button that opens the app.
    // AlarmPresentation.Alert.SecondaryButtonBehavior: .custom shows the secondary button and runs secondaryIntent.
    //   https://developer.apple.com/documentation/alarmkit/alarmpresentation/alert-swift.struct/secondarybuttonbehavior-swift.enum
    let open = AlarmButton(text: "앱 열기", textColor: .white, systemImageName: "arrow.up.forward.app")
    // init(title: LocalizedStringResource, stopButton: AlarmButton, secondaryButton: AlarmButton? = nil, secondaryButtonBehavior: ...? = nil)
    // iOS 26.0부터, 26.1에서 deprecated("stopButton ... will no longer be used", 경고만). 26.1 전용 init(title:secondaryButton:...)은
    // EAS가 Xcode 26.0 SDK면 컴파일되지 않을 수 있어 일부러 쓰지 않는다.
    //   https://developer.apple.com/documentation/alarmkit/alarmpresentation/alert-swift.struct
    let alert = AlarmPresentation.Alert(
      title: LocalizedStringResource(stringLiteral: title), stopButton: stop,
      secondaryButton: open, secondaryButtonBehavior: .custom)
    // init(alert: AlarmPresentation.Alert, countdown: AlarmPresentation.Countdown? = nil, paused: AlarmPresentation.Paused? = nil)
    //   https://developer.apple.com/documentation/alarmkit/alarmpresentation/init(alert:countdown:paused:)
    // init(presentation: AlarmPresentation, metadata: Metadata? = nil, tintColor: Color)
    //   https://developer.apple.com/documentation/alarmkit/alarmattributes/init(presentation:metadata:tintcolor:)
    let attributes = AlarmAttributes<BreakAlarmMetadata>(presentation: AlarmPresentation(alert: alert), tintColor: .orange)
    // static func alarm(schedule: Alarm.Schedule? = nil, attributes: AlarmAttributes<Metadata>, stopIntent: (any LiveActivityIntent)? = nil,
    //                   secondaryIntent: (any LiveActivityIntent)? = nil, sound: AlertConfiguration.AlertSound = .default)
    //   https://developer.apple.com/documentation/alarmkit/alarmmanager/alarmconfiguration/alarm(schedule:attributes:stopintent:secondaryintent:sound:)
    // Alarm.Schedule: case fixed(Date)
    //   https://developer.apple.com/documentation/alarmkit/alarm/schedule-swift.enum/fixed(_:)
    let configuration = AlarmManager.AlarmConfiguration<BreakAlarmMetadata>.alarm(
      schedule: .fixed(date), attributes: attributes, secondaryIntent: OpenFromAlarmIntent())
    // func schedule<Metadata>(id: Alarm.ID, configuration: AlarmManager.AlarmConfiguration<Metadata>) async throws -> Alarm
    //   https://developer.apple.com/documentation/alarmkit/alarmmanager/schedule(id:configuration:)
    _ = try await AlarmManager.shared.schedule(id: id, configuration: configuration)
  }

  // func cancel(id: Alarm.ID) throws — 걸린 알람이 없으면 던지므로 무시한다(JS가 늘 먼저 지운다).
  //   https://developer.apple.com/documentation/alarmkit/alarmmanager/cancel(id:)
  static func cancel() { try? AlarmManager.shared.cancel(id: id) }
}

/// S2-19: the alarm's "앱 열기" button. It only opens a screen (calendarapp://focus, the same safe link as the Control
/// Center button, src/lib/focusLink.ts). Rewards, locks and the timer stay in JS.
/// The intent lives in this pod because the alarm is scheduled here and the pod cannot see the app target's types. The app
/// target lists RoutineAlarmPackage in its own package (targets/widget/_shared/AlarmIntentsPackage.swift) so the system
/// finds this intent in the app's metadata (WWDC25 275: App Intents in static libraries). Whether CocoaPods' static
/// library target gets its metadata extracted is only known in the build (memo §5). If not, the button does nothing and
/// the alarm and its stop button work as before.
// protocol LiveActivityIntent : AppIntent  (iOS 17.0)
//   https://developer.apple.com/documentation/appintents/liveactivityintent
@available(iOS 26.0, *)
public struct OpenFromAlarmIntent: LiveActivityIntent {
  public static let title: LocalizedStringResource = "앱 열기"
  // static var supportedModes: IntentModes  (iOS 26.0): .foreground(.immediate) launches the app before running the intent.
  //   https://developer.apple.com/documentation/appintents/appintent/supportedmodes
  public static let supportedModes: IntentModes = .foreground(.immediate)
  // Only for the alarm: not offered in Shortcuts or Spotlight (Sophie review). static var isDiscoverable: Bool (iOS 16.0)
  public static let isDiscoverable = false
  public init() {}

  @MainActor
  public func perform() async throws -> some IntentResult & OpensIntent {
    // OpenURLIntent init(_ url: URL) (iOS 18.0), the same result as FocusControl.swift (S2-08).
    .result(opensIntent: OpenURLIntent(URL(string: "calendarapp://focus")!))
  }
}

// protocol AppIntentsPackage  (iOS 17.0)
//   https://developer.apple.com/documentation/appintents/appintentspackage
@available(iOS 26.0, *)
public struct RoutineAlarmPackage: AppIntentsPackage {}
#endif
