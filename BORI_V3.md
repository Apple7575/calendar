# BORI V3 · 장면 중심 디자인 실험

2026-10-31. 대상 `Apple7575/calendar`. 새 브랜치 `feat/bori-v3-world`.
원본 기능·미커밋 파일 전체 기준점: `backup/pre-bori-v3-20261031`, commit `cd0c714`.
원본 main을 덮어쓰거나 원격에 push하지 않았다. API·DB·Swift·보상 정책 변경 없음.

## 확인하기

- 실제 웹 상태: http://localhost:8082/
- 별도 루틴 샘플: http://localhost:8082/?v3=1
- 60개 동작/3단계 검수: http://localhost:8082/?bori=1
- PC 도구: http://localhost:8082/?manage=1

`v3=1`은 `routine.v1.web-v3-design-review` 저장 공간을 사용하고 클라우드 루틴 동기화를 끈다.
이 모드의 개인 일기·하루 상세·일기 편집 경로는 막았다. 개인 서버 기록은 일반 미리보기에서 확인한다.
샘플 루틴은 실제 사용자 기록으로 간주하지 않는다. 단어 카드 앞·뒷면·음성·평가 로직은 재설계하지 않았다.
기존 학습 화면의 테마와 버튼 형태는 StudyPlayerTheme 범위에서 유지한다.

## 바뀐 구도

| 영역 | V3 구성 |
|---|---|
| 오늘 | 상단 잔액·시간 사용 토글 / 짧은 인사 / 정원 경로의 독립 지점 / 순서 보너스·자유 공부 / 일정 |
| 학습 | 목표와 시작을 먼저 / 책상에서 책 읽는 보리 / 덱 선택·남은 분량·모아둔 단어 |
| 아침·저녁 | 첫 행동을 제목으로 / 낮·밤 침실 / 단계에 맞는 소품 동작 / 고정 완료 버튼 / 순서 패널 |
| 완료 | 파랑 학습·초록 작은 목표·노랑 아침·밤 저녁 / 서로 다른 동작 / 실제 적립·한도 / 즉시 X |
| 집중 | 전체 화면 밤 책상·큰 타이머 / 정지·재개 / 사진 기록으로 이동 / 휴식 스트레칭 뒤 물 마시기 |
| 보리 | 낮·밤 방 또는 정원 / 책·화분·쿠션 상호작용 / 기존 성장과 기록 |
| 기록 | 기능 이름을 쓰는 제목 / 완료 목표 기반 전체 통계 / 달력 아래 실천 요약 / 작은 연결 오류 |
| 일기 | 내용·사진 중심 / 작성 때 B51·저장 성공 B52 / 듣기 B40 |
| 설정 | 빠른 이동 행 / 루틴·앱 권한·보상·학습·소리와 화면·계정·백업·생활 기록 |
| 사용 시간 | 사용 가능 분을 최상단 / 보류·연결·적립 원장 / 보리 소형 보조 |
| PC | 넓으면 3열: 덱 / 검색·음성·카드 / 대상 계정·전송 상태. 좁으면 세로 |

홈 경로는 잠금 단계가 아니다. 아침 게이트, 단어 60분 상한, 순서 60분 보너스,
손글씨 무상한, 작은→전체 차액, 04시 실천일, 기존 진도와 저장 형식은 바꾸지 않았다.
사진 인식→시간 반영은 사용자가 아이폰에서 직접 성공을 확인한 상태다.

## 새 원화와 Lottie

- `assets/bori/world-v3/`: built-in image_gen으로 생성한 배경 PNG 9종.
- `assets/bori/acting-v3/`: 60개 장면 × 기존 성장 3단계 = 180개 JSON.
- `assets/bori/acting-v3/manifest.json`: ID·이름·반복·프레임·소품 원본 목록.
- `scripts/build-bori-world.cjs`: 재현 가능한 벡터 리그·팔 관절·표정·소품 키프레임 원본.
- `src/features/routine/actingAssets.ts`: Metro의 명시적 require 레지스트리.
- `BoriActor`: 화면 포커스·백그라운드 정지·실패 대체·모션 줄이기 정지 포즈.

눈 수정: 흰자 → 검은 눈동자 → 큰/작은 하이라이트 순서로 표현한다.
Lottie는 도형 배열을 뒤에서 앞으로 그리므로 하이라이트를 배열 앞에 둔다.
`boriEyeStyle.cjs`를 생성기와 기본 동작이 함께 사용하며, 정적 대체 이미지도 같은 벡터에서 렌더링한다.
재생성: `node scripts/build-bori-world.cjs`, `node scripts/render-bori-eye-posters.cjs`.

모든 장면은 검수 도구에서 실제 재생할 수 있다. 실제 화면에 연결한 장면과, 앞으로 세부 이벤트에
연결할 수 있도록 제작해 둔 장면을 구분해서 검수한다. 파일 수가 개별 연기의 완성도를 증명하지는 않는다.
성장 장면 B47·B48은 미리보기와 기존 성장 조건이 실제 충족된 경우에만 표시하며,
재생으로 성장 데이터·해금 정책·과거 기록을 바꾸지 않는다.

주요 연결: 홈 B03/B05/B10/B17, 루틴 B11~B20(행동 이름 매핑),
완료 B24/B25/B26/B28/B29/B30, 학습 중간 B35, 집중 B36, 휴식 B38→B39,
듣기 B40, 방 B44/B45·화분 B41·독서 B17, 성장 B47/B48,
일기 B51/B52, 시간 B54/B55, 달력 B56, 백업 성공 B57, 빈 단어 B58, 터치 B06/B07.

테마는 시스템 / 라이트 / 다크를 선택해 저장한다. 시스템을 선택했을 때만 OS의 색상 변경을 따른다.
기존 성장 원본과 celebration-v1 원본을 삭제하지 않았다. 새 배경에는 제목·숫자·캐릭터가 없고,
실제 정보는 RN UI, 캐릭터는 Lottie, 색종이는 UI 레이어에서 각각 표시한다.
일부 대기/탐색 동작은 같은 리그를 활용한 변형이다. 전문 애니메이터의 최종 연기 감수까지
끝났다는 의미는 아니며, 60개 모두 재생해 동작별 개선을 이어갈 수 있다.

## 원화 프롬프트 세트와 출처

도구: built-in image_gen. 참고: 사용자가 제공한 BORI V3 보드 7장을 읽고 장면·색·목적을 해석했다.
보드 이미지를 잘라 UI나 캐릭터로 사용하지 않았다. 새 배경은 문자·캐릭터 없이 생성했고
생성 원본 PNG를 그대로 프로젝트에 복사했다. 외부 서비스의 캐릭터·로고를 사용하지 않았다.

공통 제작 조건: portrait 2:3, polished softly textured children's picture-book app environment,
vivid leaf green / sky blue / peach / yellow, original BORI V3 atmosphere, layered foreground /
middle ground / background, empty space for an animated peach sprout character, no character,
people, animals, text, letters, numbers, logos, UI, buttons or frame.

| 파일 | 장면별 생성 프롬프트 사양 |
|---|---|
| garden.png | Winding cream stepping-stone path, four broad turns and open clearings, sunny garden, daisies, round shrubs, soft peach soil, sky top 15%, full illustration |
| room-day.png | Sunlit tiny reading room, warm wooden floor, window left, bookshelf back right, yellow floor cushion empty lower center, blue oval rug, side table and green mug |
| room-night.png | Same reading-room composition at night, crescent moon and stars, navy/teal/indigo, amber lamp light, empty lower-center cushion |
| bedroom-day.png | Morning tiny bedroom, blue duvet with white little flowers low across bottom 40%, empty center bed, blue analog clock without numerals, plants, sunny window |
| bedroom-night.png | Night bedroom, deep-blue star-pattern duvet low across bottom 40%, empty bed center, warm bedside lamp, books, crescent moon and navy city window, slippers |
| desk-day.png | Front-view blue wooden study desk lower third, blank open notebook center, green articulated lamp left, books, mug, sunny window, empty space between notebook and window |
| desk-night.png | Front-view night study desk, blank open notebook lower third, green lamp with warm pool of light, books left, mug right, navy starry window, empty center |
| celebrate-study.png | Full-screen saturated sky blue, lighter turquoise below, white cloud corners, blue bookmark ribbons and white/yellow confetti around sides, large clean center |
| celebrate-small.png | Full-screen vivid meadow green, soft yellow sunlight, tiny daisies and peach petals along sides, light green foliage lower corners, large clean center |

## 검증과 재현

```
npm.cmd run typecheck
npm.cmd test -- --runInBand
node scripts/build-bori-world.cjs
node scripts/verify-bori-world.cjs
node scripts/check-bori-v3-web.cjs
node scripts/record-bori-v3-motion.cjs
```

마지막 세 스크립트는 이 PC의 Playwright runtime 경로를 사용한다.
영상 도구는 `.expo/playwright-browsers`에만 설치했고 프로젝트 의존성과 네이티브 모듈은 추가하지 않았다.
`PLAYWRIGHT_BROWSERS_PATH`를 그 폴더로 지정하고 실행한다.

아이폰에서 추가 확인: Lottie native 실제 재생·모션 줄이기, 큰 글자·safe area,
앱 전환 후 타이머 복귀, 소리·진동, 실제 스크린타임 게이트·잔액 반영.
이 변경을 EAS Build/Update로 배포하지 않았다. 웹 검토 후 배포한다.

### 이번 검수 결과

- TypeScript 통과, Jest 36개 묶음·234개 테스트 통과.
- 180개 JSON의 부모·레이어 ID와 파일 검사 통과. 60개 모두 성장 3단계 SVG로 렌더링해 오류 없음.
- 모바일 웹 390×844, 작은 화면 320×740에서 핵심 이동·저장·가로 넘침 검사 통과.
- 작은 아침 실제 지급 5분, 추가 학습 실제 지급 5분/한도 미적립 5분, 닫기·재진입 보존 검사 통과.
- 시스템 테마 자동 전환과 수동 다크의 OS 변경 무시 동작 확인.
- PC 검색·음성 미리듣기 오류 없음, 미로그인 전송 비활성화, 좁은 화면 검사 통과.
- iOS 로컬 Hermes 번들·자산 내보내기 성공. 네이티브 실행·실제 기기 모션 검증을 대신하지 않음.
- 핵심 이동 영상과 12개 장면 각 4.1초 재생 영상 기록. `.expo/v3-videos/`.
