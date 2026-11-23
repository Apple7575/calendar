import AVFoundation
import ExpoModulesCore
import UIKit
import Vision

public class RoutinePushupModule: Module {
  public func definition() -> ModuleDefinition {
    Name("RoutinePushup")
    View(PushupCameraView.self) {
      Events("onPose")
    }
  }
}

final class PushupCameraView: ExpoView, AVCaptureVideoDataOutputSampleBufferDelegate {
  let onPose = EventDispatcher()
  private let capture = AVCaptureSession()
  private let captureQueue = DispatchQueue(label: "routine.pushup.capture")
  private let visionQueue = DispatchQueue(label: "routine.pushup.vision")
  private lazy var preview = AVCaptureVideoPreviewLayer(session: capture)
  private let poseRequest = VNDetectHumanBodyPoseRequest()
  private var configured = false
  private var lastFrame = 0.0

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    preview.videoGravity = .resizeAspectFill
    layer.addSublayer(preview)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    preview.frame = bounds
    if preview.connection?.isVideoOrientationSupported == true {
      preview.connection?.videoOrientation = .portrait
    }
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    let attached = window != nil
    captureQueue.async { [weak self] in
      guard let self else { return }
      if attached {
        guard self.configure() else { self.emit("unavailable"); return }
        if !self.capture.isRunning { self.capture.startRunning() }
      } else if self.capture.isRunning {
        self.capture.stopRunning()
      }
    }
  }

  private func configure() -> Bool {
    if configured { return true }
    guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized,
          let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front),
          let input = try? AVCaptureDeviceInput(device: camera), capture.canAddInput(input) else { return false }
    let output = AVCaptureVideoDataOutput()
    guard capture.canAddOutput(output) else { return false }
    capture.beginConfiguration()
    defer { capture.commitConfiguration() }
    capture.sessionPreset = .vga640x480
    capture.addInput(input)
    output.alwaysDiscardsLateVideoFrames = true
    output.setSampleBufferDelegate(self, queue: visionQueue)
    capture.addOutput(output)
    if output.connection(with: .video)?.isVideoOrientationSupported == true {
      output.connection(with: .video)?.videoOrientation = .portrait
    }
    configured = true
    return true
  }

  func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    let now = ProcessInfo.processInfo.systemUptime
    guard now - lastFrame >= 0.10, let frame = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    lastFrame = now
    let handler = VNImageRequestHandler(cvPixelBuffer: frame, orientation: .up)
    guard (try? handler.perform([poseRequest])) != nil,
          let poses = poseRequest.results, poses.count == 1,
          let points = try? poses[0].recognizedPoints(.all) else { emit("out"); return }
    let sides: [[VNHumanBodyPoseObservation.JointName]] = [
      [.leftShoulder, .leftElbow, .leftWrist, .leftHip, .leftAnkle],
      [.rightShoulder, .rightElbow, .rightWrist, .rightHip, .rightAnkle]
    ]
    var joints: [VNRecognizedPoint] = []
    var bestConfidence: Float = 0
    for side in sides {
      var candidate: [VNRecognizedPoint] = []
      var confidence: Float = 0
      for joint in side {
        guard let point = points[joint], point.confidence >= 0.35 else { break }
        candidate.append(point)
        confidence += point.confidence
      }
      if candidate.count == side.count && confidence > bestConfidence {
        joints = candidate
        bestConfidence = confidence
      }
    }
    guard joints.count == 5 else { emit("out"); return }
    let p: [CGPoint] = joints.map { point in point.location }
    guard abs(p[0].x - p[4].x) > 0.22, abs(p[0].y - p[4].y) < 0.36,
          abs(p[0].y - p[3].y) < 0.22 else { emit("out"); return }
    let w = CGFloat(CVPixelBufferGetWidth(frame)), h = CGFloat(CVPixelBufferGetHeight(frame))
    let a = CGVector(dx: (p[0].x - p[1].x) * w, dy: (p[0].y - p[1].y) * h)
    let b = CGVector(dx: (p[2].x - p[1].x) * w, dy: (p[2].y - p[1].y) * h)
    let norm = hypot(a.dx, a.dy) * hypot(b.dx, b.dy)
    guard norm > 0 else { emit("out"); return }
    let cosine = (a.dx * b.dx + a.dy * b.dy) / norm
    emit(cosine < -0.88 ? "up" : cosine > -0.17 ? "down" : "between")
  }

  private func emit(_ pose: String) {
    DispatchQueue.main.async { [weak self] in
      guard let self, self.window != nil else { return }
      self.onPose(["pose": pose])
    }
  }
}
