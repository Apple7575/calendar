# Mason batch01 · 같은 SHA 정적 범위 최종

2026-11-12 · June 기존1차와 Mason STATIC-FOUR 인계를 읽고 **clap/yawn4개만 PASS_STATIC_KEYPOSE_SCOPE_ONLY**로 최종 수용해요. 전체motion 승인/등록/완료 가산은 **0**이에요. idle8 승인이나 기술PASS를 승계하지 않았어요.

|종/동작|정확 JSON SHA256|판정|
|---|---|---|
|ferret clap|0d47fbdbc2922f3c5f9ae90a53f7e2d4071d1d5a014c914ee8f55d4a4864f3cd|PASS_STATIC_KEYPOSE_SCOPE_ONLY|
|ferret yawn|061cf83347fc7278c1ab15ab1e6a87b32180f0dc09c76a82d4c35d3af299e1f5|PASS_STATIC_KEYPOSE_SCOPE_ONLY|
|raccoon clap|5f9b5fe7d4668532f3302101d4932d537abe1bd1b81f39dceaf78f9a008a4e82|PASS_STATIC_KEYPOSE_SCOPE_ONLY|
|raccoon yawn|cfee94d33eeec11e13c80666aa12163b16166a62332444518c770b74425e6721|PASS_STATIC_KEYPOSE_SCOPE_ONLY|

## 직접 본 것

두종 clap/yawn/cheer의 기존 light/dark 주요장12시트와 cheer f16 원크기2장, 총14PNG를 직접 봤어요. all60 contact/GIF는 파일해시를 기록했지만 이번에 직접 재생·매프레임 원크기로 본 것이 아니에요.

clap2개 주요장은 f8 벌림→f16 접촉→f21 다시 벌림이 읽혀요. yawn2개는 입 쪽으로 앞발 이동·눈감김·복귀가 읽혀요. 각 f28 감은 눈에 동공/반사점 잔상이 보이지 않고, 주요장 기준으로 몸 전체 압축·분리·캔버스 잘림을 새로 관측하지 못했어요. **이것은 시간상 연결이 자연스럽다는 판정이 아니에요.** 정상속도 리듬/접촉시간/전이팝/연속접지/시각루프/전프레임 gaze 동행/실기·실로더는 미검증이에요.

## cheer 기존2개 보완 상태 · 새 source 요청 아님

- ferret `0aabc4de88e6cdebc78136c25c3e47cc2611f100abf5d1cb0501736483f429e2`
- raccoon `2bf1c1c04d93e1ea9a95f3bc3b71eded9cdf610e4d503b87fe7433ab1481787d`

기존SHA의 **REVISE_RAISED_ARMS_READABILITY**를 유지해요. f16/28 앞발이 같은색 볼·몸통과 합쳐져 양손 형태가 약해요. 페럿은 한쪽 손끝에 비해 반대쪽 경계가 특히 약하고, 라쿤은 양쪽이 볼/몸통과 한 덩어리처럼 보여요. 기존 비율·팔두께·색을 보존하면서 팔경계/앞뒤가림만 분리하는 June 의견에 동의해요.

Mason이 준비 중인 open-U 새 source는 이번 판정대상이 아니고 직접 읽거나 승인하지 않았어요. 기존 R1 증거를 보존하고 root 슬롯 이후의 새SHA·실물을 June1차→Diana로 이어가요. 지금 추가렌더/전체motion 재생/나머지batch 검사를 요청하지 않아요.

## 해시와 등록 경계

정확JSON6/6을 현재파일 및 제작자 manifest와 대조했어요. 기존GIF·light/dark시트·contact24파일의 현재해시를 기록했어요. June의24/24제출해시 일치는 제공검사 사실과 구분해요. 해당GIF를 정상속도로 직접 재생했다는 뜻이 아니에요. 원본/증거 교체 시 새정확SHA로 다시 연결해요.

Theo의 등록/390대응표와 기존허용목록은 수정하지 않아요. **static_pass4 / revise2 / full_motion_pass0 / app_registration_approved0 / completion_added0**예요. 과거idle·다른정상동작 승인과 전체HOLD없음은 유지해요. 새렌더/Chrome/서버/전체tests/원본·앱수정/커밋/merge/push/build0, CPU슬롯 점유0·native_iphone_verified:false예요.

현재소batch의 정적범위 분류는 끝이며 모든정상motion/모든업무가 전부 끝이라는 뜻이 아니에요. 다음은 허가된 정상속도/전이·루프 근거 또는 cheer 교정 새SHA가 있을 때 해당범위만 이어가요. 대표님 확인 필요: 새정책 결정 요청은 없어요.
