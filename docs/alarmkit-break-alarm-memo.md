# 쉬는 시간 진짜 알람 (iOS 26 AlarmKit) — 조사 메모 (S2-09)

2026-11-07 · Theo(트렌드) · 조사만 함(설치·실행·prebuild 안 함). 구현 담당은 PM이 정한다.
표시: **확인** = 문서·코드에서 직접 봄 / **추정** = 근거는 있으나 직접 확인 못 함 / **확인 못 함** = 구현 전에 볼 것

## 0. 한 줄 요약

AlarmKit으로 빌드 53의 한계를 풀 수 있다. **무음 스위치와 집중 모드를 넘어서 울린다**(Apple 문서로 확인). **entitlement는 필요 없고**(11/7 포털 확인) Info.plist 키 하나만 있으면 된다. 그래서 지금 쓰는 로컬 자격증명 프로필로 된다.
**카운트다운 알람(5분 뒤)도 된다.** 다만 카운트다운을 쓰려면 Live Activity 화면(위젯 확장)이 필요하다. 이 부분이 2차 #7(잠금 화면 집중 타이머)과 겹친다.
쓸 만한 Expo 모듈은 없다. `modules/`에 작은 로컬 모듈을 직접 만드는 것을 권한다. 새 네이티브 부품이 필요하다.

## 1. 질문별 답

### 1-1. 무음 스위치·집중 모드에서도 울리나 — **예(확인)**

- Apple 샘플 문서 원문: "It overrides both a device's focus and silent mode, if necessary."
- 알람 화면은 시계 앱 알람처럼 시스템이 띄운다(잠금 화면, 다이내믹 아일랜드). 앱이 꺼져 있어도 울린다.
- 빌드 53 방식과 비교:
  - 앱 안 반복 소리는 앱이 앞에 있을 때만 들린다.
  - 알림 소리(30초)는 무음 스위치와 집중 모드에 막힐 수 있다.
- **확인 못 함**: 소리 크기가 시스템 알람 볼륨을 따르는지, 벨소리 볼륨을 따르는지. 실기기에서 볼 것.

### 1-2. 권한·Info.plist·entitlement

| 항목 | 필요? | 내용 |
|---|---|---|
| `NSAlarmKitUsageDescription` (Info.plist) | **필요(확인)** | 없거나 빈 문자열이면 알람을 예약할 수 없다. 처음 권한 창에 이 문장이 나온다. 제안: "쉬는 시간이 끝나면 무음 모드에서도 깨워 드리려고 알람을 써요." |
| 사용자 권한 | **필요(확인)** | `AlarmManager.shared.requestAuthorization()`. 부르지 않아도 첫 예약 때 시스템이 묻는다. 거절하면 알람이 예약되지 않는다. 그때는 지금의 알림 방식으로 돌아간다. |
| entitlement | **필요 없음(확정, 11/7 포털 확인)** | 팀장이 Apple Developer에서 App ID `com.newblueday.mycalendar`의 Capabilities 목록을 봤고, AlarmKit 항목이 없었다(읽기만 함). Apple 샘플도 Info.plist 키만 쓴다. "`com.apple.developer.alarmkit` 키를 넣으면 서명이 실패한다"는 개발자 보고(Apple 포럼 797950)와도 맞는다. **로컬 자격증명 프로필을 바꿀 일이 없다.** 같은 날 켜져 있던 것: Family Controls(Distribution), App Groups, HealthKit, Push Notifications. 꺼져 있던 것: Time Sensitive Notifications. |
| `NSSupportsLiveActivities` (Info.plist) | 카운트다운 화면을 만들 때 필요(**추정**) | ActivityKit Live Activity를 쓰는 앱의 일반 조건이다. 2차 #7에서도 어차피 필요하다. |
| 배포 대상 iOS | 26.0 | AlarmKit은 iOS 26 이상이다. 앱 전체를 올리지 않고 `@available(iOS 26.0, *)`로 감싸는 것을 권한다. |
| Xcode | 26 | **확인**: Expo SDK 54는 EAS에서 기본으로 Xcode 26을 쓴다. 우리 `eas.json`에는 이미지 지정이 없어 기본값을 쓴다. |

### 1-3. Expo SDK 54에서 쓸 모듈·예제

| 후보 | 상태 | 판단 |
|---|---|---|
| `expo-alarm-kit` (nickdeupree, MIT, 0.1.11) | 마지막 배포 2026-04-15. config plugin이 없고 Xcode에서 손으로 설정하라고 한다. 앱 배포 대상을 26.0으로 올리라고 한다. | **안 씀**. 우리는 `ios/` 폴더 없이 EAS prebuild(CNG)를 쓴다. 그래서 손 설정은 빌드 때마다 사라진다. 작고 오래 멈춘 패키지이기도 하다. |
| `@zulfio/react-native-alarm-kit` (MIT, 1.0.14) | 2026-02-21 배포. Nitro 모듈이고 카운트다운을 지원한다. 원본 저장소 `raphckrman/react-native-alarm-kit`(스타 12)은 2025-07 이후 멈춤. | **안 씀**. 관리가 불분명하고 config plugin이 없다. 위젯 확장 이야기도 없다. |
| 직접 만드는 로컬 모듈 `modules/routine-alarm` | 이미 `modules/routine-screen-time`(Expo 모듈, Swift)을 같은 방식으로 쓰고 있다(확인) | **권장**. Swift 약 80~120줄. 외부 의존성이 없고 공급망 위험도 없다. |

Apple 공식 샘플 "Scheduling an alarm with AlarmKit"(WWDC25 세션 230)를 기준 코드로 삼는다.

### 1-4. 카운트다운 알람(5분 뒤) — **된다(확인)**

- `Alarm.CountdownDuration(preAlert: 300, postAlert: …)`에 `schedule: nil`을 주면 "지금부터 5분 뒤" 타이머가 된다. 샘플 앱의 Timers 종류다.
- 또는 쉬는 시간 끝나는 시각(`breakAlarmAt`의 `endsAt`)에 맞춰 **고정 시각 알람**(`Alarm.Schedule.fixed(Date)`)을 쓸 수 있다.
  - 이쪽은 카운트다운 화면이 필요 없다(**추정**: 고정 시각 알람은 Alert 화면만 있어도 된다. Apple 문서는 "카운트다운을 지원하면 위젯 확장을 기대한다"고만 한다).
  - 그래서 1단계를 Live Activity 없이 시작할 수 있다.
- 알람이 울릴 때 버튼:
  - 끄기(`stopButton`)
  - 두 번째 버튼: "5분 더"(`.countdown`, `postAlert`초 뒤 다시 울림) 또는 "앱 열기"(`.custom`) 중 하나
  - 제안: "앱 열기"로 두고, 다음 공부 화면으로 보낸다. "5분 더"는 쉬는 시간을 늘리는 일이라 보상 규칙과 얽힌다. 팀장 결정 사항으로 남긴다.

## 2. 우리 앱에 넣는 방법 (제안)

### 1단계 — 고정 시각 알람만 (Live Activity 없이)

- `modules/routine-alarm/ios/RoutineAlarmModule.swift`: 함수 세 개만 공개한다.
  - `isSupported()`: iOS 26 이상인지
  - `schedule(id, atMs, title)`
  - `cancel(id)`
- `src/lib/breakAlarm.ts`의 `apply(at)`만 바꾼다. 이미 `breakAlarmAt()` 규칙과 순서 큐(`syncBreakAlarm`)가 있다(확인). 그래서 쉬기·일시정지·건너뛰기에 알람이 따라가는 규칙은 그대로 쓴다.
  - iOS 26이고 권한이 있으면: AlarmKit 알람
  - 아니면: 지금의 `expo-notifications` 알림
  - **둘 다 걸지 않는다**(두 번 울리지 않게).
- `app.json` `ios.infoPlist`에 `NSAlarmKitUsageDescription` 한 줄을 더한다.
- 알람 ID는 지금처럼 하나(`routine.break-end`)로 고정한다. 새 쉬는 시간이 시작되면 취소하고 다시 건다.
- 크기: **3점**(Swift 모듈 + `breakAlarm.ts` 분기 + jest), 그리고 실기기 확인.

### 2단계 — 카운트다운 화면 (2차 #7과 같이)

- 기존 `targets/widget`에 `ActivityConfiguration(for: AlarmAttributes<…>.self)`를 더한다. 잠금 화면과 다이내믹 아일랜드에 "쉬는 시간 3:12 남음"이 보인다.
- 2차 #7 잠금 화면 집중 타이머(Diana·Felix)와 같은 확장과 같은 Live Activity 설정을 쓴다. **같은 사람이 같은 빌드에서** 하는 것이 맞다.
- 이것도 새 확장이 아니다. 새 번들 ID와 새 프로비저닝도 필요 없다(**추정**: 기존 `widget` 확장 안에 넣는 경우).

## 3. 위험한 점

0. **대체 경로는 Time Sensitive 알림**: iOS 26 미만이거나 알람 권한이 거절된 경우의 대안이다. 다만 이 기능은 포털에서 꺼져 있다(11/7). 켜려면 capability와 entitlement가 바뀌어 프로필을 새로 만들어야 한다. 집중 모드는 넘을 수 있지만 무음 스위치는 못 넘는다(**추정**, 확인 못 함). 지금은 기존 일반 알림을 대체 경로로 쓰고, 이것은 켜지 않는 것을 권한다.
1. **entitlement를 넣지 말 것.** 인터넷 예제나 AI가 만든 `com.apple.developer.alarmkit` 키를 넣으면 서명이 실패한다(포럼 보고). 리뷰 항목에 넣는다.
2. **두 번 울림**: AlarmKit 알람과 기존 알림을 둘 다 걸면 두 번 울린다. → `apply()`에서 하나만 고른다. jest로 확인한다.
3. **권한 거절**: 거절하면 AlarmKit 예약이 조용히 실패한다. → 실패하면 알림 방식으로 돌아가고, 설정 화면에 "알람 권한 꺼짐"을 한 줄 보여 준다.
4. **카운트다운을 쓰는데 Live Activity가 없으면** 시스템이 알람을 말없이 없앨 수 있다(Apple 문서 Important 원문). → 1단계는 카운트다운을 쓰지 않는다.
5. **너무 센 알람**: 집중 모드까지 뚫으므로 밤 9시 취침 잠금 뒤나 수면 중에는 울리면 안 된다. → 쉬는 시간이 21시를 넘기면 알람 대신 조용한 알림으로 바꾸는 것을 제안한다(팀장 결정).
6. **Windows라 미리 볼 수 없다**: 웹 미리보기와 jest는 Swift와 시스템 알람을 확인하지 못한다. 빌드 뒤 실기기에서만 확인된다.
7. **iOS 26 미만**: 기기는 iOS 26 하나라 문제가 없다. 그래도 `@available`로 감싸면 앱 전체 배포 대상을 올리지 않아도 된다.

## 4. 실기기 확인 항목

- [ ] 첫 쉬는 시간에 권한 창이 뜨고, 문장이 `NSAlarmKitUsageDescription` 문장과 같다
- [ ] 무음 스위치를 켠 채 쉬는 시간이 끝나면 알람이 울린다
- [ ] 집중 모드(수면·업무)를 켠 채로도 울린다
- [ ] 앱을 완전히 닫아도 울린다
- [ ] 쉬는 시간 건너뛰기·일시정지 뒤에는 울리지 않는다
- [ ] 한 번만 울린다(알림 소리와 겹치지 않는다)
- [ ] "앱 열기"를 누르면 다음 공부 화면이 열린다
- [ ] 권한을 끈 뒤에는 기존 알림 소리로 돌아간다

## 출처

- https://developer.apple.com/documentation/alarmkit/scheduling-an-alarm-with-alarmkit: 무음·집중 모드 무시, `NSAlarmKitUsageDescription`, `CountdownDuration`, `Schedule`, 버튼 동작, 카운트다운에는 위젯 확장이 필요하다는 Important
- https://developer.apple.com/wwdc25/230: Wake up to the AlarmKit API
- https://developer.apple.com/forums/thread/797950: 없는 AlarmKit entitlement를 넣으면 프로필 오류
- https://pub.dev/packages/alarm_kit: entitlement가 없다는 설명, 사운드 형식 메모(검증 안 함)
- https://expo.dev/changelog/sdk-54, https://expo.dev/blog/app-store-connect-minimum-sdk-26: SDK 54는 EAS 기본 Xcode 26
- npm `expo-alarm-kit` 0.1.11(2026-04-15, MIT), npm `@zulfio/react-native-alarm-kit` 1.0.14(2026-02-21, MIT), https://github.com/raphckrman/react-native-alarm-kit(2025-07-21 push)
- 우리 코드(feature/trend-scout, develop `a20f0f4` 기준): `src/lib/breakAlarm.ts`, `modules/routine-screen-time/*`, `eas.json`, `app.json`
