# 이상해요 UI 후속 · Diana 최종 · 2026-11-12

**PARTIAL_PASS_REVISE_TOAST_HEADER_CLEARANCE**

정확 `c700f76608d395efc4f743c9686f46a4718238d7` / `feature/paul-strange-integration-20261112`에 한정해요. 같은 SHA June 1차 REVIEW.md·VERDICT.json을 읽고 기존 9 PNG 직접 열람 결과와 대조했어요.

|범위|최종 판정|
|---|---|
|Records 오늘 light/dark 2장|PASS_STATIC_CURRENT_SCREEN|
|Focus 사진 찍고 마치기/휴식 분리 1장|PASS_STATIC_CURRENT_SCREEN|
|EarnedReward 첫 단계/다음 단계 2장|PASS_STATIC_CURRENT_SCREEN|
|저녁 하루 마무리 진입 1장|PASS_STATIC_CURRENT_SCREEN|
|Study 영어 포함5주제 노출|PASS_STATIC_SUBJECT_VISIBILITY_ONLY|
|Study 헤더·공통 토스트 위치 3장|REVISE_TOAST_HEADER_CLEARANCE|

## 필수 수정은 위치·간격만이에요

`study-focus-subjects.png`에서 실제 ‘학습’ 헤더 아래가 동기 토스트에 가려져요. `toast-reward.png`·`toast-motivation.png`도 예시 제목/설명을 덮어요. 보이는 동안 공통 헤더를 가리는 배치는 최종 수용하지 않아요. 작성자의 4초 소거 관측은 이 가림을 해소하지 않아요.

토스트 문구·지속시간·receipt/보상 조건·controller를 보존하고 화면의 safe area와 공통 헤더/주요조작부를 고려해 위치·간격만 좁게 고쳐 주세요. 단순 고정 offset으로 다른 화면의 CTA를 가리지 않게 해요. 정확 수정 SHA에서 토스트가 켜진 Study 헤더와 토스트 유형의 겹침 해소 범위만 후속 확인하면 돼요. 새 전체 시안/정상6장 재검사/정책 변경 요청은 아니며 렌더 슬롯은 root 조율 사항이에요.

선행 PRE-REVIEW의 ‘필수 수정점 미관측’은 June 1차 전의 잠정 관측이에요. 같은 기존 실물의 헤더 가림을 필수 수정으로 확정하는 본 최종 판정이 우선해요. 정상6장과 Study 영어 노출 수용을 전체 HOLD로 바꾸지 않아요. Study 4탭·viewport 밖 CTA 전체 확인 또는 실제 전체 복귀 완료도 주장하지 않아요.

## 증거와 한계

기존 HEAD/clean 및 PNG9/9 해시는 선행 검토에서 직접 확인했어요. 55 runtime source 연결·웹3+4동작0오류·관련19+21+12 유효52·type0/static0은 root 작성자 근거이며 Diana의 새 코드/돈 검증이 아니에요. 첫 묶음 캡처 당시 HEAD1fa82e2c…는 보존하며 c700에서 새 캡처한 것처럼 표시하지 않아요.

실제 RN 하위소스+기존8359 graph·합성 기록/계정/nav scaffold의 390 정적 화면 범위예요. 실제 카메라·원장/지급·전체RootNavigator·native/iPhone13Pro·VO/DynamicType·키보드·OS복귀는 미확인이에요. 토스트 예시 숫자는 실제 지급 판정이 아니에요. 목표 Night행 제거/일기 목적지와 실제 단계 unmount/callback은 작성자 근거와 분리해요.

Home d2c6edff 높이 최종은 별도 보존해요. 새 브라우저/렌더/tests/서버/CPU/앱수정/merge/push/build0. Diana 문서 branch design/diana-concepts-20261111 / 새커밋없음. 대표님 확인 필요: 새 정책 결정 없음, 웹/실기 확인은 별도예요.
