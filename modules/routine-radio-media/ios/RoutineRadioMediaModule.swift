import ExpoModulesCore
import Foundation
import MediaPlayer
import AVFoundation

private struct RadioMediaInput: Decodable {
  let sessionId: String
  let status: String
  let title: String
  let episode: String
  let playing: Bool
  let loading: Bool
  let index: Int
  let total: Int
  let rate: Double
  let canNext: Bool
  let canPrevious: Bool
}

/// Metadata/transport only. Expo AV retains audio-session and Sound ownership; no second player is created here.
public class RoutineRadioMediaModule: Module {
  private var current: RadioMediaInput?
  private var targets: [(MPRemoteCommand, Any)] = []
  private var observers: [NSObjectProtocol] = []
  private var generation = 0
  private var commandObserved = false
  private struct Request { let sessionId: String; let generation: Int; let command: String }
  private var requests: [String: Request] = [:]

  public func definition() -> ModuleDefinition {
    Name("RoutineRadioMedia")
    Events("onCommand", "onCommandResult")
    OnStartObserving("onCommand") { DispatchQueue.main.async { self.commandObserved = true } }
    OnStopObserving("onCommand") { DispatchQueue.main.async { self.commandObserved = false } }
    AsyncFunction("sync") { (payload: String?) throws -> Void in
      guard let payload else { self.clear(); return }
      let input = try JSONDecoder().decode(RadioMediaInput.self, from: Data(payload.utf8))
      guard input.total > 0, input.index >= 0, input.index < input.total,
            input.rate.isFinite, input.rate > 0 else { self.clear(); return }
      if self.current?.sessionId != input.sessionId {
        self.clear()
        for (id, request) in self.requests {
          self.sendEvent("onCommandResult", ["sessionId": request.sessionId, "commandId": id, "success": false])
        }
        self.requests.removeAll()
        self.generation += 1
        self.current = input
        self.installTargets()
        self.observeInterruptions()
      }
      self.current = input
      self.publish(input)
    }.runOnQueue(.main)
    AsyncFunction("completeCommand") { (sessionId: String, commandId: String, success: Bool) -> Void in
      guard let request = self.requests[commandId], request.sessionId == sessionId else { return }
      self.requests.removeValue(forKey: commandId)
      let validOwner = request.generation == self.generation &&
        (self.current?.sessionId == sessionId || (self.current == nil && request.command == "stop"))
      self.sendEvent("onCommandResult", ["sessionId": sessionId, "commandId": commandId, "success": success && validOwner])
    }.runOnQueue(.main)
    OnDestroy {
      // Event targets capture this module weakly; clear only our returned target tokens.
      let teardown = { self.clear(); self.requests.removeAll(); self.commandObserved = false }
      if Thread.isMainThread { teardown() }
      else { DispatchQueue.main.sync(execute: teardown) }
    }
  }

  private func publish(_ input: RadioMediaInput) {
    let center = MPNowPlayingInfoCenter.default()
    center.nowPlayingInfo = [
      MPMediaItemPropertyTitle: input.title,
      MPMediaItemPropertyAlbumTitle: input.episode,
      MPMediaItemPropertyArtist: "루틴 친구들",
      MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
      MPNowPlayingInfoPropertyPlaybackQueueIndex: input.index,
      MPNowPlayingInfoPropertyPlaybackQueueCount: input.total,
      MPNowPlayingInfoPropertyPlaybackRate: input.playing && !input.loading ? input.rate : 0.0
    ]
    let remote = MPRemoteCommandCenter.shared()
    remote.playCommand.isEnabled = input.status == "paused" && !input.loading
    // A pending load can always be cancelled. Do not toggle metadata optimistically when commands arrive.
    remote.pauseCommand.isEnabled = input.status == "playing" || input.loading
    remote.togglePlayPauseCommand.isEnabled = true
    remote.stopCommand.isEnabled = true
    remote.nextTrackCommand.isEnabled = input.canNext
    remote.previousTrackCommand.isEnabled = input.canPrevious
  }

  private func installTargets() {
    let remote = MPRemoteCommandCenter.shared()
    let sessionId = current?.sessionId
    let commands: [(MPRemoteCommand, String)] = [
      (remote.playCommand, "play"), (remote.pauseCommand, "pause"),
      (remote.togglePlayPauseCommand, "toggle"), (remote.stopCommand, "stop"),
      (remote.nextTrackCommand, "next"), (remote.previousTrackCommand, "previous")
    ]
    for (command, name) in commands {
      let target = command.addTarget { [weak self] _ in
        // MediaPlayer may call off-main. All module state and registration are confined to main.
        let deliver = { () -> MPRemoteCommandHandlerStatus in
          guard let self, let current = self.current, current.sessionId == sessionId else { return .noSuchContent }
          guard self.request(name, input: current) else { return .commandFailed }
          // Acknowledges delivery, never claims asynchronous AV playback already succeeded.
          return .success
        }
        return Thread.isMainThread ? deliver() : DispatchQueue.main.sync(execute: deliver)
      }
      targets.append((command, target))
    }
  }

  private func observeInterruptions() {
    let center = NotificationCenter.default
    observers.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
      guard (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.began.rawValue else { return }
      self?.requestPause()
    })
    observers.append(center.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] note in
      guard (note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt) == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue else { return }
      self?.requestPause()
    })
    observers.append(center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in self?.requestPause() })
  }

  private func requestPause() {
    guard let input = current else { return }
    var info = MPNowPlayingInfoCenter.default().nowPlayingInfo
    info?[MPNowPlayingInfoPropertyPlaybackRate] = 0.0
    MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    _ = request("pause", input: input)
    // No auto-resume after a call or route change. The user explicitly chooses play again.
  }

  private func request(_ command: String, input: RadioMediaInput) -> Bool {
    guard commandObserved, current?.sessionId == input.sessionId, requests.count < 16 else { return false }
    guard ["play", "pause", "toggle", "next", "previous", "stop"].contains(command) else { return false }
    if command == "next" && !input.canNext { return false }
    if command == "previous" && !input.canPrevious { return false }
    if command == "play" && (input.status != "paused" || input.loading) { return false }
    if command == "pause" && input.status != "playing" { return false }
    let id = UUID().uuidString
    requests[id] = Request(sessionId: input.sessionId, generation: generation, command: command)
    sendEvent("onCommand", ["sessionId": input.sessionId, "commandId": id, "command": command])
    DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self] in
      guard let self, let request = self.requests.removeValue(forKey: id) else { return }
      self.sendEvent("onCommand", ["sessionId": request.sessionId, "commandId": id, "command": "cancel"])
      self.sendEvent("onCommandResult", ["sessionId": request.sessionId, "commandId": id, "success": false])
    }
    return true
  }

  private func clear() {
    let owned = current != nil
    current = nil
    for (command, target) in targets { command.removeTarget(target); command.isEnabled = false }
    targets.removeAll()
    for observer in observers { NotificationCenter.default.removeObserver(observer) }
    observers.removeAll()
    let cancelling = requests.filter { $0.value.command != "stop" }
    for (id, request) in cancelling {
      requests.removeValue(forKey: id)
      sendEvent("onCommandResult", ["sessionId": request.sessionId, "commandId": id, "success": false])
    }
    if owned { MPNowPlayingInfoCenter.default().nowPlayingInfo = nil }
  }
}
