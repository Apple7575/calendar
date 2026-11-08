import WidgetKit
import SwiftUI

// BL-65 (#16). Lock Screen goal widget. The rules here are mirrored in src/lib/goalWidgetView.ts and pinned by
// goalWidgetView.test.ts, because Swift cannot be compiled on the Windows machine this is written on.

private let goalAppGroup = "group.com.newblueday.mycalendar"
private let goalDataKey = "goalWidget"
private let goalLink = URL(string: "calendarapp://goal")

// MARK: - 데이터 (앱의 src/lib/goalWidget.ts가 저장)

struct GoalWidgetWeek: Codable {
  let count: Int
  let target: Int
}

struct GoalWidgetGoal: Codable {
  let title: String
  let why: String?
  let dueDate: String?
  let week: GoalWidgetWeek?
}

/// Only `v` is required so an unknown later shape still decodes and asks to open the app.
struct GoalWidgetData: Codable {
  let v: Int
  let weekStart: String?
  let goal: GoalWidgetGoal?
}

struct GoalWidgetLines {
  let title: String
  let detail: String?
  let why: String?
  let inline: String
}

private func loadGoalData() -> GoalWidgetData? {
  guard let json = UserDefaults(suiteName: goalAppGroup)?.string(forKey: goalDataKey),
        let data = json.data(using: .utf8)
  else { return nil }
  return try? JSONDecoder().decode(GoalWidgetData.self, from: data)
}

private func goalCalendar(_ zone: TimeZone) -> Calendar {
  var calendar = Calendar(identifier: .gregorian)
  calendar.timeZone = zone
  return calendar
}

/// 앱의 `routineDay`와 같다. 04시 전은 전날이다.
private func goalDayKey(_ date: Date) -> String {
  let calendar = goalCalendar(.current)
  let day = calendar.component(.hour, from: date) < 4
    ? (calendar.date(byAdding: .day, value: -1, to: date) ?? date)
    : date
  let parts = calendar.dateComponents([.year, .month, .day], from: day)
  return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
}

/// 1970-01-01부터 센 날 수. 형식이 틀리면 nil.
private func goalDayNumber(_ key: String) -> Int? {
  let parts = key.split(separator: "-").compactMap { Int($0) }
  guard parts.count == 3,
        let utc = TimeZone(identifier: "UTC"),
        let date = goalCalendar(utc).date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
  else { return nil }
  return Int(floor(date.timeIntervalSince1970 / 86_400))
}

/// 그 날이 속한 주의 월요일. 1970-01-01은 목요일이다.
private func goalMondayNumber(_ day: Int) -> Int {
  day - (((day + 3) % 7) + 7) % 7
}

private func goalDueLabel(_ dueDate: String?, today: String) -> String? {
  guard let dueDate = dueDate, let due = goalDayNumber(dueDate), let now = goalDayNumber(today) else { return nil }
  let left = due - now
  if left > 0 { return "D-\(left)" }
  return left == 0 ? "오늘까지" : "날짜 지남"
}

private func goalWeekLabel(_ week: GoalWidgetWeek?, weekStart: String?, today: String) -> String? {
  guard let week = week, let weekStart = weekStart,
        let start = goalDayNumber(weekStart), let now = goalDayNumber(today)
  else { return nil }
  return "이번 주 \(goalMondayNumber(now) == start ? week.count : 0)/\(week.target)일"
}

/// 시계 위 한 줄은 이름이 길면 D-n이 잘려서 10자로 줄인다(Diana 11/9). TS 거울: inlineName.
private func goalInlineName(_ title: String) -> String {
  title.count > 10 ? String(title.prefix(9)) + "…" : title
}

func goalWidgetLines(_ data: GoalWidgetData?, today: String) -> GoalWidgetLines {
  guard let data = data, data.v == 1 else {
    return GoalWidgetLines(title: "앱을 열어 주세요", detail: nil, why: nil, inline: "앱을 열어 주세요")
  }
  guard let goal = data.goal else {
    return GoalWidgetLines(title: "목표를 정해 볼까요?", detail: nil, why: nil, inline: "목표를 정해 볼까요?")
  }
  let due = goalDueLabel(goal.dueDate, today: today)
  let week = goalWeekLabel(goal.week, weekStart: data.weekStart, today: today)
  let parts = [due, week].compactMap { $0 }
  let short = due ?? week
  return GoalWidgetLines(
    title: goal.title,
    detail: parts.isEmpty ? nil : parts.joined(separator: " · "),
    why: goal.why,
    inline: short.map { "\(goalInlineName(goal.title)) · \($0)" } ?? goal.title
  )
}

// MARK: - Timeline

struct GoalEntry: TimelineEntry {
  let date: Date
  let lines: GoalWidgetLines
}

private func goalEntry(_ data: GoalWidgetData?, at date: Date) -> GoalEntry {
  GoalEntry(date: date, lines: goalWidgetLines(data, today: goalDayKey(date)))
}

/// 남은 날과 주가 바뀌는 04시를 앞으로 count번 구한다.
private func goalChangeTimes(after date: Date, count: Int) -> [Date] {
  let calendar = goalCalendar(.current)
  var times: [Date] = []
  var cursor = date
  while times.count < count {
    guard let next = calendar.nextDate(
      after: cursor,
      matching: DateComponents(hour: 4, minute: 0, second: 0),
      matchingPolicy: .nextTime
    ) else { break }
    times.append(next)
    cursor = next
  }
  return times
}

struct GoalProvider: TimelineProvider {
  private let sample = GoalWidgetLines(
    title: "전기기사 합격",
    detail: "D-18 · 이번 주 1/5일",
    why: "합격해서 이직하려고",
    inline: "전기기사 합격 · D-18"
  )

  func placeholder(in context: Context) -> GoalEntry {
    GoalEntry(date: Date(), lines: sample)
  }

  func getSnapshot(in context: Context, completion: @escaping (GoalEntry) -> Void) {
    let now = Date()
    let data = loadGoalData()
    if data == nil && context.isPreview {
      completion(GoalEntry(date: now, lines: sample))
    } else {
      completion(goalEntry(data, at: now))
    }
  }

  /// 앞으로 사흘 치 04시를 미리 넣는다. 앱을 열지 않아도 D-n과 새 주 0일이 바뀐다.
  func getTimeline(in context: Context, completion: @escaping (Timeline<GoalEntry>) -> Void) {
    let now = Date()
    let data = loadGoalData()
    let times = goalChangeTimes(after: now, count: 3)
    let entries = [goalEntry(data, at: now)] + times.map { goalEntry(data, at: $0) }
    let refresh = times.last ?? now.addingTimeInterval(3_600)
    completion(Timeline(entries: entries, policy: .after(refresh)))
  }
}

// MARK: - 뷰

struct GoalWidgetView: View {
  let entry: GoalEntry
  @Environment(\.widgetFamily) var family

  var body: some View {
    Group {
      if family == .accessoryInline {
        Text(entry.lines.inline)
      } else {
        VStack(alignment: .leading, spacing: 0) {
          Text(entry.lines.title)
            .font(.headline)
            .lineLimit(1)
          if let detail = entry.lines.detail {
            Text(detail)
              .font(.caption)
              .lineLimit(1)
          }
          // 이유는 폰을 안 연 사람에게 보이지 않게 잠긴 동안 가린다(Sophie 11/8).
          if let why = entry.lines.why {
            Text(why)
              .font(.caption)
              .foregroundStyle(.secondary)
              .lineLimit(1)
              .privacySensitive()
          }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      }
    }
    .widgetURL(goalLink)
    .containerBackground(for: .widget) { Color.clear }
  }
}

// MARK: - 위젯 정의

struct GoalWidget: Widget {
  let kind: String = "GoalWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: GoalProvider()) { entry in
      GoalWidgetView(entry: entry)
    }
    .configurationDisplayName("목표")
    .description("가장 챙길 목표와 남은 날을 잠금 화면에서 보여줘요.")
    .supportedFamilies([.accessoryRectangular, .accessoryInline])
  }
}
