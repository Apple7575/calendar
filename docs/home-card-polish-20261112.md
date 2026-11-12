# 홈 카드 시각 수정 후보

기준 develop `2227a29e959a6aee219d0df516001b91336b02dc`. 별도 `feature/paul-home-card-polish-20261112`에서만 작업해요. root/calendar·build60·main·타인 WIP는 수정하지 않아요. 빌드/EAS/export/merge/push 없음.

## 화면

- 다크 홈 카드만 로컬 ThemeOverride로 `#2B2F33` 차콜을 사용해 검정 페이지와 분리해요. 전역 테마·주 CTA의 브랜드 녹색·위험 의미는 유지해요.
- 카드와 우측 레일 gap0. 선택 책갈피는 본문과 같은 surface를 왼쪽2dp 겹쳐 경계를 덮어요. 선택 책갈피의 바깥4dp 돌출 공간을 레일에 미리 예약해 가로 넘침을 막아요.
- 선택은 filled icon/font800/바깥쪽 짧은 accent로 표시하고, 비선택은 outline/font500과 기능별 절제된 tint를 사용해요. 접합부 안쪽에는 stripe를 넣지 않아요. 전환 애니메이션을 추가하지 않아요.
- 열린 원호는 본문 오른쪽/주 CTA 위에 두고, 큰 글자·좁은 열에서는 아래로 wrap해요. 기존 승인 캐릭터 source/fit/크기는 조정하지 않아요.

## 데이터와 경로

진행률은 부모 PriorityHomeScreen의 기존 `finished`, `entries.length`, `ready`, `error`를 한 줄로 전달해요. 부모 집계 정의는 변경하지 않아요. 아침/단어/운동/저녁4항목이고 `useRoutine().dayKey` 기준이에요. 표시 라벨은 ‘오늘 루틴과 학습’이며 확인 전/비정상 분모는 미확인으로 표시해요. error만 있는 경우 저장된 진행 수를 없애지 않아요. 집계·원장·보상·저장 쓰기를 새로 만들지 않아요.

기존 책갈피 ID/key/default3개/최대선택4개와 저장 실패·취소·읽기 실패 잠금을 유지하며 후보만12개로 늘렸어요. radio ID는 유지하고 표시만 ‘긴 라디오’로 명확히 해요. 통근 라디오/문장 문제는 기존 CommuteRadio/JapaneseQuiz 화면, 집중/말하기/콘텐츠는 실제 Study 내부 focus/speak/content에 연결해요. section 요청은 허용값을 확인하고 setParams(undefined)로 일회 소비하여 같은 책갈피 재진입을 반영하고 내부 선택/돌아가기를 옛 요청이 덮지 않게 해요. 숨은 pane memo/기존 시작·벌점·저장 콜백은 변경하지 않아요.

## 확인

- 타입 검사 PASS. 관련 `homeBookmarkCard.test.tsx` 한 파일6개 PASS, diff --check PASS.
- 실제 MainTabs→PriorityHomeScreen 전체 RN 웹을 390×844 light/dark에서 확인했어요. 메트릭·지갑/날짜·책갈피·하단 루틴·실제 하단 탭을 포함해요. 추천/단어/손글씨/긴 라디오/설정과0/4·2/4·4/4 상태를 확인했어요.
- 원호0%/50%/100%, pageerror0, 가로 넘침 없음. 실제 웹 경로로 focus 반복 진입·내부 선택이 옛 요청에 되돌아가지 않음·speak/content 진입을 확인했어요.
- seam DOM: main.right304 / selected.x302, 겹침2dp, 양쪽동일RGB(43,47,51), border0, selected.right374=root.right374. 수정 전 측정도 gap0/border0였으므로 특정기기 검은 선 원인을 border라고 단정하지 않아요. 독립 경계/배율 영향을 피하는 native style 겹침으로 보강했어요.
- 증거: 이 worktree `.expo/home-polish/evidence/`의 full-home/card/picker PNG, `polish-result.json`, `route-result.json`, `seam-before.json`, `seam-after-radio.png`.
- URL `http://127.0.0.1:8359/?full=1&theme=dark&state=partial` (light/zero/complete 가능). 기존 자기8359만 순차 재사용하고 다른 서버는 건드리지 않아요.

preview는 실제 앱 소스와 공개 가짜 RoutineContext/일정·세션 hook을 사용하며 백엔드를 차단해요. 안내 bar는 제품 바깥 preview에만 있어요. 단어/라디오 원본 사용자 데이터나 실제 보상을 쓰지 않아요. iPhone/VoiceOver/네이티브 픽셀·성능 미검증이고 CEO 웹 확인 전 빌드하지 않아요.

Taste와 ECC/RN 지침을 적용했어요. AGENTS의 app-screens.md 참조는 실제 설치 경로에 없는 stale 경로로 root가 확인해 기존 native 원칙과 읽은 Taste로 진행했어요. SDK54 공식 문서는 이 작업 앞선 동일 세션에서 버전 소스까지 확인했고 SDK/의존성 변경은 없어요.
