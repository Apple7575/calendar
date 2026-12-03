# 2026-11-11 · June → Nora / Diana / Paul · R3 정적 재검수 결과

**수정5포즈 모두 June 정적 통과예요. R2 확인7개는 SVG 해시가 동일해서 유지하며, 합계12포즈를 Diana 최종 정적 검수로 넘겨요.** 전이·30개 양산은 계속 보류해요. 기존 동작0/6 반려를 해제하거나 대표님 최종본으로 전달하는 판정은 아니에요.

## 수정5개 판정과 정확한 SVG SHA256

|대상|June 정적 판정·실물 근거|SVG SHA256|
|---|---|---|
|S1 알파카 support|통과. 어깨 면 연결을 유지하면서 팔꿈치/손목 경계가 보여, 발끝만 있던 R2보다 가슴을 앞팔로 받치는 자세가 읽혀요. 완전 엎드림과 높이·팔 형태가 구분돼요.|`1ecca0ee29526864d6c280a26c9c9db5f91a0913cd287134b4c95f5a480080cd`|
|S2 코알라 support|통과. 앞팔 두 개의 경계와 손목→둥근 발바닥이 이어져 지지 자세가 구분돼요. 목/가슴 큰 틈이나 삼각 앞발은 보이지 않아요.|`13448aae3a17ac786d55c6759b36d6279b304ed3466470fdc10cdde56a80a215`|
|S3 알파카 quarter|통과. 뒤 옆구리의 혹처럼 나왔던 먼 팔 돌출이 사라지고 몸통 윤곽이 이어져요. 실제 표시본에는 진단 ghost가 없어요.|`352134f2bddf03f8a6ca1a34742b4fd888cf1dbe75022ce6cef299b8f1d7aa59`|
|S4 코알라 quarter|통과. 먼 팔을 몸통 뒤로 가려 뒤쪽 돌출을 없앴어요. 얼굴/가까운 팔/몸통 실루엣이 분리된 파편 없이 읽혀요.|`dfeaa22207200e295efc77ac2586a7a8a59d2aac6fb933473a8c4f1930706a6b`|
|S5 알파카 side|통과. 가까운 긴 귀와 분홍 안쪽이 털 앞에서 충분히 보이고 뿌리는 털과 이어져요. 먼 귀는 숨긴 채 유지돼요. 96px에서도 R2의 작은 뾰족점보다 긴 귀가 구분돼요.|`136ede158b8d24e8576bb02f70ae1944bd4d9aab70452ff26f1eccf94ab52d20`|

실물 PNG: [알파카 지지](r3-static-review/alpaca/1ea461229a5c/independent/support-dark.png), [3/4](r3-static-review/alpaca/1ea461229a5c/independent/quarter-dark.png), [측면 귀](r3-static-review/alpaca/1ea461229a5c/independent/side-dark.png), [코알라 지지](r3-static-review/koala/78a4b5e48e85/independent/support-dark.png), [3/4](r3-static-review/koala/78a4b5e48e85/independent/quarter-dark.png)예요.

## 유지7개와 제출본

알파카 front/raised_arm/prone 3개, 코알라 front/raised_arm/prone/side 4개의 SVG는 R2 June 스냅샷과 SHA256이 완전히 같아요. 확인7개를 새로 바뀐 파일에 적용하지 않았어요. 전체12포즈의 SVG·PNG SHA와 이전 해시 비교는 [판정 JSON](r3-static-review/verdicts.json)에 있어요.

- 알파카 light sheet: `1ea461229a5ccb861092b12c2338e4da1385189e99abd018c8c6b64340fea8c9`
- 코알라 light sheet: `78a4b5e48e850e376982f586d243da3b335d290825c630e673f4389da254da31`
- [알파카 R2↔R3](r3-static-review/alpaca/1ea461229a5c/r2-r3-comparison-dark.png), [코알라 R2↔R3](r3-static-review/koala/78a4b5e48e85/r2-r3-comparison-dark.png), [알파카 지지↔엎드림](r3-static-review/alpaca/1ea461229a5c/support-prone-light.png), [코알라 지지↔엎드림](r3-static-review/koala/78a4b5e48e85/support-prone-light.png)을 같은 배율로 봤어요.

## 검사와 전달 경계

라이트·다크 시트, 수정 전후 비교, 지지/엎드림 비교, 96px와 관절도를 보고 수정5개 SVG를 독립 렌더했어요. 수정5개 로딩오류0, 전체12 SVG manifest SHA 일치, 변경5/유지7, 고정 본문56파일 전후 SHA 보존을 확인했어요. 추가 제작 중이라는 진단 PNG는 보조 스냅샷이며 승인 해시 기준은 고정된 본문 SVG/포즈 PNG예요. ghost 관절도는 실제 캐릭터 표시본과 구분했어요.

지지팔의 얇은 경계선은96px에서 약하지만 전체 지지 자세와 완전 엎드림은 구분돼요. 선 두께 수치만으로 통과시키지 않았어요. 이번 정적 검수에서 추가 반려 사항은 없어요. 검사를 마쳐 결과를 바로 넘기며 반복 자율검사는 하지 않아요.

**다음은 Diana의12포즈 최종 정적 확인이에요. 그 전에는 전이를 시작하지 않아요.** 이후 전이에서는 지지팔 경계의 찌그러짐·어깨 접합, 먼 팔이 가려지는 중간 시점, 귀 뿌리의 가림, 시선/눈감기/하이라이트와 접지를0~59 PNG·정상속도 재생으로 검수해야 해요. 이번 정적 통과는 그 검사나 대표님 품질 승인을 대신하지 않아요.

- 브랜치/해시: 자산 검수 커밋 없어요. 기존 앱 `feature/june-bl62-gallery-a11y-20261111` @ `6eaf8152` 및 미커밋 작업 보존했어요. 앱/제작자 원본 수정·유료/키·삭제·merge/push·빌드 없어요. tsc 해당 없음이에요.
- 못 본 것: 아직 없는 R3 전이/연속재생·모든 소수 프레임·iPhone13Pro 실제 재생/성능이에요. `native_iphone_verified:false`예요.
- 대표님 확인 필요: 향후 내부 검수된 수정 동작의 최종 품질과 확대 여부예요. 이번 R3 정적1차 검수는 끝났고, 전체 동작 작업은 전부 끝이 아니에요.
