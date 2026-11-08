import ExpoModulesCore
import Foundation
#if canImport(ActivityKit)
import ActivityKit
#endif

// BL-34 (lead's decision #41): the focus or rest countdown as a Live Activity on the Lock Screen.
// The app only starts, updates and ends it from JS (src/lib/focusActivity.ts). No push, no server: the countdown is drawn by
// the system from the end time, so nothing has to run while the app is closed. Rewards, locks and timers stay in JS.
// Wrapped three ways like routine-alarm: #if canImport(ActivityKit), #available(iOS 16.2, *), podspec weak_frameworks.
// FocusActivityAttributes below must stay identical to targets/widget/FocusActivityWidget.swift (focusActivity.test.ts checks).
// The widget extension draws it; this pod cannot see the widget's types, so each side has its own copy of the same struct.
//   https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities

public class RoutineLiveActivityModule: Module {
  public func definition() -> ModuleDefinition {
    Name("RoutineLiveActivity")

    AsyncFunction("isSupported") { () -> Bool in
      #if canImport(ActivityKit)
      // struct ActivityAuthorizationInfo, var areActivitiesEnabled: Bool { get }  (iOS 16.1)
      //   https://developer.apple.com/documentation/activitykit/activityauthorizationinfo/areactivitiesenabled
      if #available(iOS 16.2, *) { return ActivityAuthorizationInfo().areActivitiesEnabled }
      #endif
      return false
    }
    // payload: JSON of FocusActivityInput, or nil to end the card. Never throws: a card that fails just does not show.
    AsyncFunction("sync") { (payload: String?) async -> Void in
      #if canImport(ActivityKit)
      if #available(iOS 16.2, *) { await FocusActivityController.sync(payload) }
      #endif
    }
    // BL-97. payload: JSON of RoutineStepActivityInput, or nil to end the card. Never throws.
    AsyncFunction("syncRoutineStep") { (payload: String?) async -> Void in
      #if canImport(ActivityKit)
      if #available(iOS 16.2, *) { await RoutineStepActivityController.sync(payload) }
      #endif
    }
  }
}

#if canImport(ActivityKit)
// protocol ActivityAttributes : Decodable, Encodable  (iOS 16.1), associatedtype ContentState : Decodable, Encodable, Hashable
//   https://developer.apple.com/documentation/activitykit/activityattributes
struct FocusActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var phase: String
    var running: Bool
    var endsAt: Date
    var remaining: Int
    var goal: String?
    var doneGoal: String?
  }
  var subject: String
}

struct FocusActivityInput: Decodable {
  let subject: String
  let phase: String
  let running: Bool
  let endsAt: Double
  let remaining: Int
  let goal: String?
  let doneGoal: String?
}

@available(iOS 16.2, *)
enum FocusActivityController {
  static func sync(_ payload: String?) async {
    // static var activities: [Activity<Attributes>] { get }  (iOS 16.1)
    let current = Activity<FocusActivityAttributes>.activities
    guard let payload, let data = payload.data(using: .utf8),
          let input = try? JSONDecoder().decode(FocusActivityInput.self, from: data),
          input.phase == "focus" || input.phase == "break" else {
      for activity in current { await end(activity) }
      return
    }
    let state = FocusActivityAttributes.ContentState(
      phase: input.phase, running: input.running, endsAt: Date(timeIntervalSince1970: input.endsAt / 1000),
      remaining: input.remaining, goal: input.goal.map { String($0.prefix(30)) },
      doneGoal: input.doneGoal.map { String($0.prefix(30)) })
    // init(state: State, staleDate: Date?, relevanceScore: Double = 0.0)  (iOS 16.2)
    //   https://developer.apple.com/documentation/activitykit/activitycontent/init(state:staledate:relevancescore:)
    // A running focus is "stale" once its goal time passes: the card then says the goal is passed and shows "+"
    // while .timer counts up (June review). Rest stops at 0:00 and a pause does not move, so neither needs it.
    let content = ActivityContent(state: state, staleDate: input.phase == "focus" && input.running ? state.endsAt : nil)
    if let same = current.first(where: { $0.attributes.subject == input.subject }) {
      for other in current where other.id != same.id { await end(other) }
      // func update(_ content: ActivityContent<Activity<Attributes>.ContentState>) async  (iOS 16.2)
      await same.update(content)
      return
    }
    for activity in current { await end(activity) }
    // static func request(attributes:content:pushType:) throws -> Activity<Attributes>  (iOS 16.2)
    //   https://developer.apple.com/documentation/activitykit/activity/request(attributes:content:pushtype:)
    // Only works with the app in the foreground; from the background it throws and the card simply does not appear.
    _ = try? Activity.request(attributes: FocusActivityAttributes(subject: input.subject), content: content, pushType: nil)
  }

  // func end(_ content: ActivityContent<Activity<Attributes>.ContentState>?, dismissalPolicy: ActivityUIDismissalPolicy) async  (iOS 16.2)
  //   https://developer.apple.com/documentation/activitykit/activity/end(_:dismissalpolicy:)
  private static func end(_ activity: Activity<FocusActivityAttributes>) async {
    await activity.end(nil, dismissalPolicy: .immediate)
  }
}

// BL-97. A separate type from FocusActivityAttributes, so neither sync ends the other's card.
// Must stay identical to targets/widget/RoutineStepActivityWidget.swift (routineStepActivity.test.ts checks).
struct RoutineStepActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var step: String
    var next: String?
    var running: Bool
    var endsAt: Date
    var remaining: Int
  }
  var slot: String
}

struct RoutineStepActivityInput: Decodable {
  let slot: String
  let step: String
  let next: String?
  let running: Bool
  let endsAt: Double
  let remaining: Int
}

@available(iOS 16.2, *)
enum RoutineStepActivityController {
  static func sync(_ payload: String?) async {
    let current = Activity<RoutineStepActivityAttributes>.activities
    guard let payload, let data = payload.data(using: .utf8),
          let input = try? JSONDecoder().decode(RoutineStepActivityInput.self, from: data),
          input.slot == "morning" || input.slot == "evening" else {
      for activity in current { await end(activity) }
      return
    }
    // prefix(30) only limits the data size. The card's lineLimit(1) draws the "…".
    let state = RoutineStepActivityAttributes.ContentState(
      step: String(input.step.prefix(30)), next: input.next.map { String($0.prefix(30)) }, running: input.running,
      endsAt: Date(timeIntervalSince1970: input.endsAt / 1000), remaining: input.remaining)
    // Past the step's time the card is stale: it shows "+" and says to finish in the app. A pause does not move.
    let content = ActivityContent(state: state, staleDate: input.running ? state.endsAt : nil)
    if let same = current.first(where: { $0.attributes.slot == input.slot }) {
      for other in current where other.id != same.id { await end(other) }
      await same.update(content)
      return
    }
    for activity in current { await end(activity) }
    // Only works with the app in the foreground; from the background it throws and the card simply does not appear.
    _ = try? Activity.request(attributes: RoutineStepActivityAttributes(slot: input.slot), content: content, pushType: nil)
  }

  private static func end(_ activity: Activity<RoutineStepActivityAttributes>) async {
    await activity.end(nil, dismissalPolicy: .immediate)
  }
}
#endif
