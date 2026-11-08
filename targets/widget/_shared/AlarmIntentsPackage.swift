// S2-19 (decision #48): tells the system that the app also carries the App Intents of the RoutineAlarm pod (the alarm's
// "앱 열기" button, OpenFromAlarmIntent), so it can find that intent in the app's metadata.
// This file is in _shared, so @bacons/apple-targets 3.0.7 links it into the app and the widget extension (README "_shared").
// The widget does not link the pod, so canImport(RoutineAlarm) leaves it empty there. AlarmKit is iOS 26, so is this.
//   https://developer.apple.com/documentation/appintents/appintentspackage
#if canImport(RoutineAlarm) && canImport(AlarmKit)
import AppIntents
import RoutineAlarm

@available(iOS 26.0, *)
struct RoutineAppIntentsPackage: AppIntentsPackage {
  // static var includedPackages: [any AppIntentsPackage.Type] { get }  (iOS 17.0)
  static var includedPackages: [any AppIntentsPackage.Type] { [RoutineAlarmPackage.self] }
}
#endif
