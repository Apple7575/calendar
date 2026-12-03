# Mason 정상 motion 소batch01 · June 기존 자료 1차

2026-11-12 · 각3개, 총6개만 검수했어요. batch02~10은 보지 않았어요.
정확 JSON/SHA/기존GIF·시트 경로와 해시 대조는 VERDICTS.json에 기록했어요. 승인idle/기술PASS를 motionPASS로 승계하지 않았어요.

## 직접 본 범위와 동작별 판정

두 종 cheer/clap/yawn 각각 light/dark 주요장12시트 + all60 contact6장, cheer light f16 원크기2장을 직접 봤어요. contact를 본 것을 매 프레임 원크기/정상속도 재생 확인으로 표현하지 않아요.

|종|동작|정확 SHA256|1차 범위 판정|
|---|---|---|---|
|ferret|cheer|0aabc4de88e6cdebc78136c25c3e47cc2611f100abf5d1cb0501736483f429e2|REVISE_RAISED_ARMS_READABILITY|
|ferret|clap|0d47fbdbc2922f3c5f9ae90a53f7e2d4071d1d5a014c914ee8f55d4a4864f3cd|PASS_STATIC_KEYPOSE_SCOPE_ONLY|
|ferret|yawn|061cf83347fc7278c1ab15ab1e6a87b32180f0dc09c76a82d4c35d3af299e1f5|PASS_STATIC_KEYPOSE_SCOPE_ONLY|
|raccoon|cheer|2bf1c1c04d93e1ea9a95f3bc3b71eded9cdf610e4d503b87fe7433ab1481787d|REVISE_RAISED_ARMS_READABILITY|
|raccoon|clap|5f9b5fe7d4668532f3302101d4932d537abe1bd1b81f39dceaf78f9a008a4e82|PASS_STATIC_KEYPOSE_SCOPE_ONLY|
|raccoon|yawn|cfee94d33eeec11e13c80666aa12163b16166a62332444518c770b74425e6721|PASS_STATIC_KEYPOSE_SCOPE_ONLY|

### 응원2개 수정 요청

- 기존 frames/cheer-light-16.png와 light/dark 주요장의 f16·28에서 올린 앞발 면이 같은색 볼/몸통에 합쳐져요. 페럿은 화면왼쪽 손끝은 읽히지만 반대쪽은 볼과 한 면처럼 읽혀 양손 위계가 약해요. 라쿤은 양쪽 손끝/팔경계가 몸과 합쳐져, 대표포즈에서 팔을 들었다는 형태 자체가 특히 약해요.
- 기존기본형의 비율/팔두께/색은 보존하며 필요한 팔경계나 앞뒤가림만 좁게 분리해 주세요. 전체몸scale/눈스타일 변경이나 새동작 양산을 요청하지 않아요. 새교정SHA는 기존GIF 증거를 승계하지 말고 허가된root CPU슬롯 뒤 동SHA실물을 제출해요. 지금 새렌더 요청은 아니에요.

### 박수/하품4개 정적 수용

- 박수는 f8 벌어진 앞발→f16 접촉→f21 벌어짐의 주요포즈가 읽혀요. f28 감은눈 주요장에서 동공/흰점 잔상이 보이지 않고, 꼬리/발이 몸에서 떨어진 대표포즈는 보이지 않아요.
- 하품은 f16 입주변으로 향하는 앞발→f21/28 눈감기/작은입 동작이 읽히고, f48/59 복귀에서 원인상이 유지돼요. 주요장의 감은눈 잔점/전반몸압축/캔버스잘림은 관측하지 못했어요.
- 위4개는 정적주요장 검수 수용이며 동작전체 최종PASS/앱등록 허용이 아니에요. 시간상 접촉/리듬·전이팝·정상속도 루프·시선동행 전프레임은 June 미확인이에요. 기존GIF 경로를 Diana에게 그대로 전달해 동일SHA 최종 범위를 구분하도록 요청해요.

## 검사·보고 경계

원본JSON/기존GIF·light/dark sheet·all60의 제출해시와 현재파일을 대조했어요. 새vector/renderer/브라우저/서버/tests/대량CPU0·제작자파일수정0·CPU점유0이에요. 기존기술반사점/gaze/blink검사와idle승인은 제작자제공근거이고 정상motion의 시각승인이 아니에요.

정상metadata 각30/조회표최종0/앱등록미검증은 Theo 소유경계예요. 이번 June전체motionPASS·최종승인수·신규완료가산0, 4개정적수용과2개수정요청만 기록해요. 다른정상동작/종 전체HOLD 없음. 실기/실로더/native 미검증이며 source변경시새정확SHA로이어가요. 대표님확인필요: 새정책결정없음.
