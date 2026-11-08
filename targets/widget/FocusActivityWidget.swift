import ActivityKit
import SwiftUI
import WidgetKit

// BL-34 (lead's decision #41): draws the focus or rest countdown that the app starts with modules/routine-live-activity.
// iPhone 13 Pro has no Dynamic Island, so the Lock Screen card is what the lead sees; the island views are kept small
// because ActivityConfiguration requires them. The system counts down from endsAt, so nothing runs in the background.
// FocusActivityAttributes must stay identical to the copy in RoutineLiveActivityModule.swift (focusActivity.test.ts checks).
// Widget deployment target is 17.0, so ActivityKit (16.1) and ActivityConfiguration (16.1) need no availability check.

struct FocusActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var phase: String
    var running: Bool
    var endsAt: Date
    var remaining: Int
    var targetMinutes: Int?
  }
  var subject: String
}

private func phaseLabel(_ state: FocusActivityAttributes.ContentState) -> String {
  if !state.running { return "일시정지" }
  if state.phase == "break" { return "쉬는 중" }
  if let target = state.targetMinutes, target > 0 { return "집중 중 · 목표 \(target)분" }
  return "집중 중"
}

private func pausedText(_ seconds: Int) -> String {
  String(format: "%d:%02d", seconds / 60, seconds % 60)
}

/// Rest stops at 0:00. Focus may run past its target, so it counts on past the end (Text style .timer counts up after the date).
struct FocusCountdown: View {
  let state: FocusActivityAttributes.ContentState

  var body: some View {
    if !state.running {
      Text(pausedText(state.remaining))
    } else if state.phase == "break" {
      // init(timerInterval: ClosedRange<Date>, pauseTime: Date? = nil, countsDown: Bool = true, showsHours: Bool = true)  (iOS 16.0)
      //   https://developer.apple.com/documentation/swiftui/text/init(timerinterval:pausetime:countsdown:showshours:)
      Text(timerInterval: Date()...max(Date(), state.endsAt), countsDown: true)
    } else {
      // init(_ date: Date, style: Text.DateStyle) with .timer  (iOS 14.0)
      Text(state.endsAt, style: .timer)
    }
  }
}

struct FocusActivityWidget: Widget {
  var body: some WidgetConfiguration {
    // init(for:content:dynamicIsland:)  (iOS 16.1)
    //   https://developer.apple.com/documentation/widgetkit/activityconfiguration
    ActivityConfiguration(for: FocusActivityAttributes.self) { context in
      HStack(alignment: .center, spacing: 12) {
        Image(systemName: context.state.phase == "break" ? "cup.and.saucer.fill" : "timer")
          .font(.title2)
        VStack(alignment: .leading, spacing: 2) {
          Text(context.attributes.subject).font(.headline).lineLimit(1)
          Text(phaseLabel(context.state)).font(.caption).foregroundStyle(.secondary)
        }
        Spacer(minLength: 8)
        FocusCountdown(state: context.state)
          .font(.system(size: 30, weight: .bold, design: .rounded))
          .monospacedDigit()
          .multilineTextAlignment(.trailing)
          .frame(maxWidth: 110, alignment: .trailing)
      }
      .padding(16)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Text(context.attributes.subject).font(.headline).lineLimit(1)
        }
        DynamicIslandExpandedRegion(.trailing) {
          FocusCountdown(state: context.state).monospacedDigit().frame(maxWidth: 80)
        }
        DynamicIslandExpandedRegion(.bottom) {
          Text(phaseLabel(context.state)).font(.caption)
        }
      } compactLeading: {
        Image(systemName: context.state.phase == "break" ? "cup.and.saucer.fill" : "timer")
      } compactTrailing: {
        FocusCountdown(state: context.state).monospacedDigit().frame(maxWidth: 52)
      } minimal: {
        Image(systemName: "timer")
      }
    }
  }
}
