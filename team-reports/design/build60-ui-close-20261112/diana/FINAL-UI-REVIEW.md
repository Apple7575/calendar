# 빌드60 · Diana 최종 SHA별 좁은 UI 판정

2026-11-12. 신규 디자인·앱 코드 작업을 멈추고 June의 최종 묶음/기존 실물과 해당 diff만 확인했어요. 새Metro·브라우저·렌더·전체리뷰·시험/tsc 반복·merge·build는 없어요. [기계 판정표](FINAL-UI-VERDICTS.json)에 전체SHA·원자료 경로/SHA·한계를 적었어요.

|후보|정확 SHA|Diana 최종 범위|
|---|---|---|
|wallet|`d0cd1899a0cf49a402b321ec51a96284d6dd98f1`|**PASS_UI_SYNTHETIC_LEAF_SCOPE** · 총시간/지금사용/조건대기/기기확인·상세벌점/이월을 구분하는 기존 가짜Provider leaf 표시|
|tab|`ff5e083de6aa7359986555472ae7e9df23e39d36`|**PASS_UI_CHANGED_SCOPE_WITH_MINOR_NOTE** · 환영/로딩 겹침·stack blur 잔류 수정 범위|
|gate|`81de9a555d82e34a7f59a6ba1be1812de05dde4d`|**PASS_LAYOUT_SOURCE_COMPARE_ONLY** · c7e3 실물과 최종렌더구간 동등 비교 한정|
|Commute|`5f52501512f16858942b8bddfc1d41e46a736d4a`|**PASS_UI_LEAF_SCOPE** · 내용/배속/한국어/재생 조작의 기존 leaf 표시|
|LongRadio|`764c9d04f75fd2e09184c027f00d3466aa49351c`|**PASS_UI_LEAF_SCOPE** · 대본·현재문장/별도seek·단어저장/수정/취소의 기존 leaf 표시|
|Home|`fff3fe02345d9492554628b14f79a41ded4254a1`|**PASS_STATIC_CURRENT_HOME_FLOW_SCOPE** · June1차 뒤 현재5PNG의 단일CTA/책갈피/설정·오류 위계|
|Records|`30798e11de28f3094b56fb40a31b3ba7033e4d09`|**PASS_STATIC_CURRENT_RECORDS_UI_SCOPE** · June1차 뒤 현재6PNG의 탭/연간2블록/단위/320·근사2배 배치|
|LongRadio N2 별도후속|`ff7ee37fa8ccf4253d589def884c67e9d2cb7120`|**PASS_STATIC_CURRENT_N2_LONG_SEGMENT_SHEET_SCOPE** · June1차 뒤 현재7PNG의 긴구간/시트/오류/닫힘|

실물에서는 지갑의 켜짐/실제사용 가능 분리, 탭 로딩의 상단배치와 설정 이탈 후 제거, Commute의 내용선택/현재단어/주재생버튼, LongRadio의 현재문장·문장별버튼·하단재생바·저장시트 위계를 확인했어요. 실제 조작/재생·저장 결과는 June의 기존 격리fixture 결과를 재사용하며 직접 새로 실행했다고 쓰지 않아요.

gate의 실제 본 PNG는 **c7e3**예요. 최종81de의 `const close=`부터 끝까지 렌더구간은 `flipped→meaningVisible` 조건명 치환 후 동일함을 직접 비교했어요. 목록참조/id/front/back snapshot으로 보호하는 diff와 Ian의 정확81de 독립소스검토를 읽었어요. 새81de 캡처·첫commit AX·코드P2회귀실행으로 보고하지 않아요. 뜻을 보지 않고도 마지막통과 가능, 한국어처음숨김/다음재숨김·실장수/하단행동 위계를 기존 범위에서 수용해요.

tab의 첫진입 환영이 상단요약 일부를 약1초 덮는 **기존경미의견은 유지**해요. loading/환영 상호겹침과blur잔류 해소를 이 경미배치까지 해결했다고 쓰지 않아요. 기존동물/크기 캡처를 새fit승인으로 세지 않아요.

지갑의 June `gate30-light.png`는 캡처가 빈 화면이어서 그 장을 시각근거로 쓰지 않았어요. 기존 작성자 정확d0cd 자료 `gate30-light-390.png`를 대신 직접 확인했어요. 다른 상태 라이트/다크와 기존June DOM/결과도 함께 읽었으며 이 캡처 공백을 새 앱결함이나 전체HOLD로 확대하지 않았어요.

## 대기는 해당 후보만

- **Home fff3fe02345d9492554628b14f79a41ded4254a1**: June 동일SHA 1차 PASS 뒤 현재 PNG5장을 직접 확인해 **PASS_STATIC_CURRENT_HOME_FLOW_SCOPE**로 최종 수용해요. 이전650a의 수정후 실물 대기는 현재 통합SHA 증거로 해소했어요. 추천 맨위 고정·독립 책갈피 rail·주CTA1개·설정 선택/오류/재시도 위계가 명확하고 390 라이트/다크에서 본문/동물/버튼 겹침이 없어요. 저장실패 화면의 목록은 스크롤 영역이고 오류·취소·저장 영역이 유지돼요. 취소/저장실패/재시도/reload 동작 결과는 작성자 result 근거이며 제가 직접 조작한 결과가 아니에요.
- **Records30798**: 현재SHA/clean·실제source PNG6장·June동일SHA 1차 PASS를 확인하여 최종 수용해요. 상세는 [Records 판정](RECORDS-30798-REVIEW.md)에 있어요. 과거843e RED시험checkpoint/프로토타입은 현재 구현실물로 혼용하지 않아요. Paul 하위 money_storage_audit 에이전트의 read-only PASS를 직원 Ada 승인으로 기록하지 않아요.

기존7건 판정은 보존했고 8번째 LongRadio N2 별도후속도 수용했어요. [ff7 상세판정](LONGRADIO-N2-ff7-REVIEW.md)에 현재7PNG/작성자15결과/이전selector실패 구분과 한계를 적었어요. 요청8건의 좁은 최종수용은 전부 끝이에요. 신규디자인 확장은 없어요. 전체앱/실기/통합·빌드 승인은 아니에요.

Home HEAD/clean과 June 근거를 확인했고 소스9개·fixture3개·PNG5개/result1개의 SHA256을 대조했어요. 소스9개는 Windows CRLF와 Git LF를 정규화하면 정확 fff3 커밋 내용과 같아요(원시 바이트 해시는 구분 기록). fixture는 실제 RN 카드/ExperienceNativeModalHost를 import하지만 Routine context/storage는 공개 가짜 메모리예요. 통합 전320 큰글자 이미지를 현재 통합 승인으로 세지 않아요. 44pt 이상 기준은 June 소스값(탭64·설정48·행/Action56)을 인용하며 실제 터치/DOM 실측이 아니에요. 6tests/tsc PASS는 작성자 보고이며 독립 돈/소스 판정은 별도예요. 실제 추천 실행/원장/Native modal lifecycle/VoiceOver/iPhone/전체앱 PASS로 확대하지 않아요. 새 렌더·Metro·브라우저·테스트 실행은 없어요.

모두iPhone/VoiceOver/OS큰글자·실제Native차단/오디오잠금/원장·지급/통합성공을 보장하지 않아요. Commute는 물리스피커실청취 미검증, LongRadio저장은 격리priorityDemo만이에요. gate는최종SHA레이아웃소스비교만이에요. 코드/돈/독립P2 검토는 별도담당 결과이며 UI판정으로 대체하지 않아요. `native_iphone_verified:false`, 전체앱/빌드PASS아니에요. 통합·빌드는root만 수행해요. 대표님재승인질문은없으며 최종실기수용은별도예요.
