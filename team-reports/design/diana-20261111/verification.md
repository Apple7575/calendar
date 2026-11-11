# 검사 기록 · Diana · 2026-11-11

- 대상: 디자인 문서·오프라인 HTML·검토 스크립트예요. 앱의 `.ts/.tsx`, package, native, 자산 원본은 수정하지 않았어요.
- 기준: `6eaf8152bfcd9c0da2dc96e084761953bed197c2` / `design/diana-concepts-20261111`예요.
- `npm.cmd run typecheck`: `tsc --noEmit`, 종료 코드 **0**이에요.
- `npm.cmd test -- --runInBand src/__tests__/tabFadeSpeed.test.ts src/__tests__/themeAppearance.test.ts src/__tests__/themeRestore.test.ts`: **3 suites / 12 tests PASS**예요. 종료 지연 경고가 나와 이 실행만 중단했어요.
- 같은 세 테스트를 `--forceExit`로 다시 실행: **3 suites / 12 tests PASS, 종료 코드 0**이에요. Force exiting 경고도 남아요. 열린 비동기 핸들의 원인은 조사하지 않았고 앱 코드를 고치지 않았어요. 정상 종료 경고가 없었다고 보고하지 않아요.
- node_modules는 새 설치 없이 기준 저장소 폴더를 가리키는 worktree 전용 junction이에요. 앱 소스는 이 worktree의 고정 기준을 검사했어요.
- `node .../check.cjs`: **168조건 / 9조작 PASS**예요. 3테마·4상태·큰 글자·320/390/844 viewport, 조작 버튼·이유·앨범 빈 주·설정 펼침·책갈피·투명도·동작 줄이기·키보드 탭 선택·마지막 콘텐츠의 하단 가림을 확인했어요. 페이지 오류 0이에요. 세부 JSON과 PNG는 `evidence/`예요.
- `python .../audit.py`: 강아지 3개 규격·부모 참조·유한값·기존 Rey 검증 SHA256 일치, HTML 외부 asset 없음, 세 테마 탭 라벨 대비 계산 PASS예요. 새 Lottie 렌더 검사가 아니에요.
- 탭 선택 글자 대비: 라이트 **5.43:1**, 다크 **9.83:1**, 밤 **7.53:1**이에요. 비선택 글자는 검정/흰 배경 합성 계산의 낮은 값이 각각 **5.06 / 7.50 / 7.97:1**이에요. CSS 산술이며 실제 iOS 광학 재질 측정이 아니에요.
- 육안: 라이트·다크·밤 탭, 다섯 아이디어 기본 화면과 큰 글자 화면을 봤어요. 책갈피 문장의 어색한 한 글자 줄바꿈을 줄이고 다시 캡처했어요.
- 별도 build/lint 스크립트는 package.json에 없어요. 앱 동작 변경이 없어서 전체 Jest·EAS·Expo export는 실행하지 않았어요. 유료 API·로그인·키·실제 백업을 쓰지 않았어요.
- **실기기 확인: 미실행**, `native_iphone_verified:false`예요. iOS 26 Liquid Glass·VoiceOver·Dynamic Type 실동작·실제 가로·햅틱·120Hz·배터리·발열은 확인하지 못했어요.

## 추가 개선 · 비교 검수표

`review-sheet.html`은 검토한 8장 캡처와 강아지 R2 정지 PNG를 포함해요. 강아지를 라이트·다크·밤의 72·120·240pt로 함께 볼 수 있어요. 크기는 검토 조건이며 앱 크기 제안은 아니에요. 재현은 `build.py` → `check.cjs` → `build-review.py` → `audit.py` → `check-review.cjs` 순서예요. 비교 검수표 별도 반응형 결과는 `evidence/review-sheet-check.json`이에요.

## 대표님 확인 필요

첫 배치와 문구 채택, 강아지 P1 비교본 제작 순서만 확인하면 돼요. 미정 결정은 이번에 정책이나 앱 코드로 적용하지 않았어요. Paul에게 넘길 준비 상태이며 merge·push·앱 배포는 하지 않았어요.
