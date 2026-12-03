# BL35 Shield · June 1차 정적 디자인 검수

2026-11-12 · PASS_STATIC_CANONICAL_SHIELD_SLOTS_ONLY

정확 canonical HTML SHA256 **34b544a36a5b8954fefe6aca525dcb31b4699cd1018dfd644a19b43fe9b4033d**를 로컬 원본과 대조했어요.
파일: design/bl35-shield-20261112/index.html
사용자 URL: http://127.0.0.1:8300/design-files/bl35-shield-20261112/index.html
디자인 보존 branch design/diana-concepts-20261111의 문서 자산이며 앱 커밋 승인과 분리해요. source1115d439/develop775a37d7 병합·독립API sourcePASS는 root 전달사항이며 June의 코드 검증 결과가 아니에요.

## 직접 본 기존 PNG6장 · 390×844

|파일|판정|직접 확인 내용|
|---|---|---|
|direct-light-390.png|PASS 정적|기존 앱 로고→짧은 제목/본문→녹색 주버튼→종료 보조버튼 위계가 읽혀요. 잘림/겹침은 보이지 않아요.|
|direct-dark-390.png|PASS 정적 다크|밝은 문구와 연녹색 주버튼이 어두운 면에서 구분돼요. 제목/본문/보조버튼도 읽혀요.|
|legacy-notification-390.png|PASS 정적 수동안내|열기 안내 받기와 실제 앱 열기 문구가 구별되고, 알림이 안 오면 홈에서 직접 열라는 수동 대안이 보여요.|
|notification-denied-390.png|PASS 정적 거부안내|알림을 보낼 수 없다는 설명과 홈에서 직접 열기 안내, 확인하고 종료 버튼 하나가 보여요. 중복 종료 보조버튼이 없어요.|
|logo-missing-dark-390.png|PASS 정적 대체표시|로고 대신 손 심벌 근사가 표시되고 제목/CTA/보조 위계는 유지돼요. 실제 SF Symbol 렌더링 판정은 아니에요.|
|large-dark-390.png|PASS 큰글자 HTML 근사만|큰 제목·두 줄 설명·주버튼·종료가 화면 안에 읽혀요. 글자 잘림/버튼 겹침은 보이지 않아요. iOS Dynamic Type 검증은 아니에요.|

## 슬롯과 범위

CONTRACT-IAN.md와 대조해 icon/title/subtitle/primaryButtonLabel/secondaryButtonLabel의 5개 정적 슬롯에 대응하는 구성만 확인했어요. 로고는 앱 원본 보존 자료이며 외부 그림/새 동물 리그가 아니에요. 짧은 copy와 기본앱열기/열기안내받기/확인하고종료의 문구 구분이 시각상 명확해요. 임의 관문통과/해제/돈·분수지급/성과보장 표현은 보이지 않아요.

상태 미확인 configuration은 legacy 안내의 ‘안 오면 홈에서 직접 열어 주세요’로 안전하게 설명하는 계약을 확인했어요. 거부가 실제 확인된 때만 거부 문구를 고르는 것과 callback/secondary nil 매핑은 Ian/root source 검토 영역이에요. 시각 승인으로 해당 동작을 검증했다고 하지 않아요.

preview-result.json의 작성자 6상태 overflow false·errors[]·nativeVerified:false를 읽었어요. 새 Chrome/Metro/렌더/서버/대형tests/컴파일/앱수정 없이 기존 실물만 읽었어요. CPU 슬롯 사용0·점유 검사 작업 없어요.

**native Swift·실제 OS Shield 호출·SDK/API 가용성·직접앱열기·알림 표시·카메라/권한·실제차단·VoiceOver·실기 큰글자·iPhone 검증은 미포함**이에요. HTML의 배치·손 심벌·폰트는 근사이며 native_iphone_verified:false예요. 대표님 확인 필요: 실제 기기의 Shield/앱열기·미확인/거부 흐름 확인은 별도예요. 지금 새 정책 결정이나 구현 중단을 요청하지 않아요.

Diana에게 같은 canonical SHA와 6PNG 범위로 최종 판정을 요청해요. Mason RN 증거 대기는 이 검수를 막지 않았어요. 빌드/merge/push 없음.
