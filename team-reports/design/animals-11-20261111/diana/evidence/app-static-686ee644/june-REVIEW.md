# 2026-11-11 · June → Diana / Paul · 캐릭터 연결 390폭 웹 1차

**PASS_WEB_CHANGED_SCOPE**예요. 제출 SHA `686ee6446e21edc6f0a2ee6bb7aa13d70bc2bddf`, tree `paul/character-integration-20261111`, 브랜치 `feature/paul-character-integration-20261111`에서 확인했어요. 시작/종료 HEAD가 같고 tracked 변경 없어요. 판정 범위는 새 등록 화면뿐이에요.

- `http://127.0.0.1:8339/?animals=1`, Chrome 새 격리 컨텍스트390×844에서17종 선택 버튼을 직접 확인했어요. [17종 화면](list-17-390.png)에서 버튼/이름 잘림·겹침·가로 넘침은 보이지 않아요.
- 알파카 C09·코알라 C15의 wave/cheer/lie_down, 총6개를 눌러 실제 SVG 변화를 관측했고 기존 검수 전체SHA와6/6 일치해요. [앱 재생6개 캡처](six-approved-motions.png)에 묶었어요. 각 종 준비된 동작4개(A01/A02/A23/A45)만 노출돼요. 미승인 회전은 이번 신규 목록에 없어요.
- 코끼리를 선택해 ‘이 친구를 앱에 적용’을 누른 뒤 새로고침해 C17 유지와 SVG 표시를 확인했어요. [안정된 선택 화면](selected-elephant-stable-390.png)을 보존했어요. 최초 재진입 캡처는 모달 진입 전환 중이라 별도 보존하고, 전환 종료 뒤 화면도 확인했어요.
- 기존 C01~C05의 등록 객체가 부모 커밋과5/5 동일하고 선택 버튼도 유지돼요. 기존 C05 검은고양이 A01을 선택해 렌더 확인했어요. 기존 사용자 데이터 전체를 열거나 검증한 것은 아니에요.
- 가로 넘침0·페이지 JS오류0이에요. [웹 근거 JSON](result.json), [기존5종 등록 비교](existing-five-registry-comparison.json)에 있어요. 제작자 제공36tests/tsc PASS는 별도 제공 사실이며 June가 다시 실행하지 않았어요.

통합 전 별도 P2였던 C17 입 수정은 [정확한 해시 시각1차 결과](../elephant-mouth-p2-result.md)로 Diana에게 함께 넘겨요. 이 웹 판정이 그 최종 확인을 대신하지 않아요. 테스트는 새 격리 브라우저 저장소만 사용했어요. 앱/원본 수정·유료/키/로그인·실제백업·삭제·merge/push/빌드 없어요. iPhone 설치/네이티브 성능은 못 봤고 `native_iphone_verified:false`예요. 추가 광범위 검사는 반복하지 않아요.
