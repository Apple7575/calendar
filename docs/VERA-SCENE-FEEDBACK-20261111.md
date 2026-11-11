# Vera 비벌점 3경험 · 2026-11-11

기준 4b2af79d / feature/vera-scene-feedback-20261111 / driftfish/scene-feedback예요. 고정 계약은 Desktop/routine-portfolio/team-reports/contracts/scene-feedback-v1.md예요. Felix는 공용 overlay/provider/root/벌점, Vera는 아래 leaf UI만 소유해요.

## 트리거와 문구

|경험|실제 트리거|문구/핵심결과|닫기/다음|
|---|---|---|---|
|집중 시작|FocusRampStart.start의 새 focus 저장 성공 후. 저장된 timer id가 시작한 id와 일치할 때|지금은 한 가지만 / 실제 저장된 계획 한 줄(없으면 과목) / 친구와 함께, 눈앞의 한 가지부터 시작해요.|닫기 / 타이머로 가기|
|집중 후 휴식|FocusTimerScreen.onBreak의 takeEarnedBreak 저장 성공 후 실제 focus→break 전환|잠깐, 숨을 고를까요 / 확정 breakSeconds의 쉬는 시간 / 어깨 힘을 풀고 편하게 쉬어요.|닫기 / 휴식 타이머 보기|
|복습 마무리|StudyScreens.answer의 updateNow Promise 성공 후 completed가 실제 증가하고 total에 도달한 기존 분기|이번 학습을 마쳤어요 / 확정 완료 N장 / 저장된 batch의 단어 예시 최대 3개 + 실제 이번 채점 적립분(0이면 생략)|닫기 / 학습 화면으로|

집중은 한 가지를 강조한 진한 남색, 휴식은 낮은 대비의 편안한 청록 계열, 복습은 밝고 차분한 결과 요약으로 구분해요. 노란 축하 화면의 색/폭죽을 복사하지 않아요. 이 방향을 구현하는 공용 렌더러는 Felix 소유이며 leaf는 kind/title/result/detail만 전달해요. 별도 호흡 Lottie나 자동 타이머는 만들지 않아요.

대표 시안은 docs/scene-feedback/preview.html이에요. 정적 문구 예시이며 앱과 연결된 성공 증거는 아니에요. 새13종 중 C08 owl idle을 동행친구 예시로 사용해요. 한 번에 화면 하나·Lottie 하나만 생성하며 숨김/모션 줄이기에서는 정지해요. 실제 배역/동작은 Ian+Felix 계약으로 정해요.

## 중복과 저장 경계

- 고정 key: focus-start:timer.id / focus-rest:timer.id / review-complete:기존 day·mode·deck·batch·completed 키예요. 호출 시각이나 임의 UUID로 UI 키를 새로 만들지 않아요.
- 처음 시작 성공만 안내하고, 타이머 재열기·일시정지 해제·휴식 건너뛰기·휴식 종료 재개·화면 재진입에는 집중 시작을 띄우지 않아요.
- 휴식 버튼이 눌렸어도 실제 상태가 그대로거나 저장 실패면 표시하지 않아요. UI 표시/닫기는 저장/지급 함수를 다시 부르지 않아요.
- 기존 StudyFinishedCelebration은 동일 완료 트리거에서 더 이상 mount하지 않고 공용 이벤트로 대체해요. 기존 wordStep 축하도 완료 분기와 else 관계를 유지해요. inline 완료/보상 내역은 유지해요.
- review의 기존 gained는 확정 저장 콜백이 이미 구한 값만 표시해요. 새 보상 계산/합산/상한/정책/저장 필드는 추가하지 않아요. 완료나 샘플 단어를 암기 성공으로 표현하지 않아요.
- show false는 재시도하지 않아요. 기존 축하·다른 모달과의 전체 상호배제, 뒤로/백그라운드 정리, 큰 글자·VoiceOver·reduce-motion은 Felix 공용 API의 책임이고 통합 확인이 필요해요.

## 세부 소유

Vera: FocusRampStart.tsx 시작 성공 UI 구간, FocusTimerScreen.tsx onBreak UI 구간, StudyScreens.tsx 완료 UI 구간, 신규 nonPenaltyScenes.ts 및 관련 leaf 시험/이 문서. 같은 FocusTimerScreen의 벌점 onFinish 등은 Felix 소유이며 Vera는 수정하지 않아요. StudyFinishedCelebration.tsx는 기존 파일을 그대로 보존해요. ExperienceOverlay/experienceFeedback/ExperienceFeedbackProvider/RoutineProvider/nav/root/animalSceneRoles/animalPresentation/animalCast/AnimalMascot는 수정하지 않아요.

## 검증 기준

실제 버튼→저장 대기 동안 없음→성공 후 1회, 실패/상태변화 없음/빠른 두 번/재진입 없음, 기존 축하와 새 이벤트 동시호출 없음, 닫기 이후 원장 불변을 가짜 저장으로 확인해요. 기기 저장·보상 함수를 변경하지 않아요. 시안 390·큰 글자·다크/모션 줄이기와 실제 앱 통합, iPhone 13 Pro 검증은 구분해요. build/push/merge/유료 호출은 하지 않아요.

## 最終 leaf 実装・検証

- 1차 확대 검사: 관련 8파일 78/78 PASS, presentation helper line 100%/branch 87.09%예요. studyTabSwitch는 통과했지만 기존 StreetWordSearch mock의 FeatureBoundary console 경고가 있었어요. 실제 앱 오류가 없다는 검증으로 확대하지 않아요.
- 전체화면 활성 때 FocusTimer의 뒤쪽 FocusMascot과 FocusStart의 CharacterPeek를 mount하지 않아요. StudyScreens는 MascotVisible=false로 뒤쪽 동작을 정지해요. 공용 overlay 자체의 한 개 Lottie·백그라운드 정지·새13종 적용은 Felix/Ian 통합 검증 범위예요.
- 시안 QA: 격리 Chrome/CDP, 외부 HTTP(S) 차단, 390×844에서 focus/rest/review × light 또는 dark+large 6/6 PASS예요. 가로 overflow 없음·SVG 1개·reduce-motion 정지·닫기 즉시 숨김/정지를 검사했어요. 대표 PNG도 직접 확인했어요. 큰 글자 제목의 한글 어절 줄바꿈을 보완했어요. 정적 HTML 예시의 검수이며 네이티브 앱 검증이 아니에요.
- 처음 시안 runtime JS의 줄바꿈 구문 오류를 node --check/빈 화면으로 발견해 수정했어요. 수정 후 6개 모두 실제 렌더링됐어요. 타 작업 Chrome profile은 건드리지 않았어요.
- 재현: `node docs/scene-feedback/check-preview.cjs C:/Users/SSAFY/orca/workspaces/routine/driftfish/scene-feedback-evidence`. 결과 preview-qa.json 및 *-390.png, coverage는 해당 evidence 폴더에 보존해요.
- Felix 공용 3파일은 원본을 수정하지 않은 검증용 스냅샷으로만 tree에 있어요. Vera 커밋에는 포함하지 않아요. 최종 병합/앱 연결에는 Felix의 공유 API·provider/root·상호배제 및 Ian 배역 구현이 필요해요. 공용 구현의 최신 상태/최종 통합을 Vera 테스트 통과로 대체하지 않아요.
- 앱 root 설치/실제 overlay의 시각/VoiceOver/계정 전환·복수 화면 modal 경쟁, iPhone13Pro는 미검증이에요. June 1차→Diana 최종 시각 검수도 별도 필요해요. build/push/merge는 하지 않았어요.

최종 고정 의존성: Felix e42fa6f809b0b59685e78b4b7322f5ee67e3b2f7의 experienceFeedback.ts/ExperienceFeedbackProvider.tsx/ExperienceOverlay.tsx 및 Ian animalSceneRoles.ts, 총 4파일을 검증용으로만 참조했어요. 초기 스냅샷은 evidence/initial-dependencies, 최종 exact SHA-256 목록은 evidence/dependency-snapshots.json에 남겼어요. Felix가 공용 파일 커밋 제외와 복습 모달 교체/FocusTimer onBreak 구간 소유에 동의했어요.

최종 결과는 pinned 의존성 기준 tsc 오류0, 핵심 leaf 3파일 29/29 PASS, 시안 6/6 PASS예요. 마지막 29개는 뒤쪽 집중 Lottie unmount와 타이머 재열기 무표시를 추가 검증한 결과예요. 앞서 8파일 78/78의 확대 회귀도 통과했어요. 현재 공용 Overlay e42fa6f8의 배경/레이아웃은 여전히 공통이며 시안의 kind별 색/정보 위계 적용은 Felix에게 넘겨요. 서로 다른 title/result/detail은 leaf에서 이미 전달해요.

연결 범위: 새 집중은 FocusRampStart.start 경로, 휴식은 FocusTimer.onBreak, 학습 완료는 StudyScreens.answer 저장 완료예요. 예약 시작/휴식 재개/일시정지 해제 등 FocusTimer.onPause 경로는 이번 소개 팝업에 추가하지 않았어요. 반복 전환을 방해하지 않는 안전한 기본값이에요.
