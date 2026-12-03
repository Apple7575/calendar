# June 작업 보존 · 2026-11-11

동물 10마리 1차 시각 검수 신규 우선 요청을 받아 여기까지 보존해요. **BL-62와 화면 수정은 아직 완료·커밋하지 않았어요.**

- 브랜치 `feature/june-bl62-gallery-a11y-20261111`, HEAD `6eaf8152bfcd9c0da2dc96e084761953bed197c2`예요.
- 작업 폴더 `C:/Users/SSAFY/orca/workspaces/routine/june/gallery-a11y`예요.
- 비교 기준 사본 `../gallery-a11y-build58`은 detached `cdfb30fc`예요. 원본 저장소의 미커밋 작업은 건드리지 않았어요.
- 기준 커밋의 주요 12화면 × 2테마 24장: `b59-{light,dark}-{01..12}.png`예요. 수정 전 기준 촬영이며, 빌드 58 촬영·비교 index.html은 아직 없어요.
- `accessibility/measurements.json`: 56개 화면·상태 × 4조건 = 224회, 위/아래 PNG 448장이에요. 세로 390×844 1.3/1.6배, 가로 844×390 1.0/1.6배예요. 웹 글꼴·줄높이 확대 모사이며 iOS Dynamic Type 검증은 아니에요.
- `recheck/`: 수정 후 13개 화면 × 4조건 = 52회예요. 숨겨진 탭은 측정에서 제외하고 실제 열린 route도 확인해요. 존재하지 않는 More는 원본 결과에서 제외해야 해요. 초기 측정의 숨겨진 탭·스크롤 영역과 고정 footer 겹침 후보는 그대로 버그 수로 세면 안 돼요.
- 수정 파일은 `BuildCheckScreen.tsx`(빌드 선택 가로 스크롤), `PriorityHomeScreen.tsx`(요약 이름 줄바꿈), `RecordScreens.tsx`(달력 가운데 제목 폭 제한)예요. 보상 규칙은 그대로예요.
- 마지막 `BuildCheckScreen.tsx`의 항목당 최소 폭 128 추가는 재시작·재촬영 전이에요. 최종 수정 사진이 아직 없으므로 수정 완료로 표시하면 안 돼요.
- 검사: 초기 tsc 통과 / buildChecklist59·guidedStepNavigation·guidedTimerOvertime 12개 통과. 1차 수정 뒤 tsc 통과 / buildChecklist59·recordCheck 10개 통과. 마지막 최소 폭 추가 뒤에는 tsc·관련 테스트를 다시 읽어야 커밋할 수 있어요.
- 8097 서버는 신규 우선 작업 전 종료했어요. branch·worktree·파일 삭제, merge·push·빌드·배포는 없어요.
- 다음 순서: ① 빌드 58을 8097에서 `node ../gallery-a11y/scripts/june-capture.cjs shoot b58`로 촬영 ② 작업 사본 서버 재시작 후 최종 세 곳 재검증 ③ 실제 기록 필요 화면·미등록 route를 구분한 표 ④ 비교 HTML·PNG 수/크기 검사 ⑤ tsc·관련 테스트 후 커밋·보고예요.
- 촬영 서버 환경: `CI=1`, `EXPO_NO_DOTENV=1`, `EXPO_NO_DEPENDENCY_VALIDATION=1`, `EXPO_OFFLINE=1`예요. 새 브라우저와 외부 요청 차단만 사용해요.
- 대표님 확인 필요: 실기기·권한·키보드·계정 데이터 화면, 밤/집중 전용 팔레트, 예시 기록 기반 밤 홈 근사예요. native_iphone_verified:false예요.
