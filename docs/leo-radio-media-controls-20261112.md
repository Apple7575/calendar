# 라디오 시스템 미디어 제어

- branch: `feature/leo-radio-media-controls-20261112`, base `2227a29e959a6aee219d0df516001b91336b02dc`예요.
- 설치된 Expo 54 / expo-av **16.0.8**을 유지해요. `expo/bundledNativeModules.json`은 expo-audio `~1.1.1`, expo-av `~16.0.8`이에요. expo-audio 설치·엔진 마이그레이션·패키지/lock 변경은 없어요.
- 새 local Expo module `routine-radio-media` 0.1.0은 기존 ExpoModulesCore와 시스템 MediaPlayer/AVFoundation만 사용해요. `nativeModulesDir: ./modules` 경로에 독립 등록하며 app.json/ScreenTime plugin을 수정하지 않아요. 기존 background audio 설정을 재사용해요.

## 실제 연결

`longRadioPlayer.ts`와 `commuteRadioPlayer.ts`의 singleton 엔진이 `createRadioMediaControls()`를 열어요. 화면 mount에 붙이지 않아 화면을 닫아도 pause/resume/앞뒤 구간/stop 명령을 받아요. 앞뒤는 초 단위 seek가 아니라 실제 다음/이전 문장·원본 구간 또는 복습 녹음이에요. 진행·보상·백업 데이터는 바꾸지 않아요.

`radioMediaControls.ts`의 session은 `update({status,playing,loading,title,episode,index,total,rate})`, `clear()`, `ready`를 제공해요. `playing`은 실제 Sound.playAsync 반환값과 현재 Sound의 상태 콜백에서만 가져와요. 준비 중에는 playback rate가 0이며 가짜 duration/elapsed를 넣지 않아요. 제목과 편은 실제 선택 프로그램에서, 통근 제목은 실제 현재 복습 녹음에서 가져와요. 새로운 owner는 이전 엔진의 stop/상태 확인이 끝난 `ready` 이후에만 재생해요.

긴 라디오의 `createAsync({shouldPlay:true})`를 `false`로 바꾸고 token 확인 뒤 playAsync를 호출해요. 명령 직렬화로 늦은 pause가 새 resume를 꺼 버리지 않도록 해요. pending 중 pause/stop은 token을 즉시 취소하고 작업 완료를 기다려요. 늦게 생성된 Sound는 재생하지 않고 unload해요. 재생 중에만 expo-av의 DoNotMix(1)를 적용하고 pause/stop에는 공용 audio mode로 돌아가요. 공용 focusNoise 원본은 그대로예요.

Sophie 요청 diff를 수동 결합한 `LONG_RATES`는 대표님 확정 **1 / 1.25 / 1.5 / 1.75 / 2**예요. 허용값 외에는 무시하고, 현재 clip 변경과 이후 clip의 속도도 명령 큐 안에서 맞춰요. snapshot에 실제 `loading:boolean`, `error:string|null`을 추가했고 기존 필드는 유지해요. 위치/재생시간을 추정하는 필드는 추가하지 않아요.

## 접수와 완료의 구분

Apple `MPRemoteCommand.addTarget(handler:)`의 반환값은 동기예요. 유효한 current owner·등록된 command listener·지원 명령·구간 경계일 때만 이벤트를 접수해 `.success`를 반환해요. 이것은 **접수**이며 실제 AV 완료 성공이 아니에요. 이 상태를 UI나 telemetry의 실행 성공으로 쓰지 않아요. root가 이 두 단계 계약을 확인했어요.

- native → JS: `onCommand {sessionId, commandId, command}`예요. sessionId에는 owner/epoch/JS runtime 식별자가 들어가요.
- JS: 실제 player의 pause/resume/seek/stop Promise 완료 뒤 `getStatusAsync()`까지 확인해요. 취소 token, 상태 불일치, 여전히 재생 중인 pause 실패는 성공으로 세지 않아요.
- JS → native: `completeCommand(sessionId, commandId, success)`예요. native는 같은 owner/epoch의 아직 유효한 request에만 `onCommandResult {sessionId,commandId,success}`를 보내요. owner 교체·실패·취소·timeout은 실패예요. 이 응답과 실제 재생 상태 업데이트는 서로 별개예요.
- 10초 timeout이면 false 결과와 cancel 이벤트를 보내요. JS는 해당 pending token을 pause로 취소하고 늦은 로드/늦은 성공을 차단해요. 강제로 기존 AV Promise를 추월해 새 재생을 겹치게 만들지 않아요. AV Promise 자체가 영구히 반환하지 않는 기기 장애에서는 네이티브 작업 해제를 기다려야 하며 timeout을 재생 성공으로 바꾸지 않아요.

중복 command ID와 같은 pending 명령은 다시 실행하지 않아요. pause/stop은 loading 명령 뒤에 접수 자체를 미루지 않아요. owner 교체 후 이전 subscription/메타데이터/완료 응답은 새 엔진을 바꾸지 않아요. native는 직접 받은 target token만 remove하고 observer를 정리해요. 인터럽트 시작·헤드폰 분리·media services reset은 pause를 요청하며 자동 resume하지 않아요.

## 지원 범위와 검증

기존 바이너리/Expo Go/웹에는 새 모듈이 없을 수 있어요. optional native lookup으로 기존 AV 앱 재생은 유지하며 시스템 버튼 지원을 주장하지 않아요. 음악 보관함/마이크 권한을 새로 요청하지 않아요. 새 Swift 모듈 포함은 추후 새 native binary 통합 대상이며 이번 작업에서 빌드하지 않아요.

처음 adapter 모듈 없음 RED, 실제 production player 연결 전 4개 integration RED를 확인했어요. 초기 연결 뒤 3 suite 22/22는 통과했으나 완료 ack/통근 연결/배속 결합 전 결과예요. 최종 좁은 검사와 tsc 결과는 아래 및 Leo 보고서에 별도로 기록해요. 테스트는 production JS 엔진 코드를 불러 native/AV 경계만 모의 처리하며 실제 iPhone 재생 증거가 아니에요.

root 승인 CPU 슬롯에서 최종 좁은 5 suite를 실행해 44/45였어요. 통근 watchdog의 기존 정지 오류를 pause가 지우는 회귀 1개를 수정하고, 실패 복구 관련 2 suite만 재실행해 **17/17 통과**, 이어 `npm.cmd run typecheck` **종료 0**을 읽었어요. 앞선 나머지 3 suite의 28/28 결과도 보존해요. 첫 실행을 45/45로 바꿔 쓰지 않아요. 수정 후 실제 AV pause 실패의 false ack/DoNotMix 복원, 상태 확인 실패의 false ack/오류, timeout pending 취소를 함께 확인했어요. 검사 종료 즉시 슬롯을 root에 반납했어요.

검사 범위는 `radioMediaControls.test.ts`, `longRadioMediaIntegration.test.ts`, `longRadioPlayer.test.ts`, `commuteRadioPlayer.test.ts`, `commuteRadioRace.test.ts`예요. 실패 수정 재검사는 `commuteRadioRace.test.ts`, `longRadioMediaIntegration.test.ts`뿐이에요. 원래 snapshot 필드 유지, 정확 배속 5개/허용하지 않은 수치 무시, 현재/다음 clip 배속, 실제 선택 N2 title/id, 화면 없는 명령, owner 교체, 늦은 callback, 중복·취소·timeout·실패와 재시도를 검사해요. 최종 증거는 포트폴리오 `team-reports/review/leo-radio-media-controls-20261112/`에 있어요.

Windows에서 Swift 컴파일·실제 Control Center/잠금화면/앱숨김·장시간 pause 후 재개·실제 인터럽트/라우트 변경·iPhone 13 Pro는 검증하지 않았어요. 메타데이터 표시나 JS mock 통과를 실기기 PASS로 확대하지 않아요. Expo export/Metro/전체 suite/EAS/서버·유료 호출/키·계정 접근은 하지 않아요.

## 정확 SDK 54 및 Apple 근거

- [공식 sdk-54 audio-av 문서 원본](https://github.com/expo/expo/blob/sdk-54/docs/pages/versions/v54.0.0/sdk/audio-av.mdx): Audio.Sound, background audio 및 standalone 제한을 확인했어요. `/v54/audio`의 latest redirect는 근거로 쓰지 않아요.
- [sdk-54 EXAV.m](https://github.com/expo/expo/blob/sdk-54/packages/expo-av/ios/EXAV/EXAV.m), [EXAVPlayerData.m](https://github.com/expo/expo/blob/sdk-54/packages/expo-av/ios/EXAV/EXAVPlayerData.m): 설치 소스의 category/DoNotMix와 interruption 처리를 대조했어요. 설치 EXAV.m SHA256 `0B52AF325FE20FB36E90F15089126F60E040A0F61A1115CA4247A9D98E97625C`, EXAVPlayerData.m `B948DDAF60EE90C992AEB8037393B805F14CB37AE50E0AA1FE413E2152135C8A`예요.
- [sdk-54 MediaController](https://github.com/expo/expo/blob/sdk-54/packages/expo-audio/ios/MediaController.swift): SDK 54의 native MediaPlayer 연동 형태만 참고했으며 expo-audio AudioPlayer API를 expo-av에 있다고 오독하지 않아요.
- [SDK54 Expo Modules event factories](https://github.com/expo/expo/blob/sdk-54/packages/expo-modules-core/ios/Api/Factories/ObjectFactories.swift): 설치 소스의 Events/OnStartObserving/OnStopObserving와 main queue AsyncFunction을 확인했어요.
- [Apple MPRemoteCommandCenter](https://developer.apple.com/documentation/mediaplayer/mpremotecommandcenter), [addTarget(handler:)](https://developer.apple.com/documentation/mediaplayer/mpremotecommand/addtarget(handler:)): 동기 status와 반환된 개별 target 제거 계약이에요.
- [Apple WWDC22 media metadata/playback](https://developer.apple.com/videos/play/wwdc2022/110338/): audio session과 Now Playing metadata/remote commands를 함께 연결하는 기준을 확인했어요.
