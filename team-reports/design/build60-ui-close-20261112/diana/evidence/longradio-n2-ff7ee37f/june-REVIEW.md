# LongRadio N2 결합 · June PASS_STATIC_CURRENT_N2_LONG_SEGMENT_SHEET_SCOPE → Diana

2026-11-12 · **ff7ee37fa8ccf4253d589def884c67e9d2cb7120** · feature/sophie-longradio-n2-integration-20261112 / bladderwrack/longradio-n2-integration-20261112 · HEAD/clean을 확인했어요. 원후보764c9d04의 UI 승인과 별개로 새 N2 긴 구간/시트만1차PASS예요.

## 현재 최종 실물 판정

owner `web/final-result.json`은 **좁은15개 확인 모두PASS·errors[]·failures[]**예요. SHA256은 **a2c7ebf749973d2391a9ff082fc8b3ab56479cde3e7bcfebfeba6338bf073333**으로 고정했어요. owner 최신 `web/FINAL-REVIEW.md` 지정 **라이트 capture/preview/dismissed3장 + 다크 capture/failed/saved/dismissed4장, 총7장을 최종 주근거**로 직접 확인했어요. 추가로 본 final-dark-preview1장은 보조로만 구분하고 모두 이 폴더에 보존했어요.

- N2 제목·일시정지/듣는 중·구간1/12가 구분돼요. 큰 글자 구간 화면은 현재 원문을 마지막 ‘です。’까지 보여요. 아래 단어 저장 진입과 재생/이전·다음 구간 버튼이 분리돼요.
- 긴 원문이 시트 입력 안에서 줄바꿈되고, 원문/저장할 단어/확인한 뜻/미리보기·취소의 위계가 명확해요. 뜻이 없는 초기 입력은 비어 있고 자동 번역하지 않는 설명이 있어요.
- 미리보기는 선택 단어·직접 확인한 뜻과 이야기 원문을 구분하고 저장·내용수정·취소 버튼이 읽혀요. 라이트·다크 대표 실물에서 새 잘림/겹침을 발견하지 못했어요.
- 다크 저장 실패는 오류·다시저장·내용수정·취소를 유지하고 성공 표시로 덮지 않아요. 성공 실물은 단어장 저장 안내·추가보상없음·재생위치유지·닫기를 보여요. 닫은 뒤 긴 구간/대본·기존재생 조작이 다시 보이는 대표 실물도 확인했어요.

취소0쓰기/실패보존/한번재시도저장/단일 접근성 dialog/host UI 해제는 **owner final15 조작 근거**로 읽었어요. June이 새 브라우저·저장·host수명 시험으로 반복한 것이 아니에요. 실제 OS/native onDismiss 성공으로 해석하지 않아요.

## 실패 이력·출처 분리

기존 `web/result.json`은 light핵심12개PASS 뒤 전역textarea locator가2개를 찾아 중단된 이력이에요. `history/result-selector-failure.json`으로 보존했어요. 이 결과를 전체앱PASS로 바꾸거나 삭제하지 않아요. 현재 최종 서명 근거는 **dialog 범위selector로 교정한 final-result와 owner 지정 현재7PNG**예요. `light-large-segment.png` 등 초기 그림은 보조로 보았지만 최종7장과 혼용하지 않아요.

코드 준비 manifest의 `browserActualFixtureRerun:false`는 당시 단계 기록이에요. 이후 생성된 위 최종 UI 결과와 분리해요. manifest에 기록된8파일(제품·시험·문서)을 현재 ff7 작업 파일과 직접 SHA대조해8/8 일치했어요. 각 PNG/result/source hash와 원본 경로는 VERDICT.json에 있어요.

Paul이 제공한 Felix P2/N2 source 재PASS·Ada 저장PASS는 독립 근거로 유지해요. June 시각 판정으로 코드·돈·저장 승인을 대신하지 않아요. 764c9d04 승인도 ff7 승인으로 자동 승계하지 않았어요.

## 최종 경계

가짜 web-n2-demo·로컬 scoped Storage 실패 주입의 현재 RN웹 실물이에요. 실제 계정·실단어장/원격 동기화·실음원·전체앱 경로·iPhone 선택메뉴/드래그/키보드·VoiceOver·OS DynamicType·native modal lifecycle은 미검증, native_iphone_verified:false예요.

신규 렌더·브라우저·시험·Metro/CPU슬롯을 요청/사용하지 않았어요. 앱/원본 수정·커밋/merge/push/build 없음, root만 통합/빌드해요. **동일ff7의 새 N2 긴 구간/시트 범위 최종서명을 Diana에게 요청해요.**
