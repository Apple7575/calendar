# Diana · 13종 최종 검수

2026-11-11. 원본 충실도 기준은 `FIDELITY.md`, 접수 상태는 `STATUS.md`·`intake-status.json`이에요. `DECISION-TEMPLATE.json`은 승인서가 아닌 양식이에요.

- 원본11종과 기존 dog/black_cat의 기준 프레임을 직접 봤어요. `reference-board.html`은 이를 그대로 포함한 참고 보드예요. 원본을 새 캐릭터로 그리거나 출력 후보로 보이게 만들지 않았어요.
- 보드는 Desktop 전달본에 있어요. 원본 PNG 중복 커밋을 피하려고 Git에는 생성기만 보관해요. `python .../diana/snapshot.py`로 재생성해요. source/map와 계약 해시·13종 상태도 함께 갱신해요.
- 보드를 headless Chrome 1100·390·320폭에서 검사했어요. 13종 모두 로딩, 깨진 그림 0, 가로 넘침 0이에요. `reference-board-check.json`에 결과가 있어요.
- snapshot은 접수 검사예요. manifest의 제작자 통과 문자열을 최종 승인으로 쓰지 않아요. 현재 파일과 검수 증거 해시가 달라지면 승인 유효로 읽지 않아요. June 1차의 실제 판정과 실물 비교는 별도예요.
- June 자료 위치는 `rey-inbox/animals-11-june-review/`예요. June 1차가 통과시킨 **현재 해시**를 받은 뒤 해당 동물만 최종 검수해요. 기본형 승인 뒤에도 30개 전체 검수는 별도예요.
- 기본형 없는 상태·규격 미정리·June 반려·Diana 반려·최종 승인·iPhone 확인을 구분해요. 기존 검은 고양이30은 보존하고 신규 base 0을 기존 파일0으로 읽지 않아요.
- 앱 코드·원본·제작자 파일은 고치지 않아요. `native_iphone_verified:false`예요.

현재 최종 판정 결과가 없으면 **검수 준비/접수만 완료**, 13종 작업 전체 완료가 아니에요. 정확한 현재 해시와 단계는 시간 표시가 있는 STATUS를 봐 주세요. 계약 업데이트도 stale review의 원인이므로 판정 전에 최신 계약을 다시 대조해요.
