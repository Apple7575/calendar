# BL-134 모바일 탭 전환

2026-11-11 · Ian → Paul · 기준 `6eaf8152` · `fix/ian-bl134-mobile-20261111`

100ms fade는 유지해요. iOS/Android에만 `freezeOnBlur`와 `detachInactiveScreens`를 명시했어요. 숨은 화면을 없애지 않아 스크롤·입력 상태는 유지하는 구조예요. 설치된 react-native-screens의 DelayedFreeze는 포커스 변경을 한 번 전달한 뒤 freeze하므로 기존 `useIsFocused` 정지가 먼저 전달돼요. 실제 iPhone에서 이 순서는 확인해야 해요. [React Navigation 옵션](https://reactnavigation.org/docs/bottom-tab-navigator/#freezeonblur)을 대조했어요.

학습 홈의 계획·덱·진행·분류·즐겨찾기·문제·자주 잊는 단어 계산을 `data/dayKey/selected` 기준으로 memo했어요. 숨은 학습 칸은 blur 시 한 번 렌더해서 MascotVisible=false를 전달한 뒤 부모 렌더를 건너뛰어요. 다시 열면 최신 children으로 갱신해요. Context를 직접 구독하는 하위 컴포넌트의 갱신까지 memo가 막는다고 주장하지 않아요.

기존 캐릭터에는 focus·foreground·visibility 정지가 있었어요. 공용 배경 레이어에도 visibility 조건을 연결하고 네이티브 Lottie에 layout effect로 pause/resume을 명시했어요. 정지 프레임·움직임 줄이기·완료 처리와 보상 규칙은 유지해요.

BlurView는 StudyRatingBar에 있으며 네 개 탭 홈에서 직접 사용하지 않아요. 이번에는 디자인을 바꾸지 않았어요. SDK 54 문서 URL이 최신 문서로 리다이렉트되어 [SDK 54 소스 문서](https://github.com/expo/expo/blob/sdk-54/docs/pages/versions/v54.0.0/sdk/blur-view.mdx)도 대조했어요. Blur/GPU 병목과 Hermes 실행 시간은 실기 프로파일 없이 원인으로 확정하지 않아요.

## 가짜 2,400단어 전후 결과

Windows Jest / react-test-renderer예요. 실제 백업·기록·서버·native Lottie를 사용하지 않았어요. 동일 fixture, 동일 mock, 최초 word → focus → speak → focus → content → word → speak 순서예요. 탭 네비게이터 전체의 iOS 렌더 수가 아닌 학습 탭 내부 렌더·계산 비교예요.

| 항목 | 기준 코드 | 개선 코드 |
|---|---:|---:|
| 단어 수 | 2,400 | 2,400 |
| Page 렌더 | 7 | 7 |
| Page mount | 1 | 1 |
| 말하기 칸 렌더 | 5 | 3 |
| 말하기 칸 mount | 1 | 1 |
| planStudy 계산 호출 | 7 | 1 |

기준은 `git show 6eaf8152:src/features/routine/StudyHomeScreen.tsx`를 읽어 `.expo/bl134-baseline`에 검사용 사본을 만드는 스크립트로 측정했어요. 개선 코드를 덮어쓰지 않아요. UI 주변은 stub이라 GPU·JS 실행 ms·Hermes 성능을 이 표로 추정하지 않아요. 개선 테스트는 데이터가 바뀌면 계획이 다시 계산되는지도 검사해요.

재현 명령:

```powershell
node scripts/measure-tab-baseline.cjs
npm.cmd test -- --runInBand --watchman=false --testTimeout=60000 src/__tests__/tabPerformance2400.test.ts
npm.cmd run typecheck
```

## 다음 승인된 빌드에서 측정

측정은 일반 바이너리에서도 실행되도록 넣었어요. 개발 측정용이며 화면을 추가하지 않아요. 네 개 메인 탭의 onPress 시작부터 target의 레이아웃 준비와 focus 후 requestAnimationFrame 두 번까지를 ms로 재요. 최초 탭은 layout을 기다리고 이미 연 탭은 focus에서 재요. 연속 탭은 마지막 요청만 완료하며 blur/unmount는 예약 프레임을 취소해요. 백그라운드 완료와 10초 이상 값은 버려요.

최근 20개만 메모리에 둬요. 고정 route 이름·ms·Hermes 여부만 기록하고 저장·전송하지 않아요. 앱을 종료하면 사라져요. “이상해요”를 복사하거나 저장할 때 보고서에 다음 형식으로 포함돼요.

```text
탭 누름→첫 그림 추정 ms (개발 측정: layout 뒤 JS 2프레임, 네이티브 표시 보장 아님):
  Today→Study: <측정값>ms · Hermes
```

이는 native 첫 픽셀이나 fade 완료를 보장하는 측정이 아니에요. 입력의 native→JS 대기·GPU 합성 지연은 따로 재야 해요. iPhone 13 Pro에서 설치 빌드/iOS/저전력 모드/움직임 줄이기를 함께 적고 첫 진입과 재진입을 나눠 네 탭을 10회 이상 왕복한 뒤 즉시 “이상해요”를 복사해요. 대표님 확인 필요: 실제 설치 빌드의 값과 체감 개선이에요. 별도 빌드·배포는 실행하지 않았어요.

## 검증 경계

tsc와 diff 검사는 통과했어요. 최종 관련 검사 6개 suite·45개 테스트가 전부 통과했어요(tabPerformance2400·tabPerformance·strangeReport·animalIdleMotion·boriAnimationNative·tabFadeSpeed). 기본 측정 2개와 보고서 통합, 데이터 변경 시 memo 무효화도 포함해요. 첫 묶음에서 strangeReport 두 검사가 기본 5초 제한으로 실패했고, 제한을 60초로 둔 재실행에서는 해당 suite가 통과했어요. 초기 studyTabSwitch의 StreetWordSearch stub 누락 경고는 기존 테스트의 경계이며, 비교 fixture에는 명시적으로 stub을 넣었어요.

Mac 컴파일·iPhone 실행·Hermes trace·Instruments·native freeze 렌더 수·GPU·메모리·정확한 첫 픽셀 ms는 미확인이에요. 타입/가짜 렌더 검사를 모바일 개선 확정으로 적지 않아요.
