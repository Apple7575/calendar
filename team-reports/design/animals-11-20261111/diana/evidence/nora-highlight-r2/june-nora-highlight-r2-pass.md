# 알파카·코알라 하이라이트 R2 · June 1차 통과

2026-11-11 / 대표님 품질 승인 + 하이라이트 보완 지시 / **아래 4개 해시에 한해 June 수정 확인 통과**예요. Diana가 같은 해시를 최종 확인하면 두 종30동작을 진행할 수 있어요. 대표님께 같은 기본형 재승인을 요청하지 않아요. 다른10종의 대표님 승인으로 확대하지 않아요.

|파일|SHA256|bytes|
|---|---|---:|
|alpaca/base/alpaca_idle.json|e61e1d17cca74de6ccd3d645a33399e41d47a133e7fdd4d195577f93dec78e18|25,756|
|alpaca/base/alpaca_wave.json|407b174c3c4d24bc7d8582923e90afcb9f236be8cddb60c406365f6599922176|24,211|
|koala/base/koala_idle.json|0ab826fd33c9c8ca00b5fffc6d77de6af80a515b4932f38b5edda784e8924020|22,765|
|koala/base/koala_wave.json|ea22ea806f26317278f6cbdcef8d91653eff8ea3409bb67d743b431eeb6260c8|21,220|

## 4개 기준 확인

|요청|June가 확인한 근거|판정|
|---|---|---|
|흰 반짝임 가독성|양쪽 동공 안의 큰 밝은 점·작은 보조점이 라이트/다크에서 보여요. 64/96px에서는 큰 점이 주로 읽혀요.|통과|
|흰자와 구분|밝은 흰자는 바깥 고리이고 반짝임은 검은 동공 안쪽이라 연결돼 보이지 않아요.|통과|
|시선 동행|두 반짝임 그룹이 기존 dark pupil 레이어 안에 있고 같은 위치·부모·시선 트랙을 물려받아요. 동공과 따로 월드 좌표에 붙지 않아요.|통과|
|눈감을 때 숨김|idle 44프레임의 감은 눈 렌더에서 반짝임이 남지 않아요. 같은 pupil 불투명도를 물려받는 구조도 확인했어요.|통과|

## 독립 검사·관찰

- 새 JSON을 June 해시 폴더에 복사해 lottie-web5.13.0으로 직접 렌더했어요. 0·15·30·44·59프레임의 라이트/다크/투명, wave15와 작은 표시를 직접 봤어요. 프레임 진행을 확인했어요.
- **새 반짝임 그룹만 제거하면 이전 June 통과 R1 JSON 전체와 동일**함을 독립 비교했어요. 모양·비율·색·기존 애니메이션 트랙은 바뀌지 않았어요. 각 pupil당2그룹, 양눈 총4그룹이에요.
- 4개 모두 현재 파일 SHA와 스냅샷이 같고, 로딩 오류0이에요. RGB/알파 모든 채널 기준 0↔59 PNG 최대 차이가 라이트·다크·투명 모두0이에요. 512×512·30fps·2초, 각40,000B 목표 이내예요.
- Nora의 HIGHLIGHT-R2-REVIEW·highlight-change-validation·highlight-pixel-validation도 읽었어요. Nora의 시선(+3,-2) 이동 probe와 감은 눈 검출0은 제작자 실험 근거이며, June의 독립 JSON 비교·실물 렌더와 구분해요.
- 작은 보조점은64px에서 약해지지만 큰 반짝임은 동공 안에서 보여요. 실제 iPhone13Pro의 pt·재생·메모리·성능은 확인하지 않았어요. `native_iphone_verified:false`예요.

## Diana에게 전달할 증거

- `highlight-review-contact.png`: 큰 반짝임·다크·감은 눈·wave·64/96px예요.
- `highlight-structure-independent.json`: 기존 JSON과의 독립 전체 비교·pupil 부모/불투명도/위치 트랙이에요.
- `highlight-independent-validation.json`: 현재 해시·오류·세 배경의 모든 채널 끝점 검사예요.
- `renders/alpaca/`, `renders/koala/`의 위 SHA 앞12 하위 폴더: JSON 스냅샷·PNG예요. 같은 폴더의 preview.html은 플레이어·JSON 내장 재생본이에요.
- 제작자 폴더를 수정하지 않았어요. 전체60동작 검수·앱 적용 통과가 아니에요. **Diana 최종 수정 확인과 이후 동작 실물 검수는 별도**예요.
