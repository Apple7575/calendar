# Grace original20 · Diana 정적 범위 최종 · 2026-11-12

**PASS_STATIC_SAMPLED_POSES 5 / REVISE 15 / full_motion_pass 0**

June exact20 1차 뒤 같은20 JSON SHA별로 최종 판정해요. branch feature/grace-animals-nonrotation-20261112, base99b7dd09ae2345c38c3c48f5a11c76ff32228fac, source commit 없음. 미커밋 소스는 아래 EXACT-VERDICTS.json의 각 SHA로만 묶어요.

|범위|정적 최종|
|---|---|
|owl/turtle/dog rock_side_to_side 3개|PASS_STATIC_SAMPLED_POSES|
|dog lick_paw/scratch_ear 2개|PASS_STATIC_SAMPLED_POSES|
|owl/turtle/dog sit/loaf/lie_down 9개|REVISE_JOIN_CONTOUR|
|owl/turtle/dog head_tilt 3개|REVISE_JOIN_CONTOUR|
|turtle lick_paw/scratch_ear 2개|REVISE_JOIN_CONTOUR|
|owl scratch_ear 1개|REVISE_EXPOSED_LEG_CONTOUR|

## 직접 확인과 수정 범위

회사 review/animals-11-june-review/grace-original20-r15-render-20261112/REVIEW.md·VERDICTS.json을 읽었어요. Diana는 각 판정의 confirmed_original_frames 원크기18 PNG 전부와 PASS5의 16포즈 light 접촉표5 PNG를 직접 봤어요(총23). June의 다른15 light 접촉표·owl sit dark 열람을 Diana 직접 열람으로 표시하지 않아요. 현재20 JSON과 원크기18 PNG 해시가 각각20/20·18/18 일치했어요. June의 총155해시 불일치0은 June 제공 근거로 구분해요.

- sit/loaf/lie_down9개: f12에서 머리판의 수평 끝이 몸통 옆과 만나는 외곽에 계단·홈이 보여요. 투명 배경 PNG의 검은 표시만으로 목 전체 투명 분리나 알파틈을 확정하지 않아요. 머리 아래 수평 절단 인상과 옆 외곽 접선/가림 연결을 수정 대상으로 수용해요.
- head_tilt3개: f52.5의 왼 목 외곽 꺾임/단차를 확인했어요. 머리와 눈이 함께 기우는 의미는 읽히므로 연결부만 좁게 정리해요.
- turtle lick/scratch2개: f25 접촉은 읽히지만 머리와 몸/등껍질 경계의 평평한 끝·사각 홈이 남아요. 접촉 자체를 전면 부정하지 않고 연결 외곽을 수정해요.
- owl scratch: f12 몸 왼쪽 아래 가는 주황 V가 접힌 다리보다 삼각선처럼 튀어나와요. f25 귀 접촉은 있으나 발까지 연결이 몸에 묻혀요. 노출 무릎/발목 외곽과 숨은 구간을 구분하는 항목이에요.
- PASS5: 해당16포즈에서 좌우 흔들기/발 지지·감은눈 표현 또는 dog 혀-앞발/귀 옆 앞발 접촉이 읽혀요. dog f25 원크기에서도 별도 목 절단/눈잔점 차단점을 보지 못했어요. 정상속도 행동 완성 승인으로 확대하지 않아요.

owl lick_paw=부리 깃다듬기 의미승인은 유지하되 이번20에 없는 R16/추가37 실물 판정에는 포함하지 않아요. 기본형/색/눈/fit·다른정상 승인과 제작자 원본/실패근거를 보존하고 새 전체 HOLD·즉석 수정/재렌더 지시는 없어요.

## 완료와 검사 경계

전체motion 최종/앱등록/완료가산0, native_verified=false예요. 정상속도 연속육안·전67프레임 원크기·전이팝·정밀접촉시간·시각루프/native/실로더는 미검증이에요. 기술 endpoint 일치와 정적 표본 PASS는 전체motion/등록 허가가 아니에요.

Diana branch design/diana-concepts-20261111 문서작업/새커밋 없음. 기존 실물 읽기·해시만, 새브라우저/렌더/서버/tests/CPU/앱수정/merge/push/build0. 대표님 확인 필요 새정책 없음. 다른 업무 전체 끝을 뜻하지 않아요.
