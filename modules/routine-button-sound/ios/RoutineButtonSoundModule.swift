import ExpoModulesCore
import AudioToolbox
import UIKit

public final class RoutineButtonSoundModule: Module {
  private var sounds: [String: SystemSoundID] = [:]
  private var lastRequest: TimeInterval = -Double.infinity
  private let scopeGate = ButtonSoundScopeGate()
  private let allowed = Set(["soft-click", "wood-tap", "soft-pop", "paper-tick", "glass-soft", "low-tap", "tiny-bubble", "two-note"])

  public func definition() -> ModuleDefinition {
    Name("RoutineButtonSound")

    // Function is synchronous on the JS thread, NOT an async FIFO invalidation
    // behind previously enqueued main-queue play blocks.
    Function("scopeVersion") { 1 }
    Function("beginScope") { self.scopeGate.begin() }
    Function("endScope") { (token: String) in self.scopeGate.end(token) }

    AsyncFunction("play") { (sound: String, volume: String, token: String) -> String in
      guard UIApplication.shared.applicationState == .active else { return "suppressed" }
      guard self.allowed.contains(sound), ["quiet", "veryQuiet"].contains(volume) else { return "failed" }
      let now = ProcessInfo.processInfo.systemUptime
      guard now - self.lastRequest >= 0.18 else { return "suppressed" }
      let key = "\(sound)-\(volume)"
      let soundID: SystemSoundID
      if let cached = self.sounds[key] {
        soundID = cached
      } else {
        let host = Bundle(for: RoutineButtonSoundModule.self)
        guard let bundleURL = host.url(forResource: "RoutineButtonSounds", withExtension: "bundle") ?? Bundle.main.url(forResource: "RoutineButtonSounds", withExtension: "bundle"),
              let bundle = Bundle(url: bundleURL),
              let url = bundle.url(forResource: key, withExtension: "wav") else { return "failed" }
        var created: SystemSoundID = 0
        guard AudioServicesCreateSystemSoundID(url as CFURL, &created) == kAudioServicesNoError else { return "failed" }
        // Fail closed if the server cannot honor the user's UI sound preference.
        var uiSound: UInt32 = 1
        var specifier = created
        let status = AudioServicesSetProperty(kAudioServicesPropertyIsUISound,
          UInt32(MemoryLayout<SystemSoundID>.size), &specifier,
          UInt32(MemoryLayout<UInt32>.size), &uiSound)
        guard status == kAudioServicesNoError else {
          AudioServicesDisposeSystemSoundID(created)
          return "failed"
        }
        self.sounds[key] = created
        soundID = created
      }
      return self.scopeGate.withCurrent(token) {
        guard UIApplication.shared.applicationState == .active else { return "suppressed" }
        self.lastRequest = now
        // No AVAudioSession, category, activation, ducking or NowPlaying changes.
        // Synchronous endScope uses the SAME lock, held through this call.
        AudioServicesPlaySystemSound(soundID)
        return "requested"
      } ?? "suppressed"
    }.runOnQueue(.main)

    OnDestroy {
      self.scopeGate.invalidateAll()
      DispatchQueue.main.async {
        self.sounds.values.forEach { _ = AudioServicesDisposeSystemSoundID($0) }
        self.sounds.removeAll()
      }
    }
  }
}
