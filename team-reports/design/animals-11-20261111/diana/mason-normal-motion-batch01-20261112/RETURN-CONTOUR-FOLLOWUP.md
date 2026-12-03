# 복귀 팔 윤곽 최종 후속 · Diana · 2026-11-12

판정: **REVISE_REST_RETURN_FORE_OCCLUSION**. Mason 소스 비교 근거와 기존 원크기 PNG를 대조해 추가 FORE 면의 복귀 가림을 수정 대상으로 수용해요. 승인 idle의 열린 U곡선 자체를 바꾸라는 요청은 아니에요. June의 같은 4 SHA 원인확인 후속 판정도 수신했으며 같은 범위로 최종 판정해요.

|동물/동작|정확 JSON SHA256|좁은 수정 범위|
|---|---|---|
|ferret clap|0d47fbdbc2922f3c5f9ae90a53f7e2d4071d1d5a014c914ee8f55d4a4864f3cd|복귀 양팔 FORE 면 가림|
|ferret yawn|061cf83347fc7278c1ab15ab1e6a87b32180f0dc09c76a82d4c35d3af299e1f5|복귀 오른팔 FORE 면 가림|
|raccoon clap|5f9b5fe7d4668532f3302101d4932d537abe1bd1b81f39dceaf78f9a008a4e82|복귀 양팔 FORE 면 가림|
|raccoon yawn|cfee94d33eeec11e13c80666aa12163b16166a62332444518c770b74425e6721|복귀 오른팔 FORE 면 가림|

## 확인한 근거

- `review/mason-normal-motion-20261112/return-contour-source-comparison/{README.md,SOURCE-COMPARISON.json}`을 읽고 motion JSON4/4 및 비교 idle4/4 현재 해시 일치를 확인했어요.
- Diana가 직접 본 기존 PNG는 ferret/raccoon 각각 `frames/base_idle-light-0.png`와 `frames/clap-light-59.png`, `frames/yawn-light-59.png` 총6장이에요. clap 복귀 양쪽·yawn 복귀 오른쪽에서 idle 윗선이 사라지고 짧은 선 조각이 남아요. yawn 왼쪽 U는 비교 기준으로 유지돼요.
- Mason 소스 비교상 원 PAW 곡선·2.4 stroke·parent/position/scale은 idle과 같아요. f0/f59 원 PAW100 + 앞 FORE fill100 + 추가 boundary0이므로 원선을 가리는 기전과 PNG가 부합해요. 기하 중심선 샘플 46.3%/63.0%는 Mason 계산이며 가림 픽셀 비율이나 Diana의 독립 재계산이 아니에요.
- June `review/june-mason-gif4-20261112/REVIEW.md`의 실행·시간샘플 보고를 읽었어요. Diana가 GIF를 직접 연속 재생했다고 주장하지 않아요. June 실행 오류0/브라우저 종료는 시각 루프 합격과 분리해요.

## 수정 및 승인 경계

원 U·몸/손 크기·색·포즈를 보존하고 rest/return의 추가 FORE fill 표시 구간과 원 PAW/추가 boundary 교대를 맞추는 좁은 수정 방향이에요. opacity 교대만으로 전이 팝까지 해결된다고 단정하지 않아요. 수정 SHA와 root의 실행 순서가 정해지기 전 새 렌더를 요청하거나 입력을 바꾸지 않아요. 기존 4 JSON/GIF·PNG와 고정 cheer 입력도 보존해요.

기존 **PASS_STATIC_KEYPOSE_SCOPE_ONLY**는 당시 축소 주요장 범위의 역사로 유지해요. 현재 복귀 윤곽은 위 4 SHA에서 REVISE이며, full_motion_pass=false·앱 등록 승인0·완료 가산0이에요. 다른 정상 동작 전체 HOLD가 아니에요. cheer R3는 별도이며 본 판정으로 새 실물을 본 것으로 간주하지 않아요.

못 본 것: 정상속도 연속 육안 재생, 프레임 사이 팝, 시각 루프, 전 프레임 gaze, native/실로더. ferret clap은 June 첫 촬영 지연으로 첫 접촉·3회 리듬도 미확인이에요. 대표님 확인 필요: 새 정책 결정 없음. 소스 수정/렌더 일정은 root·Mason 조율 사항이에요.

검사: 기존 파일 읽기·해시 비교만 했어요. 앱/자산 소스 변경·새 렌더·브라우저·서버·테스트·빌드·CPU 점유0. 브랜치 design/diana-concepts-20261111, 문서 작업이며 새 커밋 없음.
