# Routine button sound

SDK 54 local Expo module, discovered through the existing `nativeModulesDir`.
No dependencies are added to the app. CocoaPods uses the installed ExpoModulesCore,
AudioToolbox and UIKit. A future native binary containing this module is required;
an OTA update, Expo Go or the web cannot add this native capability.

`play(soundId, volume, opaqueScopeToken)` returns `requested`, `failed` or `suppressed`. A request is
never proof of audible output. The JS bridge returns `unsupported` when absent.
No AVAudioSession activation/category, expo-av mode or NowPlaying writes occur.
System Sound UI preference is explicitly set to 1; a failure to set it stops playback.
Calls run on the main queue, only while the application is active. No alerts or vibration
are emitted by this module. Existing haptics and handlers remain owned by callers.

Only the company's original eight synthesized mono PCM16 WAVs are used.
`sound-provenance.json` records every source SHA and derived SHA. The resource bundle
contains the same eight sounds at two PCM gains, 0.2 and 0.4. These are attenuation
presets, not extra sound choices or a change to system volume. Originals remain untouched.

Apple's System Sound Services supplies UI effects without app-level volume control:
https://developer.apple.com/documentation/audiotoolbox/audio-services
https://developer.apple.com/documentation/audiotoolbox/kaudioservicespropertyisuisound

SDK54 optional native module API:
https://github.com/expo/expo/blob/sdk-54/packages/expo-modules-core/src/requireNativeModule.ts
The public v54 reference currently redirects; installed SDK54 native API/source and
existing local module scaffolding were used rather than upgrading dependencies.

Not verified on this Windows host: Swift compile/link/resource installation, iPhone
13 Pro silent switch/headphones/Bluetooth, concurrent radio/focus sound/recording,
NowPlaying continuity, device loudness and interruption behavior. No native build was run.

## Root settings integration contract

Felix does not edit Grace-owned SettingsHubScreen.tsx. Root must add the following
two lines while preserving Grace's card and all existing settings:

```tsx
import {ButtonSoundSettingsCard} from './ButtonSoundSettings';
// ExperienceSettingsScreen, after <ShowcaseSwitch/>:
<ButtonSoundSettingsCard/>
```

ButtonSoundScope is already wired around the existing ExperienceNativeModalHost
in RootNavigator, outside RoutineProvider, and absent from showcase. Modal host
ordering/account keys/leases and RoutineProvider/context/ledgers are unchanged.
The adapter has no RoutineProvider/model imports. Account-scoped local preferences
are excluded from RoutineData, backups and cloud sync; default and read-error are off.
Read-error blocks writes until an explicit retry succeeds. Generation and scope leases
discard stale loads/cleanup; already-started disk writes finish on their original key,
and a new scope waits for them before reading. No deferred tap is replayed.

## Pending native request boundary (P2 follow-up)

`scopeVersion()` must synchronously return exactly 1. Missing or async legacy APIs
are unsupported; no unscoped playback fallback exists. `beginScope()` synchronously
creates a native UUID and replaces the previous scope. Tokens are volatile opaque
identifiers, never account IDs, persisted preferences or authentication data.

Scope layout-effect cleanup calls synchronous `endScope(expectedToken)` on logout,
account transition or unmount. It does not enqueue invalidation behind main-queue
play requests. Old cleanup clears only its own matching token (ABA safe).
Both common presses and explicit preview carry this token into queued native play.

`ButtonSoundScopeGate` uses one NSLock for begin/end/destruction and final playback.
The main-queue block prepares its resource, then enters `withCurrent(token)` and
holds the lock from the final scope guard through `AudioServicesPlaySystemSound`.
Thus invalidate either wins and suppresses a not-yet-started request, or waits for
a request that has already started. There is no unlock gap between guard and play.
Already-started sound is not undone. The app commit/layout boundary, not a later
storage Promise or FIFO async invalidation, owns the account transition.

JS tests model a queued native receiver and verify token propagation, synchronous
cleanup, old API fail-closed and pending click/preview suppression. These tests do
not execute NSLock, Swift, a native main queue or device audio. Native lock/API
connection remains a source review until a permitted native build/device check.
