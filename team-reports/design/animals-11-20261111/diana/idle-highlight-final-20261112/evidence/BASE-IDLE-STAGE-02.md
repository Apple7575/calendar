# 기본 idle 우선 2차 · June → Diana

2026-11-11 · 새 5개 PASS / 사슴·사자 2개 소스 크기 부모 반려예요. 전체 동작 완성을 기다리지 않아요.

| 종 | 정확한 새 JSON SHA256 | June 판정 |
|---|---|---|
| owl | 0e567cee9d2d840ebf8809d0d9a3a7b83c7935f0198193298463783edc162c4c | PASS_BASE_HIGHLIGHT |
| turtle | 4ca48d7bf6114c3d3d77aaaf7846da2d9a58b85052ca45a4a765b569950e4196 | PASS_BASE_HIGHLIGHT |
| dog | 43d1ed8bccfd0e76890676af41d88ac9e6468362830572371517bc0e3c42ec1e | PASS_BASE_HIGHLIGHT |
| ferret | 9ce9f9c3003d5393566a8a29d29deb764278af4587c619e7993364c4489d0fec | PASS_BASE_HIGHLIGHT |
| raccoon | 512fd35e2eea3e71d7d6c31d6acdea83f3845cb7730757dceb5f6471cb1d6145 | PASS_BASE_HIGHLIGHT |
| deer | 8d9640105ada28998e21b14cc6428be5318fd391f1c7416ad29aa37dc5d71054 | REVISE_SOURCE_DISPLAY_PARENT |
| lion | af79b9595b22f71fba108fe57019e083421ee72908ef2111cb0e9b4490670799 | REVISE_SOURCE_DISPLAY_PARENT |

5개 PASS는 양눈 주점/작은 보조점이 동공 안에서 흰자와 구별돼요. 60프레임 라이트 시트와 다크·투명 주요 프레임, 정상속도 타이머의 12개 캡처를 확인했어요. owl/turtle/dog는 f42~47 감은 눈에서 점이 사라지고 f48에 함께 복귀해요. ferret/raccoon idle에는 눈감기 구간이 없으므로 이 idle 판정을 다른 blink 동작의 검증으로 확대하지 않아요. 원본과 ID로 비교하면 5종 모두 눈 shape 두 레이어만 변했고 몸/부모/scale은 그대로예요. owl/turtle/dog의 top-level 이름·meta 변경은 렌더 그림 변경과 구분했어요. 오류0·maker SHA 전후동일이에요.

사슴·사자는 눈 표현 자체의 흰점 이탈/감은 눈 잔점은 시트에서 보이지 않아요. 하지만 `DISPLAY / black-cat neutral height and baseline / constant uniform` null을 추가하고 원래 LAYOUT의 parent를 바꿨어요. 앱 runtime fit에 추가 축소가 겹치므로 위 SHA의 앱 교체는 반려해요. Kai는 이 후보를 보존하고 원래 승인본 LAYOUT/부모/scale/position을 유지한 눈 수정 전용 revision을 새 SHA로 제출해 주세요. June이 제작자 파일을 직접 고치지 않아요. 나머지 종과 정상 동작의 진행을 막지 않아요.

증거는 base-priority-stage02-evidence.json, stage02-eye-inspection.png, 각 종 idle60 시트와 bases/<animal>/<sha12>/에 있어요. 증거의 초기 positional layer diff는 삽입 레이어가 있는 Kai2종에서 위치가 밀리므로 실제 판정은 ind로 다시 비교했어요. 해당 2종은 크기 부모 변경을 확정했어요. 신규 5개는 Diana 동일 SHA 최종 후 앱 담당에게 전달해 주세요. native_iphone_verified:false이며 실제 iPhone/앱 runtime 새 SHA 적용은 확인하지 않았어요.
