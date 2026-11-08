import ActivityKit
import SwiftUI
import WidgetKit

// BL-97 (#59, Diana's A). The running routine step on the Lock Screen, in the same layout and sizes as FocusActivityWidget.
// No colour and no buttons; tapping opens the routine. The system counts from endsAt, so nothing runs in the background.
// RoutineStepActivityAttributes must stay identical to the copy in RoutineLiveActivityModule.swift (routineStepActivity.test.ts).
// A separate type from FocusActivityAttributes so the two sync paths never end each other's cards.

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

/// TS mirror: routineStepLine in src/lib/routineStepActivity.ts.
private func routineStepLine(_ state: RoutineStepActivityAttributes.ContentState, stale: Bool) -> String {
  let next = state.next.map { "다음: \($0)" }
  if !state.running { return "일시정지 · " + (next ?? "마지막 단계") }
  if stale { return "시간 지남 · 마쳤으면 앱에서" }
  return next ?? "마지막 단계 · 다음 없음"
}

private func routinePausedText(_ seconds: Int) -> String {
  let value = abs(seconds)
  return (seconds < 0 ? "+" : "") + String(format: "%d:%02d", value / 60, value % 60)
}

private func routineSlotIcon(_ slot: String) -> String {
  slot == "morning" ? "sunrise.fill" : "moon.fill"
}

private func routineLink(_ slot: String) -> URL? {
  URL(string: "calendarapp://routine?slot=\(slot)")
}

/// Text style .timer counts down to endsAt and then up, so past the step's time it only needs the "+".
struct RoutineStepCountdown: View {
  let state: RoutineStepActivityAttributes.ContentState
  var stale: Bool = false

  var body: some View {
    if !state.running {
      Text(routinePausedText(state.remaining)).foregroundStyle(.secondary)
    } else if stale {
      Text("+") + Text(state.endsAt, style: .timer)
    } else {
      Text(state.endsAt, style: .timer)
    }
  }
}

struct RoutineStepActivityWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: RoutineStepActivityAttributes.self) { context in
      HStack(alignment: .center, spacing: 12) {
        Image(systemName: routineSlotIcon(context.attributes.slot))
          .font(.title2)
        VStack(alignment: .leading, spacing: 2) {
          Text(context.state.step).font(.headline).lineLimit(1)
          Text(routineStepLine(context.state, stale: context.isStale)).font(.caption).foregroundStyle(.secondary).lineLimit(1)
        }
        Spacer(minLength: 8)
        RoutineStepCountdown(state: context.state, stale: context.isStale)
          .font(.system(size: 30, weight: .bold, design: .rounded))
          .monospacedDigit()
          .lineLimit(1)
          .minimumScaleFactor(0.7)
          .multilineTextAlignment(.trailing)
          .frame(maxWidth: 110, alignment: .trailing)
      }
      .padding(16)
      .widgetURL(routineLink(context.attributes.slot))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Text(context.state.step).font(.headline).lineLimit(1)
        }
        DynamicIslandExpandedRegion(.trailing) {
          RoutineStepCountdown(state: context.state, stale: context.isStale).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: 80)
        }
        DynamicIslandExpandedRegion(.bottom) {
          Text(routineStepLine(context.state, stale: context.isStale)).font(.caption)
        }
      } compactLeading: {
        Image(systemName: routineSlotIcon(context.attributes.slot))
      } compactTrailing: {
        RoutineStepCountdown(state: context.state, stale: context.isStale).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: 52)
      } minimal: {
        Image(systemName: routineSlotIcon(context.attributes.slot))
      }
      .widgetURL(routineLink(context.attributes.slot))
    }
  }
}
