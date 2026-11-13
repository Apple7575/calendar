# 대표님 결정 · 동물 동작 — 2026-11-12 (Claude 전달)

근거 현황판: http://127.0.0.1:8300/design-files/character-status-20261112/index.html

1. **회전 4칸만 대체.** look_back→look_up, twirl→front_limb_taps, roll_onto_back→doze_front, chase_tail→inspect_paw. 나머지 26칸은 원래 동작 그대로. 이 4칸 외의 대체 제안(Grace 24개 등)은 승인 아님 → 원래 동작으로 제작.
2. **rub_eye(알파카·코알라):** 승인된 어깨 기준점 유지. Nora R3 새 축은 거절. 앞발 동작만 다시.
3. **검은 고양이 미연결 7개:** chase_tail 제외. run, running_leap, land, tiptoe, rub_eye, prepare_to_pounce 6개는 June 기술 확인 통과 후 앱 등록.
4. **빌드 61에는 동물 등록분을 싣지 않음.** idle8(e62afb19) 포함 동물 변경은 develop에 병합하지 말고 다음 빌드 때 다시 승인.

공통: 렌더는 한 번에 하나(CPU 직렬 runner). 완료 가산은 소스/렌더/June/Diana/앱 등록 단계별로 따로. 보고는 정확 SHA·파일 경로·실물 캡처 포함.
