import ManagedSettings

// Typecheck only, before native generation on macOS. Never run the app or open a shield.
func routineShieldSDKProbe() -> ShieldActionResponse {
  if #available(iOS 26.5, *) { return .openParentalControlsApp }
  return .close
}
