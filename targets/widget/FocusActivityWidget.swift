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
    var goal: String?
    var doneGoal: String?
  }
  var subject: String
}

private func phaseLabel(_ state: FocusActivityAttributes.ContentState, stale: Bool) -> String {
  if !state.running { return "일시정지" }
  if state.phase == "break" { return "쉬는 중" }
  // Past the goal (staleDate = endsAt, set by the module for a running focus only). The stage just reached, like the
  // app ("10분 달성"); no stage words (a plain timer, or a time adjustment) says only that the time has passed (Felix B).
  if stale { return "\(state.doneGoal ?? "목표 시간 지남") · 계속 집중 중" }
  // The same words as the big timer (#34), e.g. "다음 10분까지". Empty for plain timers.
  if let goal = state.goal, !goal.isEmpty { return "집중 중 · \(goal)" }
  return "집중 중"
}

/// Paused: the seconds the app clock shows. Below 0 the goal has passed and the app shows +m:ss, so does the card.
private func pausedText(_ seconds: Int) -> String {
  let value = abs(seconds)
  return (seconds < 0 ? "+" : "") + String(format: "%d:%02d", value / 60, value % 60)
}

/// Rest stops at 0:00. Focus may run past its target, so it counts on past the end (Text style .timer counts up after the date).
struct FocusCountdown: View {
  let state: FocusActivityAttributes.ContentState
  var stale: Bool = false

  var body: some View {
    if !state.running {
      Text(pausedText(state.remaining)).foregroundStyle(.secondary)
    } else if state.phase == "break" {
      // init(timerInterval: ClosedRange<Date>, pauseTime: Date? = nil, countsDown: Bool = true, showsHours: Bool = true)  (iOS 16.0)
      //   https://developer.apple.com/documentation/swiftui/text/init(timerinterval:pausetime:countsdown:showshours:)
      Text(timerInterval: Date()...max(Date(), state.endsAt), countsDown: true)
    } else if stale {
      // Text + Text concatenation (iOS 13.0): "+" before the count-up, like the app's +m:ss.
      Text("+") + Text(state.endsAt, style: .timer)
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
          Text(phaseLabel(context.state, stale: context.isStale)).font(.caption).foregroundStyle(.secondary)
        }
        Spacer(minLength: 8)
        // ActivityViewContext.isStale (iOS 16.2) is true once staleDate has passed.
        //   https://developer.apple.com/documentation/widgetkit/activityviewcontext/isstale
        FocusCountdown(state: context.state, stale: context.isStale)
          .font(.system(size: 30, weight: .bold, design: .rounded))
          .monospacedDigit()
          .lineLimit(1)
          .minimumScaleFactor(0.7)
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
          FocusCountdown(state: context.state, stale: context.isStale).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: 80)
        }
        DynamicIslandExpandedRegion(.bottom) {
          Text(phaseLabel(context.state, stale: context.isStale)).font(.caption)
        }
      } compactLeading: {
        Image(systemName: context.state.phase == "break" ? "cup.and.saucer.fill" : "timer")
      } compactTrailing: {
        FocusCountdown(state: context.state, stale: context.isStale).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: 52)
      } minimal: {
        Image(systemName: "timer")
      }
    }
  }
}
