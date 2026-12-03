# 신규 하이라이트 idle 8개 · Diana 최종 PASS

2026-11-12 · **PASS_BASE_HIGHLIGHT_IDLE_EXACT_SHA** · June stage01·02의 동일8개만 최종 수용해요. 기본형 재승인 질문이나 전체동작 대기는 없어요. [정확 등록 목록](APP-IDLE-HIGHLIGHT-ALLOWLIST.json)을 Theo에게 실제 전달해요.

|종|정확 JSON SHA256|
|---|---|
|fox|3e0fdfb27afb91694f2f5329a335f041689785ec29314ff99037b1da2c19a745|
|wolf|289654298bb227a4b2053da7a0e2584b5926238f67570c55e2236f9533aa141a|
|elephant|7052faa362c575ff6c3a930328cea54176ad4964e2d40661840b3907e8e7e1c0|
|owl|0e567cee9d2d840ebf8809d0d9a3a7b83c7935f0198193298463783edc162c4c|
|turtle|4ca48d7bf6114c3d3d77aaaf7846da2d9a58b85052ca45a4a765b569950e4196|
|dog|43d1ed8bccfd0e76890676af41d88ac9e6468362830572371517bc0e3c42ec1e|
|ferret|9ce9f9c3003d5393566a8a29d29deb764278af4587c619e7993364c4489d0fec|
|raccoon|512fd35e2eea3e71d7d6c31d6acdea83f3845cb7730757dceb5f6471cb1d6145|

## 직접 본 기존 실물

June의 rey-base-eye-check/stage02-eye-inspection 두 보드,8종 light-f0 전체 기본형, Rey3종 dark-f45, owl/turtle/dog light-f48의 기존PNG **16개 파일**을 직접 봤어요. 보드에 함께 있는 deer/lion은 승인대상이 아니에요. 새렌더/Chrome/연속재생/전체검사는 하지 않았어요.

기본형 인상·몸/귀/꼬리·기존 둥근 앞발이 유지되고, 양눈의 큰 흰점/작은 보조점이 동공 안에서 읽혀요. Rey3종과 owl/turtle/dog의 감은눈 보드에서는 동공/흰점 잔상이 없고 눈을 뜬 프레임에 함께 복귀해요. JSON의 눈 레이어 opacity도 f45=0을 확인해요. ferret/raccoon의 이 idle은 blink가 없으므로 다른 blink 동작 숨김을 검증했다고 하지 않아요.

## 정확 파일 / 불변 근거

8개 모두 June 보존JSON과 제작자JSON이 위 해시와 같아요. before.json 해시도 June evidence와 같아요. ind로 비교하면 각종 눈2개 레이어의 shapes만 변하고, 그 레이어의 transform/parent/opacity는 원본 그대로예요. 나머지 몸/귀/꼬리/기존 eye-close 레이어·LAYOUT·전체scale·레이어목록·렌더좌표는 불변이에요. owl/turtle/dog의 top-level nm/meta만 비렌더 metadata로 별도 구분해요. 코끼리 before=b2072b2f… 입수정본이며 그 입도 그대로예요.

추가 DISPLAY/scale부모가 없어서 소스에 C05 중립크기 보정을 또 넣지 않았어요. **기존 승인 runtime fit은 그대로 유지하고 이 새 idle JSON만 정확 해시로 등록**하는 범위예요. 원본scale/앱fit을 새로 바꾸라는 승인이 아니며 실제앱 적용후 크기/동작/기록은 Theo/root 범위예요. 기존 same-slot13 비교는 진단자료이지 이번 새앱 fit PASS가 아니에요.

## 승인 경계와 인계

- idle 하이라이트8개만 앱 등록 후보로 해제해요. 30동작 양산/다른action 새SHA/전체동작/정상속도연속재생/실기 승인으로 확대하지 않아요.
- Kai deer/lion source-scale 수정대기2개는 명시적으로 제외해요. 기존 alpaca/koala 승인과 Nora rub_eye R1 REVISE/R2 미렌더는 그대로예요. 다른 정상 동작 전체HOLD 없음이에요.
- June의 기존 렌더/정상속도관측/오류0은 제공근거예요. Diana 이번검수는 기존PNG·해시·원본구조 비교이며 새 native/iPhone/앱등록 화면을 봤다고 쓰지 않아요. native_iphone_verified:false예요.
- Theo는 등록 직전 해시를 재대조하고 기존 ID/runtimefit을 유지해요. 이 목록 외 파일을 같이 등록하거나 소스 scale을 곱하지 않아요. 앱등록완료/통합/빌드는 제가 하지 않았어요.

새대량렌더/서버/시험/tsc/유료/키/원본·앱수정/커밋/merge/push/build 없음, CPU렌더슬롯 점유0이에요. idle8개 최종검수 범위 전부 끝이에요. Theo 실제send 결과는 THEO-SEND-RECEIPT.json과 보고서에 분리해 남겨요.

실제 `orca terminal send`로 지정 Theo `term_46cfce98-d5f0-4650-9023-334dde68fcfd`에 보냈어요. request `56fcd913-72fa-4d1e-87fe-1164825a9c0c`의 `input_accepted`를 확인했어요. 동일 request 재관측1회는 replayed=true이며 새 메시지를 보내지 않았어요. turn_started는 아직 미관측이므로 Theo 착수·앱등록 완료로 보고하지 않아요. THEO-SEND-OBSERVE.json도 보존해요.
