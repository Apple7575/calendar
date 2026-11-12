import Foundation

/// Shared by synchronous JS-thread invalidation and main-queue playback.
/// A queued request never activates a scope. Only begin() issues a fresh, volatile token.
final class ButtonSoundScopeGate {
  private let lock = NSLock()
  private var current: String?

  func begin() -> String {
    lock.lock()
    defer { lock.unlock() }
    let token = UUID().uuidString
    current = token
    return token
  }

  func end(_ token: String) {
    lock.lock()
    defer { lock.unlock() }
    if current == token { current = nil }
  }

  func invalidateAll() {
    lock.lock()
    defer { lock.unlock() }
    current = nil
  }

  func withCurrent<T>(_ token: String, _ perform: () -> T) -> T? {
    lock.lock()
    defer { lock.unlock() }
    guard !token.isEmpty, current == token else { return nil }
    // Keep the guard and actual sound request in ONE critical section.
    // Invalidation either wins first, or observes a request that already started.
    return perform()
  }
}
