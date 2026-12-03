# 홈 선택탭 오목 접합 · June 1차

2026-11-12 · PASS_STATIC_CURRENT_JOIN_CURVE_SCOPE

- 정확 SHA: 7ad4d4a2cb0613a5cfcfac7031cb7146a8245f28
- 브랜치: feature/paul-home-tab-join-20261112, 현재 HEAD 일치·clean을 읽었어요.
- 원본 tree: C:/Users/SSAFY/orca/workspaces/routine/paul/home-tab-join-20261112
- 기준: Diana REVIEW-3f8c322e.md의 REVISE_JOIN_CURVE_ONLY 후속이에요. 이전 전체 승인을 새 SHA로 자동 승계하지 않았어요.

## 직접 본 현재 PNG 판정

동일 tree/.expo/home-join/evidence/의 card-recommend/card-radio/card-radio-middle/card-focus-last 각각 light/dark 390 총8장과 full-radio-dark-390.png, full-recommend-light-390.png 총10장을 직접 봤어요.

|상태|판정|보이는 근거|
|---|---|---|
|추천 첫행·라이트/다크|PASS|선택면 상단은 본체 상단과 평평하게 이어지고 하단만 오목하게 꺾여요. 접합 검정선/빈틈은 보이지 않아요.|
|기본 끝 라디오·라이트/다크|PASS|선택면 상하가 본체에서 오목하게 뻗어나와요. 손글씨 행과 설정 영역을 덮는 형태는 보이지 않아요.|
|집중 추가 뒤 중간 라디오·라이트/다크|PASS|위 손글씨·아래 집중의 고유색을 유지하며 상하 곡선이 선택행 안에서 읽혀요.|
|집중 끝행·라이트/다크|PASS|상하 곡선·오른쪽 둥근 끝이 읽히고 설정 텍스트/아이콘과 겹치지 않아요.|
|전체 홈 대표2장|PASS(접합 문맥)|단일 녹색 CTA와 50%/2/4 열린 진행 원호, 책갈피 색 구분과 하단 nav가 현재 화면에 보여요. 접합 주변 새 잘림/침범은 관측하지 못했어요.|

## 근거와 한계

- git diff 3f8c322e993bee5e13f2facdeeeceb9b56293332..HEAD는 HomeBookmarkCard.tsx와 새 HomeBookmarkSelectedSurface.tsx 두 파일뿐이에요. 새 surface는 76높이/12곡선과 첫행 topFlush 분기, 장식 pointerEvents=none/접근성 숨김이에요. 코드·돈·저장 적합성 판정을 대신하지 않아요.
- source-hashes.json의 두 SHA256과 현재 파일을 대조해 2/2 일치를 확인했어요. Card a84243fd12bbe07774c22effc250924a906ee439b0f3484e2c451fc08b34c350 / Surface 9f19015b5c07f2c5c8e32316b5bad1bbf5267e52e044e5509d343b72406bc702.
- results.json의 작성자 44/44 PASS·errors[]를 읽었어요. 76pt 터치영역/overlap2/행 내부 SVG 범위/가로 overflow0은 작성자 측정 근거예요. 기존6test·tsc0·diffcheck0도 작성자 결과이며 June이 재실행하지 않았어요.
- 브라우저 직접 조작/새 렌더/Metro/전체 시험/앱 파일 수정은 하지 않았어요. 실제 MainTabs 그래프+브라우저 메모리의 신규2source 교체·가짜 기록/session/일정 경계를 가진 제공 캡처의 정적 검수예요.
- 실제 iPhone 픽셀·큰글자·VoiceOver·실제 저장·네이티브 수명은 미검증이에요. native_iphone_verified:false.
- Diana 최종 디자인 판정과 대표님 현재 웹 확인은 별도예요. 사용자 웹 확인 전 build/EAS/export 금지를 유지해요. 이번 검수 CPU 슬롯 사용0, 추가 검사 작업 없이 반납 상태예요.
