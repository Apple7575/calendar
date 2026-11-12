# Sophie N2 + selection 결합 준비

2026-11-12 · 코드와 좁은 회귀 검사를 완료했어요. 독립 재판정·root 통합 승인은 대기예요.

- tree: `C:/Users/SSAFY/orca/workspaces/routine/bladderwrack/longradio-n2-integration-20261112`
- branch: `feature/sophie-longradio-n2-integration-20261112`
- HEAD/base: `3bf94387babdf9d4d942a8ea16bb1a01d55c94ca`
- selection source: `764c9d04f75fd2e09184c027f00d3466aa49351c`

N2 source의 LongRadioBody·Preview·기존 단어 보기 시트는 유지해요. Controls/Player에 selection UI를 수동 결합하고 unit을 진행·이전다음·Row·큰 글자·명시 복귀에 전달했어요. 원문/음원 구간은 재분할하지 않아요. 기존 N3와 N2 content/quiz/audio/player/Provider/myWords/ExperienceModal 인프라는 수정하지 않았어요.

Felix P2에 따라 신규 LongRadioWordSheet도 react-native의 Modal 대신 `ExperienceModal as Modal`을 가져와요. 기존 Screen alias만 유지한 수정이 아니에요. helper와 신규 Row는 selection source 그대로예요. 저장 시트의 동작 변경은 alias 연결 한 건이고 저장/중복/취소/오류 계약은 그대로예요.

회귀 소스에는 기존 N2 선택→해당 queue 시작→active 원문 복원 시험을 유지했어요. 실제 n2-09 구간을 사용해 selection 입력과 큰 글자 원문이 재생 진행 중 유지되는 시험을 추가했어요. 신규 시트가 실제 공용 host를 점유하고 조건부 unmount 뒤 native onDismiss까지 점유를 유지하는 시험도 통과했어요. host 판정은 React renderer 가짜 native callback 시험이며 실제 iOS dismiss 확인은 아니에요.

## 검사 결과와 남은 계약

Records CPU 종료 후 Paul이 슬롯을 배정했어요. 기존 로컬 node_modules junction을 사용했고 설치/유료 호출은 없어요. 아래 명령의 결과를 읽었어요: typecheck exit0, Jest 4 suites / 29 tests PASS, 61.311초예요. 기존 전체46개를 반복하지 않고 변경 연결 범위만 검사했어요.

```powershell
npm.cmd run typecheck
npm.cmd test -- --runInBand src/__tests__/longRadioScreen.test.ts src/__tests__/longRadioWordSheet.test.tsx src/__tests__/n2LearningContent.test.ts src/__tests__/experienceModalLifecycle.test.tsx
```

최종 actualfixture는 이 worktree에서 제공한 앱/root host를 사용해야 해요. 이전 764c9d04 서버/캡처를 재사용해 결합본 PASS로 표시하지 않아요. Paul이 허용한 슬롯/포트에서 가짜 priorityDemo 데이터·외부 요청 차단으로 다음을 확인해요: N2 편선택/active 재진입·구간 표기, 대본→입력→미리보기→저장/중복/취소, 재생 진행 중 캡처 원문 고정, 큰 구간 끝까지 스크롤/명시 복귀, 기존 N3 동일 흐름, 라이트/다크390·가로844·웹 글자 배율. native onDismiss/iPhone 선택·키보드·VoiceOver·실음원 검증과 구분해요.

기존 N2 fixture 연결은 실제 n2-09 프로그램의 화면 회귀, 실제 10편/120구간 번들 파일 연결, App.web의 n2Demo→RoutineProvider→ExperienceNativeModalHost를 확인했어요. 새 Metro/브라우저 실행은 없고 결합본 브라우저 actualfixture는 미완료예요.

Felix의 기존 저장 source PASS/계약 PASS와 June의 기존 exact-SHA 웹 leaf PASS는 보존해요. 신규 Row·helper와 저장 시트 본문은 원 후보와 같아 기존 leaf 근거를 참고할 수 있어요. N2 긴 구간/unit 및 alias의 root 공존 경계는 새 결합이므로 기존 화면 PASS를 자동 승계하지 않아요. Diana 자신의 최종 판정은 확인하지 못했어요. 대표님 확인 필요: Felix/Ada 최종 SHA 독립 재판정, 결합본 브라우저 actualfixture/최종 화면 판정, root의 수동 통합·빌드 여부예요.
