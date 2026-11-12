import Foundation
import ManagedSettings
import UserNotifications

/// Handles late settings/add callbacks and a nonresponding notification service exactly once.
final class ShieldResponseOnce: @unchecked Sendable {
  private let lock = NSLock()
  private var completion: ((ShieldActionResponse) -> Void)?
  init(_ completion: @escaping (ShieldActionResponse) -> Void) { self.completion = completion }
  var pending: Bool { lock.lock(); defer { lock.unlock() }; return completion != nil }
  func finish(_ response: ShieldActionResponse) {
    lock.lock(); let callback = completion; completion = nil; lock.unlock()
    callback?(response)
  }
}

final class RoutineShieldAction: ShieldActionDelegate {
  private func respond(_ action: ShieldAction, completion: @escaping (ShieldActionResponse) -> Void) {
    let reply = ShieldResponseOnce(completion)
    guard case .primaryButtonPressed = action else { reply.finish(.close); return }
    // Requires iOS 26.5 SDK at compile time; runtime availability alone cannot fix an older SDK.
    if #available(iOS 26.5, *) { reply.finish(.openParentalControlsApp); return }
    let center = UNUserNotificationCenter.current()
    // No requestAuthorization, no route payload, no token/ledger/pending-intent writes.
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { reply.finish(.close) }
    center.getNotificationSettings { notificationSettings in
      guard reply.pending else { return }
      guard notificationSettings.authorizationStatus == .authorized,
            notificationSettings.alertSetting == .enabled else { reply.finish(.close); return }
      let content = UNMutableNotificationContent()
      content.title = "루틴 친구들 열기"
      content.body = "눌러서 앱으로 이동해요. " + ShieldContext.manualOpen
      content.userInfo = [:]
      content.sound = nil
      // One fixed identifier replaces an undelivered earlier request instead of piling up alerts.
      let request = UNNotificationRequest(identifier: "routine.shield.open-app", content: content, trigger: nil)
      center.add(request) { _ in reply.finish(.close) }
    }
  }

  override func handle(action: ShieldAction, for application: ApplicationToken, completionHandler: @escaping (ShieldActionResponse) -> Void) { respond(action, completion: completionHandler) }
  override func handle(action: ShieldAction, for category: ActivityCategoryToken, completionHandler: @escaping (ShieldActionResponse) -> Void) { respond(action, completion: completionHandler) }
  override func handle(action: ShieldAction, for webDomain: WebDomainToken, completionHandler: @escaping (ShieldActionResponse) -> Void) { respond(action, completion: completionHandler) }
}
