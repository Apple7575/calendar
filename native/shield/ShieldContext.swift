import Foundation

/// No writer, token, ledger or private goal text is exposed to the shield.
enum ShieldContext {
  static let manualOpen = "알림이 보이지 않으면 홈에서 루틴 친구들을 열어 주세요."

  static func hasGoal(defaults: UserDefaults? = UserDefaults(suiteName: "__APP_GROUP__")) -> Bool {
    guard let json = defaults?.string(forKey: "goalWidget"),
          json.utf8.count <= 16_384,
          let bytes = json.data(using: .utf8),
          let object = try? JSONSerialization.jsonObject(with: bytes) as? [String: Any],
          object["v"] as? Int == 1,
          let goal = object["goal"] as? [String: Any],
          let title = goal["title"] as? String else { return false }
    return !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
  }

  enum OpeningMode { case direct, notification, unavailable }
  static func subtitle(_ mode: OpeningMode) -> String {
    switch mode {
    case .direct: return "루틴 친구들에서\n다음 할 일을 확인해요."
    case .notification: return "열기 안내 알림을 보내 드려요.\n안 오면 홈에서 직접 열어 주세요."
    case .unavailable: return "알림을 보낼 수 없어요.\n홈에서 루틴 친구들을 열어 주세요."
    }
  }
  static func primaryLabel(_ mode: OpeningMode) -> String {
    switch mode {
    case .direct: return "루틴 친구들 열기"
    case .notification: return "열기 안내 받기"
    case .unavailable: return "확인하고 종료"
    }
  }
}
