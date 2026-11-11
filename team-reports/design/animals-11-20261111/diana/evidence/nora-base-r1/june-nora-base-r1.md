# Nora · alpaca / koala 기본형 · June 1차 통과

2026-11-11 / 계약 v1.1 / **아래 해시에 한해 June 기본형 1차 통과**예요. Diana 최종 승인 전에는 30동작을 확장하지 않아요.

| 동물 | 파일 | SHA256 | June |
|---|---|---|---|
| alpaca | base/alpaca_idle.json | 18aaa85b9d6f32dec565bc452fcfbbf700a9b9ebac3cef2dad6ba6c05a3bffda | 통과 |
| alpaca | base/alpaca_wave.json | 6478723d1d795f998bffcd4cf45d3cbf2499b82af6032789117337f6a4a6012d | 통과 |
| koala | base/koala_idle.json | d116c058b2b7d70b3860c1dbbda4796234f014098e64942f8b44b9fa031c8c27 | 통과 |
| koala | base/koala_wave.json | 71be5018f38113212845707d733968b35a552c401c165dea4e953842a7c616de | 통과 |

## 직접 본 결과

- 원본 PNG, REVIEW·manifest·comparison-light/dark·QUALITY·source-map을 확인했어요. 위 JSON을 June 폴더로 복사해 독립 lottie-web 5.13.0 렌더를 했고, 제작자 폴더는 수정하지 않았어요.
- 알파카의 긴 귀·분홍 안쪽·크림색 곱슬 이마와 볼·짧은 꼬리, 코알라의 큰 둥근 귀·크림 털·갈색 배 모양 코·짧은 꼬리가 구분돼요. 원본의 연속 음영·질감을 평면 구획으로 단순화한 한계는 문서와 일치해요.
- 최신 wave는 팔이 몸 밖으로 뻗어 idle과 구분돼요. 앞서 제작 중 해시 `4f0ff8447516…` / `e07ba2023c62…`에서 작게 보였던 동작과 다른 제출본이에요. 그 옛 렌더는 이번 통과 근거가 아니에요.
- 0·15·30·44·59프레임의 라이트·다크·투명, 열린 눈·곡선 감은 눈, 시작·마지막 표시 프레임을 봤어요. 표본에서 팔/얼굴 관통·발 위치 이탈·캔버스 잘림은 보이지 않았어요.
- JSON을 연속 재생해 프레임이 진행되는 것을 확인했고, 64/96px 웹 축소에서 동물과 올라간 팔을 구분했어요. 모든 60프레임의 구조·경계·루프 자동 검증은 제작자 결과와 Theo 결과를 별도로 봐야 해요. 표본 시각 검수만으로 전 프레임 무결함을 선언하지 않아요.

## 근거 위치

- `renders/alpaca/render-evidence.json`, `renders/alpaca/preview.html`, `renders/alpaca/comparison.jpg`
- `renders/koala/render-evidence.json`, `renders/koala/preview.html`, `renders/koala/comparison.jpg`
- 각 렌더 경로의 **해시 앞 12자리 하위 폴더**에 JSON 스냅샷과 PNG를 보존했어요. 현재 JSON 해시와 다르면 이 통과를 적용하지 않아요.

## Diana 최종 확인·못 본 것

- 원본 비율·평면 음영 단순화 수용, 원본과의 색·형태 미세 차이와 종별 대체안은 Diana 최종이에요.
- alpaca: loaf→앞다리 접고 웅크리기, lick_paw→앞발 털 살펴보기, chase_tail→짧은 꼬리 방향 몸·시선 돌리기 등은 **승인된 동작이 아니라 제안**이에요. koala의 대체안도 같은 경계예요.
- 새 30동작은 아직 보지 않았어요. 기본형 통과를 30동작 통과로 확대하지 않아요.
- iPhone 13 Pro 실제 재생·앱 적용·메모리·프레임률은 못 봤어요. `native_iphone_verified:false`예요.
