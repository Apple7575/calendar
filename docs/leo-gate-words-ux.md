# 관문 단어 UIUX · hold 10초

2026-11-11 · Leo · `feature/leo-gate-words-ux-10s` · 기준 `4b2af79d`

Paul이 이후 develop `764abe0`를 알렸고 현재 기준 유지도 승인했어요. 기존 WIP와 다른 팀원의 provider/navigation 변경은 합치거나 수정하지 않았어요.

## 구현

- 대표님 확정대로 `HOLD_SECONDS=10`이에요. 남은 초·진행·접근성 값·실제 pass 판정이 같은 상수를 사용해요. 손 떼기·touch cancel·모드 변경·화면 blur·inactive/background 때 홀드를 초기화해요. 복귀나 손가락 move만으로 재시작하지 않고 새 touch start가 필요해요.
- Diana의 `SPEC-LEO.md`(SHA256 `866eab244e32f041b416dea2aa30d9fc5614a6931305154ac09fe04256469343`)를 받아 단어 40pt/뜻 24pt, 현재/전체·앞뒤 상태·진행막대·하단 행동·닫기·빈값을 구현했어요. 공용 Segments를 바꾸지 않고 관문 전용 `UseGateModes`를 48pt 이상으로 만들었어요. 캐릭터·축하 전체화면·음성·퀴즈는 추가하지 않았어요.
- 기존 `flipped`와 `word.back`으로 한국어 뜻을 처음에는 렌더링하지 않아요. ‘한국어 뜻 보기’를 눌렀을 때만 공개하고 다음 단어·모드 변경 때 다시 숨겨요. 숨긴 번역은 접근성 레이블/알림에도 넣지 않아요. 뜻을 보지 않고도 다음/마지막 통과가 가능해요.
- 마지막 단어와 홀드 모두 ref로 in-flight/성공을 막아 중복 호출하지 않아요. 실패하면 홀드는 새 터치, 단어는 명시적 재시도예요. native pass 성공 후 조회만 실패하면 성공을 유지하며 재발급하지 않아요.
- 선택 통행권은 ‘최대 N분’이며 ‘남은 총시간 범위에서만 사용’이라고 표시해요. 총잔액보다 길게 실제 사용할 수 있다고 약속하지 않아요. 선택 분·잔액·차감·벌점·돈·단어 선정 10장·채점/보상 없음 정책과 Native API는 그대로예요.
- 추가 승인 4파일은 관문 문구와 관련 검사만 수정했어요. SettingsHubScreen/featureSwitches/buildChecklist의 30초 문자열은 상수를 읽고, buildChecklist56 시험도 같은 상수를 검사해요. 다른 기능의 30초는 유지했어요.

## 검사

RED `d56d13ad`: 기존 30초 상수, 생명주기 초기화 부재, 뜻 공개/재시도 UI, 조회 실패를 재현해 8실패/4통과를 읽었어요. 당시 타입 검사도 통과했어요.

최종 `npm.cmd run typecheck` 종료 0이에요. 다음 5개 suite는 **55/55 통과**예요.

```powershell
npm.cmd test -- --runInBand --runTestsByPath src/__tests__/useGateScreen.test.ts src/__tests__/useGate.test.ts src/__tests__/useGateSync.test.ts src/__tests__/buildChecklist56.test.ts src/__tests__/featureSwitches.test.ts --coverage --collectCoverageFrom=src/features/routine/UseGateScreen.tsx --collectCoverageFrom=src/lib/useGate.ts --coverageReporters=text
npm.cmd run check:screen-time
git diff --check
```

화면·useGate 합산 문장 93.72%/분기 87.57%/함수 91.83%/줄 100%예요. 이후 실제 ScreenTimeStatus 필드명과 9.9초 남은 표시 검사를 보강한 화면 16/16도 재실행해 통과했어요. screen-time 검사는 정적 계약 검사 통과이며 Swift 컴파일·실제 차단 검증은 아니에요. 전체 Jest·별도 lint/build 스크립트는 실행하지 않았어요.

## 실제 웹 화면

`UseGatePreview.web.tsx`는 앱 진입점에서 import하지 않는 검수 전용 leaf예요. 공개 N3 코퍼스에 가짜 reps를 넣고 in-memory RoutineContext만 제공해요. RoutineProvider는 mount하지 않아 실제 계정·백업·정산을 실행하지 않아요. 실제 학습 진도나 네이티브 스크린타임이 동작한다는 증거가 아니에요.

전용 Chrome 격리 컨텍스트에서 실제 React Native Web 화면을 조작했어요. 기록은 포트폴리오 `team-reports/review/leo-gate-words-ux/web-result.json`과 PNG예요.

- 390×844 라이트/다크 기본 글자, 다크 200% 텍스트 390×844/320×844를 확인했어요. 가로 넘침 0, JS pageerror 0, 외부 요청 0이에요. 글자가 크면 본문을 스크롤하고 하단 버튼에 접근할 수 있어요.
- 숨긴 실제 단어 뜻이 브라우저 접근성 스냅샷에 없고 공개 후에만 있어요. 다음 단어/모드 변경 때 다시 숨겨져요.
- 뜻을 보지 않아도 마지막까지 이동 가능하며 마지막 버튼이 viewport 안에 있어요. 빈 단어는 홀드 안내만, 빈 뜻은 공개 후 ‘등록된 한국어 뜻이 없어요.’예요.
- 웹은 Native API 미지원이라 마지막 제출의 로컬 오류/재시도 UI를 확인했어요. 성공·실패 중복 통과의 실제 native 호출 대신 Jest mock으로 검증했어요.
- 200%는 웹 텍스트 CSS 확대 스트레스예요. iOS Dynamic Type·VoiceOver·iPhone 13 Pro 실기기 검증과 구분해요.

Metro/검수 proxy는 본인 tree의 8357/8358만 사용해요. 처음 정적 HTML 서버의 폰트 경로 오류는 loopback proxy로 수정한 뒤 동일 범위를 재검사해 통과했어요. 다른 브라우저 프로필·서버·작업은 종료하거나 수정하지 않았어요.

## 인계

상태는 **review-ready**이며 June 1차 → Diana 최종 화면 검토, 타인 코드 리뷰와 Ada 돈/정책 리뷰를 요청해요. 자기 기능을 자체 승인하지 않아요. 보호 범위인 RoutineProvider, 실제 navigation root, 공용 ExperienceFeedback, screenTime/Native 모듈은 변경하지 않았어요.

실제 iPhone 13 Pro 두 손가락 터치·background·VoiceOver·Dynamic Type·차단/총시간 소진은 미검증이에요. 대표님 확인 필요는 구현 후 실기기 사용감이며 디자인 재승인 질문은 없어요. push/EAS/배포/유료 호출·키·로그인·실제 백업·삭제는 하지 않았어요.

## 독립 리뷰 P2 후속 수정

c7e3의 데이터 동기화 경로에서 이전 뜻 공개 상태가 새 단어 뜻을 passive effect 전에 한 번 commit하는 결함을 재현했어요. `flipped`에 공개 당시 목록 revision과 단어 ID·front·back snapshot을 저장하고, 현재 값이 전부 일치할 때만 뜻과 공개 상태 문구를 렌더해요. 기존 effect 초기화도 유지하지만 숨김 보장은 render 조건에서 해요. hold 10초·blur·중복 통행권 처리와 정책은 변경하지 않았어요.

Copy의 layout commit을 기록하는 회귀시험 5개를 추가했어요. 새 ID, 같은 ID의 뜻 변경, 같은 ID의 원문 변경, 동일 내용의 새 목록 revision, 같은 객체의 내용 변경 모두 수정 전 실패·수정 후 통과했고, 다시 버튼을 눌러야 뜻이 보여요. 최종 트리뿐 아니라 effect 전 commit의 뜻 노출을 검사해요. 독립 재현 원본은 보존하며 본인 증거 폴더의 복사본으로 동일 로직을 실행해요. 후속 SHA·최종 검사 결과는 Leo 보고서와 P2 증거 manifest에 기록해요. 실제 iPhone/VoiceOver는 계속 미검증이에요.
