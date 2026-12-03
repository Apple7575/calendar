# ferret clap R4 · Diana 최종 범위 분리 · 2026-11-12

정확 JSON SHA256 `b7b1c069e66325fe39d3445fc7c68268af2431ecd0e73c55d23523068675119c`에 한정해요. source/snapshot 두 JSON 및 GIF SHA256 `bbbfbf5781875b0de783587ce25b71bd4aa7c9f07a5038425eb854c2904f6e47`의 현재 일치를 직접 확인했어요.

|범위|최종 판정|
|---|---|
|f0/f59 원 U 복원|PASS_STATIC_REST_RETURN_U_ONLY|
|f4→5, f54→55 팔 교대|REVISE_SWITCH_POSE_DISCONTINUITY|
|정상속도 팝 강도·리듬·시각 루프|미검증 / full_motion_pass=false|

June 같은 SHA REVIEW.md와 maker JUNE-FIRST-HANDOFF.json을 읽고, 회사 review/mason-normal-motion-20261112/rest-return-r4-first-render의 idle-vs-rest-return.png·clap-switch-boundaries.png 비교판2장과 frames/clap-light-{4,5,54,55}.png 원크기4장을 직접 봤어요. Mason 동일SHA 분리판정 인계도 수신했어요.

f0/f59에서 양쪽 U의 윗선/손끝이 다시 읽히므로 이전 FORE 가림은 끝점 정적 범위에서 해소됐어요. 픽셀 완전동일·전체 전이 승인이라는 뜻은 아니에요. f4→5는 짧은 U에서 더 길고 기울어진 팔로 손끝/상단 윤곽이 즉시 바뀌고, f54→55도 긴 선에서 원 U로 줄어드는 차이가 보여요. 정상속도에서의 팝 강도는 재생하지 않아 판정하지 않아요.

후속 방향은 교대 전후 손끝·폭·상단 윤곽이 같은 자세로 연결되도록 키포즈부터 맞추는 범위예요. 끝점 복원과 승인 idle 열린 U를 유지하고 기본형 비율/색/눈/fit은 바꾸지 않아요. 기술 끝점 PASS만으로 현재 motion을 수용하지 않아요. 지금 source 수정/추가렌더/다른 R4·cheer 실행 허가는 아니며 root가 후속 범위를 정해요.

기존 원본·old4 정적 수용 역사·R4 현재 자료·고정 cheer SHA는 보존해요. 타 정상 동작 전체 HOLD 없음. 앱등록 승인/전체motion PASS/완료 가산0, Theo 등록 소유 유지예요.

검사: 기존 PNG6장 열람·해시 비교만 했어요. 새CPU/브라우저/렌더/서버/tests/앱수정0. 못본것 정상속도 연속재생·리듬·루프·전프레임 gaze·실로더/native/iPhone. 대표님 확인 필요 새정책 없음, 후속 범위 root 조율. Diana branch design/diana-concepts-20261111 / 새커밋 없음.
