// Shared with the monitor extension by scripts/sync-screen-time.js.
import Foundation
import Darwin
import FamilyControls
import ManagedSettings
import DeviceActivity

/// One stretch with the reward apps unlocked. Epoch seconds. No end means it is still open.
struct PlayInterval: Codable {
  var s: Double
  var e: Double? = nil
  var emergency: Bool? = nil
}

/// What an emergency unlock really did, so the app can charge for it even if it died right after asking.
struct EmergencyEntry: Codable {
  var id: String
  var at: Double
  var until: Double
  var minutes: Int
  var penalty: Int
}

@available(iOS 16.0, *)
struct ScreenTimeState: Codable {
  var day = ScreenTimeStorage.dayKey()
  var enabled = false
  var selection = FamilyActivitySelection()
  var session: String? = nil
  var granted = 0
  var consumed = 0
  var monitoringBaseConsumed: Int? = nil
  var morningComplete = false
  var priorityStartDay: String? = nil
  var priorityComplete: Bool? = nil
  var rewardMode: Bool? = nil
  var usingRewards: Bool? = nil
  var focusUntil: Double? = nil
  var emergencyUntil: Double? = nil
  var emergencyLog: [EmergencyEntry]? = nil
  var paid: [String: Int]? = nil
  var penalty: Int? = nil
  var eveningPolicyFrom: String? = nil
  var eveningComplete: Bool? = nil
  var eveningPenaltyByDay: [String: Int]? = nil
  var debtIn: Int? = nil
  var playLog: [PlayInterval]? = nil
  var playLogSince: Double? = nil
  var consumedByDay: [String: Int]? = nil
  /// 오늘의 영상: minutes watched inside the app today. Kept apart from consumed, which capConsumedToOpenUse caps to
  /// minutes the shield was open. Taken from the balance and from what the day carries over.
  var videoUse: Int? = nil
  var videoUseByDay: [String: Int]? = nil
  /// 1 once the one-time repair of the debt carried in from the day before has run (11/8, build 55).
  var openUseRepair: Int? = nil
  /// Routine day from which the carry in follows the 11/15 rule (use never makes a carry): the day this build first ran,
  /// set by its first rollover or by the one-time repair of the carry an older build worked out, whichever comes first.
  var noUseDebtSince: String? = nil
  /// BL-55 (decision #49): with reward use on, the apps stay shielded until a pass from the in-app gate.
  var useGate: Bool? = nil
  /// BL-55: the pass lasts until consumed reaches this many minutes. Cleared whenever reward use is off and at 04:00.
  var passUntil: Int? = nil
  /// BL-59 (decision #51): a rest earned by study ends at this time (epoch seconds). Until then the gate does not shield.
  var restUntil: Double? = nil
  /// 씻기 중 유튜브 (11/19): apps and sites left open while the evening wash step runs. Picked apart from selection.
  var washAllow: FamilyActivitySelection? = nil
  /// The wash window ends at this time (epoch seconds). Free: it never takes from the balance.
  var washUntil: Double? = nil
  /// Routine day the wash window was last opened on. Once per routine day.
  var washUsedDay: String? = nil
  var lastEvent = "아직 테스트하지 않았어요."
  var lastEventAt: Double = Date().timeIntervalSince1970
}

@available(iOS 16.0, *)
enum ScreenTimeStorage {
  static let group = "group.com.newblueday.mycalendar"
  static let dailyActivity = "routine.daily"
  static let productionActivity = "routine.production.v2"
  static let sleepActivity = "routine.sleep"
  static let eveningActivity = "routine.evening-check"
  static let eveningPenaltyMinutes = 10
  static let emergencyActivity = "routine.emergency"
  /// BL-60: a one-off schedule that ends just after a rest earned by study, so the gate shields again on time.
  static let restActivity = "routine.rest"
  /// 씻기 중 유튜브: a one-off schedule that ends just after the wash window, so the apps are shielded again on time.
  static let washActivity = "routine.wash"
  /// The longest wash window, in minutes.
  static let washMaxMinutes = 20
  static let emergencyLogLimit = 20
  static let store = ManagedSettingsStore(named: .init("routine.screen-time"))
  /// Kept small because the extension reads this file on every callback. The app copies rows out on each status.
  static let playLogLimit = 200
  static let consumedDayLimit = 60

  static func dayKey(_ date: Date = Date()) -> String {
    let calendar = Calendar.current
    let day = calendar.component(.hour, from: date) < 4
      ? calendar.date(byAdding: .day, value: -1, to: date)! : date
    let c = calendar.dateComponents([.year, .month, .day], from: day)
    return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
  }

  // File locking and atomic writes serialize the app and extension. A single
  // Codable file also prevents observing partially updated session fields.
  static func update<T>(_ body: (inout ScreenTimeState) throws -> T) throws -> T {
    guard let directory = FileManager.default.containerURL(
      forSecurityApplicationGroupIdentifier: group
    ) else { throw failure("공유 저장소에 접근할 수 없어요. App Group 서명을 확인해 주세요.") }
    let lockURL = directory.appendingPathComponent("routine-screen-time.lock")
    let fd = open(lockURL.path, O_CREAT | O_RDWR, S_IRUSR | S_IWUSR)
    guard fd >= 0 else { throw failure("스크린타임 저장소를 열지 못했어요.") }
    defer { close(fd) }
    guard flock(fd, LOCK_EX) == 0 else { throw failure("스크린타임 저장소를 잠그지 못했어요.") }
    defer { flock(fd, LOCK_UN) }
    let url = directory.appendingPathComponent("routine-screen-time.json")
    var state: ScreenTimeState
    if FileManager.default.fileExists(atPath: url.path) {
      state = try JSONDecoder().decode(ScreenTimeState.self, from: Data(contentsOf: url))
    } else {
      state = ScreenTimeState()
    }
    // Lead's rule (11/8): only use while the app had the apps open counts. Capped before the day closes, so the debt below
    // is worked out from the capped figure.
    capConsumedToOpenUse(&state)
    settleEveningPenalty(&state)
    if state.day != dayKey() {
      // The carry into the new day is worked out by this build, so the new rule starts there (unless it started earlier).
      if state.noUseDebtSince == nil { state.noUseDebtSince = dayKey() }
      // What the day could not cover moves to the next day, up to 60 minutes. Skipped days roll over once.
      // Lead's rule (11/15): use never makes a carry. At 0 the shield closes the apps, so use past what the day had
      // left is a counting error; only penalties, the earlier carry and in-app video can leave a shortfall.
      if state.rewardMode == true {
        let total = (state.paid ?? [:]).values.reduce(0, +)
        let penalty = totalPenalty(state)
        let usedForDebt = min(state.consumed, max(0, total - penalty - (state.debtIn ?? 0) - (state.videoUse ?? 0)))
        state.debtIn = min(60, max(0, penalty + (state.debtIn ?? 0) + usedForDebt + (state.videoUse ?? 0) - total))
        state.penalty = nil
        // Display only: a copy for the daily record, read by nothing above.
        var used = state.consumedByDay ?? [:]
        used[state.day] = state.consumed
        for key in used.keys.sorted().dropLast(consumedDayLimit) { used[key] = nil }
        state.consumedByDay = used
        var video = state.videoUseByDay ?? [:]
        if (state.videoUse ?? 0) > 0 { video[state.day] = state.videoUse ?? 0 }
        for key in video.keys.sorted().dropLast(consumedDayLimit) { video[key] = nil }
        state.videoUseByDay = video
      }
      state.day = dayKey()
      state.session = state.rewardMode == true ? "\(productionActivity).\(state.day)" : nil
      state.granted = 0
      state.consumed = 0
      state.monitoringBaseConsumed = 0
      state.morningComplete = false
      state.priorityComplete = false
      state.paid = [:]
      state.usingRewards = false
      state.passUntil = nil
      state.videoUse = nil
      state.eveningComplete = nil
      mark(&state, "새벽 4시 초기화 · 아침 루틴 대기")
    }
    if state.rewardMode == true && !(state.session?.hasPrefix("\(productionActivity).\(state.day)") ?? false) {
      state.session = "\(productionActivity).\(state.day).\(UUID().uuidString)"
    }
    repairDebtFromClosedApps(&state)
    repairDebtFromUse(&state)
    dropExhaustedUse(&state)
    let result = try body(&state)
    dropExhaustedUse(&state)
    // BL-55: a pass belongs to one stretch of reward use; turning use off (by hand, focus, the balance) ends it.
    if state.usingRewards != true { state.passUntil = nil }
    recordPlay(&state)
    capConsumedToOpenUse(&state)
    try JSONEncoder().encode(state).write(to: url, options: .atomic)
    return result
  }

  /// 04:00 of a routine day, epoch seconds. nil for a malformed key.
  static func dayStart(_ day: String) -> Double? {
    let parts = day.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3, let date = Calendar.current.date(from: DateComponents(
      year: parts[0], month: parts[1], day: parts[2], hour: 4)) else { return nil }
    return date.timeIntervalSince1970
  }

  /// Minutes the app itself had the restricted apps open for reward use on that day, from the play log, rounded up with
  /// one minute to spare for usage iOS reports a little late. An emergency unlock is not counted: it costs its own penalty
  /// and does not take from the balance (lead's decision #39 A). nil when the log does not cover the whole day, so an
  /// unknown day is never charged less or more by guessing.
  static func openMinutes(_ state: ScreenTimeState, day: String, now: Double = Date().timeIntervalSince1970) -> Int? {
    guard let start = dayStart(day), let since = state.playLogSince, since <= start else { return nil }
    let end = min(now, start + 86_400)
    let seconds = (state.playLog ?? []).reduce(0.0) { sum, row in
      if row.emergency == true { return sum }
      return sum + max(0.0, min(row.e ?? end, end) - max(row.s, start))
    }
    return seconds > 0 ? Int((seconds / 60).rounded(.up)) + 1 : 0
  }

  /// Lead's rule (11/8, after the Screen Time permission was switched off and on): use of the restricted apps while the
  /// app had not opened them (the shield was not in force, e.g. permission off) is not taken from the balance.
  /// The base moves down by the same amount, so the next usage event (a running total for the session) carries on from
  /// the capped figure instead of jumping back.
  static func capConsumedToOpenUse(_ state: inout ScreenTimeState, now: Double = Date().timeIntervalSince1970) {
    guard state.enabled, state.rewardMode == true, state.consumed > 0,
          let open = openMinutes(state, day: state.day, now: now), state.consumed > open else { return }
    let excess = state.consumed - open
    state.consumed = open
    state.monitoringBaseConsumed = (state.monitoringBaseConsumed ?? 0) - excess
    mark(&state, "앱이 열어 주지 않은 동안의 사용 \(excess)분 제외")
  }

  /// One time (build 55): the debt carried in this morning was worked out from yesterday's uncapped figure. Takes off the
  /// part that came from use the app had not opened, only when the play log covers yesterday. Never adds debt.
  static func repairDebtFromClosedApps(_ state: inout ScreenTimeState, now: Double = Date().timeIntervalSince1970) {
    guard state.openUseRepair == nil else { return }
    state.openUseRepair = 1
    guard state.enabled, state.rewardMode == true, let debt = state.debtIn, debt > 0,
          let start = dayStart(state.day) else { return }
    let yesterday = dayKey(Date(timeIntervalSince1970: start - 3_600))
    guard let used = state.consumedByDay?[yesterday], let open = openMinutes(state, day: yesterday, now: now),
          used > open else { return }
    let excess = used - open
    state.debtIn = max(0, debt - excess)
    // The balance shows the smaller debt at once, not only after the next syncRewards (Felix review).
    state.granted = netGranted(state)
    state.consumedByDay?[yesterday] = open
    mark(&state, "어제 앱이 열어 주지 않은 사용 \(excess)분 · 넘어온 빚 \(debt)→\(state.debtIn ?? 0)분")
  }

  /// One time (11/15 rule): an older build carried today's debt with all of yesterday's use in it. The day's other
  /// inputs (paid, penalty, the earlier carry) are cleared at 04:00, but below 60 the old carry was exactly
  /// X + used (X = penalty + earlier carry + video − paid), so the new carry max(0, X) is max(0, debt − used).
  /// At 60 the old sum may have been cut, so X is unknown and the debt is left alone. Only lowers, never raises.
  /// Only the carry into the day this build first runs, and only with the record of exactly the day before it.
  static func repairDebtFromUse(_ state: inout ScreenTimeState) {
    guard state.noUseDebtSince == nil else { return }
    state.noUseDebtSince = state.day
    guard state.enabled, state.rewardMode == true, let debt = state.debtIn, debt > 0, debt < 60,
          let start = dayStart(state.day) else { return }
    let yesterday = dayKey(Date(timeIntervalSince1970: start - 3_600))
    guard let used = state.consumedByDay?[yesterday], used > 0 else { return }
    let next = max(0, debt - used)
    guard next < debt else { return }
    state.debtIn = next
    state.granted = netGranted(state)
    mark(&state, "어제 쓴 시간 \(used)분은 다음 날로 넘기지 않아요 · 넘어온 빚 \(debt)→\(next)분")
  }

  /// Use ends with the balance, so a later refill waits for the user instead of reopening apps. Runs before a write
  /// so a refill cannot hide an empty balance, and after it so the extension's usage callback ends use with the app closed.
  static func dropExhaustedUse(_ state: inout ScreenTimeState) {
    if state.rewardMode == true && state.usingRewards == true && state.consumed >= state.granted {
      state.usingRewards = false
    }
  }

  /// Reads the lock state and never feeds it, but it is not display only any more: capConsumedToOpenUse and
  /// repairDebtFromClosedApps take the balance and the carried debt from this log (11/8, Felix review). Runs on every write,
  /// so balance, penalty, sleep and 04:00 endings are all caught here, including those handled by the extension with the app closed.
  static func recordPlay(_ state: inout ScreenTimeState, now: Date = Date()) {
    let time = now.timeIntervalSince1970
    let connected = state.enabled && state.rewardMode == true
    let emergency = connected && emergencyOpen(state, at: time)
    let open = connected && (state.usingRewards == true || emergency) && !locked(state)
    var log = state.playLog ?? []
    if let last = log.last, last.e == nil {
      if !open {
        // The sleep lock can be noticed late. Use cannot run past it, whenever this write happens.
        var end = min(time, playCutoff(after: last.s))
        // An emergency unlock ends at its own time, whenever this write happens.
        if last.emergency == true, let until = state.emergencyUntil { end = min(end, until) }
        if end > last.s { log[log.count - 1].e = end } else { log.removeLast() }
      } else if (last.emergency == true) != emergency {
        // BL-43: still open, but the reason changed (an emergency unlock ran out while reward use was on, or the other way).
        // Close the stretch where the reason changed and start a new one, so reward use is never filed as an emergency
        // unlock (it would be left out of the balance, decision #39 A) and an emergency unlock never as reward use.
        var cut = time
        if last.emergency == true, let until = state.emergencyUntil { cut = min(cut, max(last.s, until)) }
        if cut > last.s { log[log.count - 1].e = cut } else { log.removeLast() }
        // If the write at the end of the unlock came late or not at all and this write is the one that turned reward use
        // on, the minutes between the unlock's end and now were not opened for reward use. More than 2 minutes late, the
        // new stretch starts now, so that gap is never charged to the lead (Paul, Felix review).
        let start: Double = (last.emergency == true && !emergency && time - cut > 120) ? time : cut
        log.append(PlayInterval(s: start, emergency: emergency ? true : nil))
      }
    } else if open {
      log.append(PlayInterval(s: time, emergency: emergency ? true : nil))
    }
    // A day without a connection is unknown, not zero, so the record restarts on reconnecting.
    var since = connected ? (state.playLogSince ?? time) : nil
    if log.count > playLogLimit {
      let dropped = log.count - playLogLimit
      if let end = log[dropped - 1].e, let start = since { since = max(start, end) }
      log.removeFirst(dropped)
    }
    state.playLogSince = since
    if state.playLog != nil || !log.isEmpty { state.playLog = log }
  }

  private static func playCutoff(after start: Double) -> Double {
    let date = Date(timeIntervalSince1970: start)
    guard let cutoff = Calendar.current.date(bySettingHour: 21, minute: 0, second: 0, of: date) else { return .infinity }
    if cutoff > date { return cutoff.timeIntervalSince1970 }
    return (Calendar.current.date(byAdding: .day, value: 1, to: cutoff) ?? cutoff).timeIntervalSince1970
  }

  static func netGranted(_ state: ScreenTimeState) -> Int {
    max(0, (state.paid ?? [:]).values.reduce(0, +) - totalPenalty(state) - (state.debtIn ?? 0) - (state.videoUse ?? 0))
  }

  static func totalPenalty(_ state: ScreenTimeState) -> Int {
    (state.penalty ?? 0) + (state.eveningPenaltyByDay?[state.day] ?? 0)
  }

  static func eveningDeadline(_ day: String) -> Date? {
    guard let start = dayStart(day) else { return nil }
    return Calendar.current.date(bySettingHour: 23, minute: 0, second: 0, of: Date(timeIntervalSince1970: start))
  }

  static func activateEveningPolicy(_ state: inout ScreenTimeState, now: Date = Date()) {
    guard state.eveningPolicyFrom == nil, let deadline = eveningDeadline(state.day) else { return }
    if now < deadline { state.eveningPolicyFrom = state.day }
    else if let next = Calendar.current.date(byAdding: .day, value: 1, to: deadline) {
      state.eveningPolicyFrom = dayKey(next)
    }
  }

  static func settleEveningPenalty(_ state: inout ScreenTimeState, now: Date = Date()) {
    guard state.enabled, state.rewardMode == true, let from = state.eveningPolicyFrom, state.day >= from,
          let deadline = eveningDeadline(state.day), now >= deadline, state.eveningComplete != true,
          state.eveningPenaltyByDay?[state.day] == nil else { return }
    var receipts = state.eveningPenaltyByDay ?? [:]
    receipts[state.day] = eveningPenaltyMinutes
    for key in receipts.keys.sorted().dropLast(consumedDayLimit) { receipts[key] = nil }
    state.eveningPenaltyByDay = receipts
    state.granted = netGranted(state)
    mark(&state, "저녁 루틴 미완료 · 벌점 \(eveningPenaltyMinutes)분")
  }

  static func mark(_ state: inout ScreenTimeState, _ message: String) {
    state.lastEvent = message
    state.lastEventAt = Date().timeIntervalSince1970
  }

  @available(iOS 17.4, *)
  static func ensureProductionMonitoring(_ state: inout ScreenTimeState) throws {
    guard state.enabled, state.rewardMode == true else { return }
    let center = DeviceActivityCenter()
    let sleep = DeviceActivityName(sleepActivity)
    if !center.activities.contains(sleep) {
      try center.startMonitoring(sleep, during: DeviceActivitySchedule(
        intervalStart: DateComponents(hour: 21), intervalEnd: DateComponents(hour: 4, minute: 30), repeats: true))
    }
    let evening = DeviceActivityName(eveningActivity)
    if state.eveningPolicyFrom != nil && !center.activities.contains(evening) {
      try center.startMonitoring(evening, during: DeviceActivitySchedule(
        intervalStart: DateComponents(hour: 23), intervalEnd: DateComponents(hour: 4), repeats: true))
    }
    // Rotate bounded event batches so arbitrarily large earned balances keep counting.
    if state.consumed - (state.monitoringBaseConsumed ?? 0) >= 120 {
      state.session = "\(productionActivity).\(state.day).\(UUID().uuidString)"
    }
    let name = DeviceActivityName(state.session ?? "\(productionActivity).\(state.day)")
    guard !center.activities.contains(name) else { return }
    let old = center.activities.filter { $0.rawValue.hasPrefix("routine.production.") }
    if !old.isEmpty { center.stopMonitoring(old) }
    let parts = state.day.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3,
      let start = Calendar.current.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: 4)),
      let end = Calendar.current.date(byAdding: .day, value: 1, to: start) else {
      throw failure("하루 시작 시각을 확인하지 못했어요.")
    }
    let components: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
    let schedule = DeviceActivitySchedule(
      intervalStart: Calendar.current.dateComponents(components, from: start),
      intervalEnd: Calendar.current.dateComponents(components, from: end), repeats: false)
    var events: [DeviceActivityEvent.Name: DeviceActivityEvent] = [:]
    for minute in 1...120 {
      events[.init(String(minute))] = DeviceActivityEvent(
        applications: state.selection.applicationTokens, categories: state.selection.categoryTokens,
        webDomains: state.selection.webDomainTokens, threshold: DateComponents(minute: minute), includesPastActivity: false)
    }
    try center.startMonitoring(name, during: schedule, events: events)
    // New monitoring starts from now. Preserve usage already recorded by the old build.
    state.monitoringBaseConsumed = state.consumed
  }

  static func sleepLocked(_ state: ScreenTimeState, at date: Date = Date()) -> Bool {
    guard state.rewardMode == true else { return false }
    let components = Calendar.current.dateComponents([.hour, .minute], from: date)
    let minute = (components.hour ?? 0) * 60 + (components.minute ?? 0)
    return minute >= 21 * 60 || minute < 4 * 60 + 30
  }
  /// Judged by the clock on every read, so nothing has to fire for it to end. An end further off than the unlock's own
  /// length means the clock was moved, and counts as over.
  static func emergencyOpen(_ state: ScreenTimeState, at time: Double = Date().timeIntervalSince1970) -> Bool {
    guard state.rewardMode == true, let until = state.emergencyUntil else { return false }
    let now = time
    let allowed = Double((state.emergencyLog?.last?.minutes ?? 15) * 60 + 120)
    return until > now && until - now <= allowed
  }
  /// 씻기 중 유튜브: judged by the clock on every read, like the emergency unlock. An end further off than the longest
  /// window means the clock was moved, and counts as over.
  static func washOpen(_ state: ScreenTimeState, at time: Double = Date().timeIntervalSince1970) -> Bool {
    guard state.enabled, state.rewardMode == true, let until = state.washUntil else { return false }
    return until > time && until - time <= Double(washMaxMinutes * 60 + 120)
  }
  /// Usage iOS reports during the wash window, or up to 2 minutes after it (reports come a little late), is free while
  /// reward use is off. The monitor moves the base down instead of raising consumed.
  static func washFree(_ state: ScreenTimeState, at time: Double = Date().timeIntervalSince1970) -> Bool {
    guard state.enabled, state.rewardMode == true, state.usingRewards != true, let until = state.washUntil else { return false }
    return until + 120 > time && until - time <= Double(washMaxMinutes * 60 + 120)
  }
  static func washAllowConfigured(_ state: ScreenTimeState) -> Bool {
    guard let allow = state.washAllow else { return false }
    return !allow.applicationTokens.isEmpty || !allow.webDomainTokens.isEmpty
  }
  static func locked(_ state: ScreenTimeState) -> Bool {
    guard state.enabled else { return false }
    // Study keeps its lock whatever else is true. An emergency unlock passes every other condition.
    if state.rewardMode == true && (state.focusUntil ?? 0) > Date().timeIntervalSince1970 { return true }
    if emergencyOpen(state) { return false }
    return !state.morningComplete || (priorityRequired(state) && state.priorityComplete != true) || state.consumed >= state.granted || sleepLocked(state)
      || (state.rewardMode == true && (state.usingRewards != true || (state.focusUntil ?? 0) > Date().timeIntervalSince1970))
      || gateClosed(state)
  }
  /// BL-55: with the gate on, reward use opens the apps only while a pass lasts (consumed below passUntil).
  /// The usage events that already count consumed shield the apps again when the pass is used up.
  static func gateClosed(_ state: ScreenTimeState) -> Bool {
    guard state.rewardMode == true, state.useGate == true else { return false }
    // BL-59 (decision #51): a rest earned by study opens without the gate. After it ends the gate is back.
    // BL-60 (Sophie): an end further off than the longest rest (1 hour, setRestWindow) means the clock was moved back.
    if let rest = state.restUntil, rest > Date().timeIntervalSince1970, rest - Date().timeIntervalSince1970 <= 3_720 { return false }
    guard let until = state.passUntil else { return true }
    return state.consumed >= until
  }
  static func priorityRequired(_ state: ScreenTimeState) -> Bool {
    guard state.rewardMode == true, let start = state.priorityStartDay, !start.isEmpty else { return false }
    return state.day >= start
  }
  static func apply(_ state: ScreenTimeState) {
    let isLocked = locked(state)
    // 씻기 중 유튜브: during the wash window everything stays shielded except the allowed apps and sites, also in the
    // sleep lock. Study keeps its full lock.
    let studying = state.rewardMode == true && (state.focusUntil ?? 0) > Date().timeIntervalSince1970
    let allow = washOpen(state) && !studying ? state.washAllow : nil
    let allowApps = allow?.applicationTokens ?? []
    let allowSites = allow?.webDomainTokens ?? []
    let apps = state.selection.applicationTokens.subtracting(allowApps)
    let sites = state.selection.webDomainTokens.subtracting(allowSites)
    store.shield.applications = isLocked && !apps.isEmpty ? apps : nil
    store.shield.applicationCategories = isLocked && !state.selection.categoryTokens.isEmpty
      ? .specific(state.selection.categoryTokens, except: allowApps) : nil
    store.shield.webDomains = isLocked && !sites.isEmpty ? sites : nil
    store.shield.webDomainCategories = isLocked && !state.selection.categoryTokens.isEmpty
      ? .specific(state.selection.categoryTokens, except: allowSites) : nil
  }

  static func snapshot(_ state: ScreenTimeState) -> [String: Any] {
    [
      "day": state.day,
      "enabled": state.enabled,
      "selectedApps": state.selection.applicationTokens.count,
      "selectedCategories": state.selection.categoryTokens.count,
      "selectedWebsites": state.selection.webDomainTokens.count,
      "grantedMinutes": state.granted,
      "consumedMinutes": state.consumed,
      "morningComplete": state.morningComplete,
      "supportsPriorityGate": true,
      "priorityRequired": priorityRequired(state),
      "priorityComplete": state.priorityComplete == true,
      "rewardMode": state.rewardMode == true,
      "locked": locked(state),
      "policyVersion": 2,
      "supportsStudyUndo": true,
      "supportsOrderBonus": true,
      "supportsFreeStudyRewards": true,
      "supportsHandwritingRewards": true,
      "supportsMinuteHandwriting": true,
      "supportsSpeakingRewards": true,
      "supportsContentRewards": true,
      "supportsPromiseRewards": true,
      "supportsEmergencyUnlock": true,
      "emergencyUntil": emergencyOpen(state) ? (state.emergencyUntil ?? 0) * 1000 : 0,
      "emergencyLog": (state.emergencyLog ?? []).map { row -> [String: Any] in
        ["id": row.id, "at": row.at * 1000, "until": row.until * 1000, "minutes": row.minutes, "penalty": row.penalty]
      },
      "supportsExtendedMorningRewards": true,
      "supportsEveningRoutinePenalty": true,
      "eveningPenaltyFrom": state.eveningPolicyFrom ?? "",
      "eveningPenaltyByDay": state.eveningPenaltyByDay ?? [:],
      "penaltyMinutes": totalPenalty(state),
      "debtMinutes": state.debtIn ?? 0,
      "noUseDebtSince": state.noUseDebtSince ?? "",
      "supportsPlayLog": true,
      "consumedByDay": state.consumedByDay ?? [:],
      "supportsVideoUse": true,
      "videoUseMinutes": state.videoUse ?? 0,
      "videoUseByDay": state.videoUseByDay ?? [:],
      "playLogSince": (state.playLogSince ?? 0) * 1000,
      "playLog": (state.playLog ?? []).map { row -> [String: Any] in
        var item: [String: Any] = ["start": row.s * 1000]
        if let end = row.e { item["end"] = end * 1000 }
        if row.emergency == true { item["emergency"] = true }
        return item
      },
      "supportsProgressiveWordRewards": true,
      "sleepLocked": sleepLocked(state),
      "usingRewards": state.usingRewards == true,
      "supportsUseGate": true,
      "supportsRestWindow": true,
      "useGate": state.useGate == true,
      "passMinutesLeft": state.useGate == true && !gateClosed(state) ? max(0, (state.passUntil ?? 0) - state.consumed) : 0,
      "focusUntil": (state.focusUntil ?? 0) * 1000,
      "supportsWashWindow": true,
      "washUntil": washOpen(state) ? (state.washUntil ?? 0) * 1000 : 0,
      "washUsedToday": state.washUsedDay == state.day,
      "washAllowConfigured": washAllowConfigured(state),
      "washAllowApps": state.washAllow?.applicationTokens.count ?? 0,
      "washAllowWebsites": state.washAllow?.webDomainTokens.count ?? 0,
      "lastEvent": state.lastEvent,
      "lastEventAt": state.lastEventAt * 1000
    ]
  }

  static func failure(_ message: String) -> NSError {
    NSError(domain: "RoutineScreenTime", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
  }
}
