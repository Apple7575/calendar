# Nora 두 종 눈 하이라이트 R2 최종 확인 · 파일럿 각3개만

2026-11-11 · **June R2 1차 통과 뒤 Diana 수정 확인 통과**예요. 대표님 품질/진행 승인 범위와 최신 지시에 따라 Nora는 두 종의 wave·lie_down·look_back 각3개, 총6개만 우선 진행해요. **30개 양산은 보류**하며 대표님 재생 검토 뒤 확대 여부를 결정해요. 동일 기본형 재승인 질문은 없어요.

| 파일 | SHA256 | bytes |
|---|---|---:|
| alpaca_idle.json | e61e1d17cca74de6ccd3d645a33399e41d47a133e7fdd4d195577f93dec78e18 | 25756 |
| alpaca_wave.json | 407b174c3c4d24bc7d8582923e90afcb9f236be8cddb60c406365f6599922176 | 24211 |
| koala_idle.json | 0ab826fd33c9c8ca00b5fffc6d77de6af80a515b4932f38b5edda784e8924020 | 22765 |
| koala_wave.json | ea22ea806f26317278f6cbdcef8d91653eff8ea3409bb67d743b431eeb6260c8 | 21220 |

- 검은고양이 R2 정면 실물, June의 최신 해시 문서/접촉 시트, Nora의 확대 시선/감은 눈 비교와 64/96px를 봤어요. 양쪽 동공의 큰 밝은 점과 작은 보조점이 흰자와 구분돼요. 작은 보조점은64px에서 약해지는 한계가 있어요.
- 네 JSON을 독립 Chrome에서 다시 열어 preview DATA와 실물 JSON 일치·연속 frame 진행·표본0/15/30/44/59·0↔59 PNG 동일을 확인했어요. 실시간 영상을 계속 시청한 검수와 자동 frame 관측은 구분해요.
- 독립 전체 JSON 비교에서 **R2 캐치라이트4그룹을 제거하면 승인 R1 전체와 정확히 같아요.** 몸·귀·코·솜털·꼬리·비율·기존 색과 트랙은 바뀌지 않았어요. 각 동공 안 두 그룹이 기존 부모/시선/불투명도를 물려받아요.
- idle44의 감은 눈은 R1/R2 RGBA 차이0이고 반짝임이 남지 않아요. 네 파일 시작/마지막 PNG의 모든 RGBA 채널 차이0이에요. Nora의 시선(+3,-2) probe·감은 눈 검출0은 제작자 실험이며 June 독립 구조/렌더와 구분해 읽었어요.
- 네 파일 모두 512×512·30fps·2초, 40,000B 목표 이내예요. 기존 R1·R2 증거는 보존했어요. 앱 등록·실제 iPhone13Pro·메모리·발열은 확인하지 않았어요. `native_iphone_verified:false`예요.

근거는 `evidence/nora-highlight-r2/`와 `decisions/alpaca.json`·`koala.json`이에요. June 원문은 `animals-11-june-review/nora-highlight-r2-pass.md`예요. 이 통과는 **수정 기본형 확인**이며 새 파일럿6개 실물의 통과가 아니에요.

파일럿 품질은 `PILOT-CRITERIA.md`로 봐요. 엎드림을 전체scale로, 뒤돌아보기를 평면회전/반전만으로 만든 것은 불합격이에요. 측후면은 2D 벡터 추정임을 밝히고 진짜3D와 구분해요. June→Diana 순서로 새6개를 다시 검수해요.
