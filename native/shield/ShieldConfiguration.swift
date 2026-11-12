import ManagedSettings
import ManagedSettingsUI
import UIKit
import UserNotifications

/// A synchronous data-source callback never waits indefinitely for notification settings.
/// A late/missing reply stays unknown: show the manual-open fallback, never assume permission.
private final class ShieldSettingsRead: @unchecked Sendable {
  private let lock = NSLock()
  private var allowed: Bool?
  func set(_ value: Bool) { lock.lock(); allowed = value; lock.unlock() }
  func value() -> Bool? { lock.lock(); defer { lock.unlock() }; return allowed }
}

final class RoutineShieldConfiguration: ShieldConfigurationDataSource {
  private func appearance() -> ShieldConfiguration {
    let mode: ShieldContext.OpeningMode
    if #available(iOS 26.5, *) { mode = .direct } else {
      let result = ShieldSettingsRead(), ready = DispatchSemaphore(value: 0)
      UNUserNotificationCenter.current().getNotificationSettings { settings in
        result.set(settings.authorizationStatus == .authorized && settings.alertSetting == .enabled)
        ready.signal()
      }
      _ = ready.wait(timeout: .now() + .milliseconds(25))
      mode = result.value() == true ? .notification : .unavailable
    }
    // Diana R1 palette; system owns layout/type size. No custom view or live animation.
    func color(_ light: UInt32, _ dark: UInt32) -> UIColor {
      UIColor { trait in
        let hex = trait.userInterfaceStyle == .dark ? dark : light
        return UIColor(red: CGFloat((hex >> 16) & 255) / 255, green: CGFloat((hex >> 8) & 255) / 255, blue: CGFloat(hex & 255) / 255, alpha: 1)
      }
    }
    let ink = color(0x202820, 0xF3F5EB), muted = color(0x596252, 0xBCC5B8)
    let background = color(0xF5F5F0, 0x171C18), green = color(0x406B2A, 0xC8EB8B), buttonInk = color(0xFFFFFF, 0x17230D)
    let logo = UIImage(named: "ShieldLogo.png", in: Bundle(for: RoutineShieldConfiguration.self), compatibleWith: nil)
    let icon = logo.map { image in
      UIGraphicsImageRenderer(size: CGSize(width: 80, height: 80)).image { _ in
        image.draw(in: CGRect(x: 0, y: 0, width: 80, height: 80))
      }
    } ?? UIImage(systemName: "hand.raised.fill")?.withTintColor(muted, renderingMode: .alwaysOriginal)
    return ShieldConfiguration(
      backgroundBlurStyle: nil, backgroundColor: background, icon: icon,
      title: .init(text: "잠깐 쉬어 가요", color: ink),
      subtitle: .init(text: ShieldContext.subtitle(mode), color: muted),
      primaryButtonLabel: .init(text: ShieldContext.primaryLabel(mode), color: buttonInk),
      primaryButtonBackgroundColor: green,
      secondaryButtonLabel: mode == .unavailable ? nil : .init(text: "종료", color: muted)
    )
  }

  override func configuration(shielding application: Application) -> ShieldConfiguration { appearance() }
  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration { appearance() }
  override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration { appearance() }
  override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration { appearance() }
}
