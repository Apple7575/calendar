# 승인 A안 · RN UI 통합

> 최신 root 범위 확대: 연습 모드의 한 문장 듣기는 설치 expo-speech14.0.8 일본어 기기 목소리로 읽어요. 정확 문장·ja-JP system voice 목록·실제 onDone/오류·Speech.stop/token을 사용해요. 원본 라디오/문단 녹음과 출처를 구분하고375 clip 생성완료로 부르지 않아요. Haruka 전체375 KO 고정 입력SHA `2e6a989e2c7600ae0c40a1dcf99d1f70b8fc5937a75922d00cfa0f18547782c8`를 원본 span/legacy ID와 확인해 기기 읽기 화면의 기본숨김 문장뜻에 join했어요. 아래의 ‘연습 듣기는 기존 구간만’ 설명은 초기 단계 이력이며 이 승인 범위로 대체돼요. 새 TTS 어댑터/회귀1파일을 포함해 관련7 Jest→tsc를 대기해요. 기존 tts/stt/engine/pipeline은 수정하지 않았어요.

2026-11-12 · RN UI 코드와 관련 대역 회귀 검사를 마쳤어요. 실제 iPhone UI/발화/녹음 평가는 미검증이에요.

branch `feature/sophie-radio-podcast-20261112`, base `2227a29e959a6aee219d0df516001b91336b02dc`, tree `bladderwrack/radio-podcast-20261112`예요. 원 main과 기존 Sophie tree는 수정하지 않았어요. 승인 웹 참조는 `team-reports/design/long-radio-concepts-20261112/integrated/index.html`, SHA256 `4BB506B6CD0A2C2DCCEFFA972B4D1C88EECE149479D8FC1D95E033D1692AA9E5`예요.

## 사용자 흐름

기존 LongRadio 라우트 안에서 목록→프로그램 소개/회차 목록→회차 상세→미니→전체→대본·큰 글자·아이콘 쉐도잉이 이어져요. A안의 표지/위계/단일 재생 흐름을 RN View/Text/Image/Pressable/FlatList/ScrollView로 옮겼어요. 표지 고양이는 승인 HTML에 포함된 기존 PNG를 변형 없이 복사했어요. 생성/외부 이미지 요청은 없어요. 전역 root/nav는 수정하지 않았고 미니는 라디오 탐색 화면 안에 있어요. 다른 탭 위에 새 미니를 얹는 기능은 추가하지 않았어요.

재생 상태는 기존 longRadioPlayer 하나를 구독해요. 같은 회차의 접기/펴기·대본·큰 글자 이동은 start/seek를 부르지 않아요. 다른 회차를 명시 시작할 때만 기존 commute stop→long start 순서를 사용해요. 기존 active audio 키로 재진입한 N2 회차를 복원하고 N2 10편/기존 N3를 별도 프로그램 목록에서 보존해요. 배속 popup은 정확1/1.25/1.5/1.75/2의 접근성 radio 목록이며 ExperienceModal을 써요. 초단위 재생 위치를 꾸미지 않고 실제 구간 위치만 표시해요. 하단은 이전/다음 실제 구간 아이콘이고 초 skip은 없어요.

대본의 한글 뜻은 기본 숨김이에요. 기존 selectable Row와 별도 ‘여기서 듣기’/‘단어 저장’을 사용해요. 저장 시트·source-capture helper·RoutineProvider·myWords·ExperienceModal 인프라는 수정하지 않았어요. 캡처한 program/index를 유지하고 재생이 진행돼도 원문/입력을 바꾸지 않아요. 원문 포함/미리보기 무쓰기/최종중복/취소/실패 계약을 보존해요.

## 쉐도잉의 실제 범위

화면 표시 문장을 원본 구간/offset에 연결해 보여줘요. Haruka의 검수된 문장KO375건은 stable ID·원문/legacy ID/span을 확인해 표시 데이터에만 연결했고 기본 숨김이에요. Ethan r3 `413f03c3`은 KO375mapped/음원375pending이에요. 원본 라디오는 기존 실제 구간을 재생하고 연습의 한 문장 듣기는 별도 기기 읽기예요. resolver/audio map은 변경하지 않았어요. 문장 clip·타임스탬프·새 번역을 생성하거나 문단 음원을 문장 음원인 것처럼 표시하지 않아요.

마이크를 누른 뒤에만 기존 설치 native speech 모듈을 `ja-JP`, `requiresOnDeviceRecognition:true`, `recordingOptions.persist:false`로 호출해요. 미지원/Expo Go/웹에서 서버 전사·모델 다운로드로 대체하지 않아요. 다른 recognition이 active면 중단·교체하지 않고 안내해요. 권한 거부·취소·권한 창 중 취소·음성 없음·늦은 결과·배경/이탈을 처리해요. 인식된 실제 텍스트만 ‘들린 말’로 표시하고 원문 불일치 때 명시해요. 글자 동일 비교는 정확도·발음 점수·보상 판정이 아니에요. 실제 녹음 파일·평가·저장·보상은 없고 #91 정책을 만들지 않았어요. 기존 stt/useSpeech/usernotes 호출부는 수정하지 않았어요. stt.ts의 서버 transcribe fallback도 호출하지 않아요.

## root / Leo 통합 계약

longRadioPlayer는 Leo 단독 writer예요. Sophie tree에는 엔진 diff가 없어요. UI rate 5값 요청 patch와 snapshot 계약은 `team-reports/contracts/sophie-to-leo-radio-{rate-20261112.patch,player-20261112.md}`예요. UI 필수 필드는 기존 status/index/total/sentence/rate/stalled/keepFailed이며 optional loading은 안내에만 사용해요. 실제 Sound 성공/MPRemote 동기 접수·AV 완료 ack/직렬화/토큰/NowPlaying/세션은 Leo 결과와 root 검수가 필요해요. Sophie 단독 결과를 native 미디어 완료로 표시하지 않아요.

최신 develop2a52c172의 CloseControl 파일을 동일 blob으로 복사해 새로운 RN 닫기에 사용해요. root는 기존 CloseControl 및 ui.tsx의 Action/Link 닫기 변환을 그대로 살려야 해요. 공용 ui.tsx/홈을 오래된 base 파일로 덮지 않아요. rebase/merge로 다른 writer 코드를 끌어오지 않았어요. SwiftShield/app.json/plugin/의존성/lock은 수정하지 않았어요.

## 검사 상태

root의 명시 슬롯 배정 후 아래 관련7파일 Jest→tsc를 직렬 실행했어요. 최종 유효 결과는7 suites/31 tests PASS와 tsc exit0이에요. 최초 실행은 화면 JSX 닫힘 누락과 취소 대역 locator 실패가 있었고, 고친 뒤 영향 화면/쉐도잉만 재검사했어요. 화면 아이콘은 폰트 로더의 expo-asset 해석 실패로 대역 처리했어요. 첫 tsc의 배열 union 추론/대역 인수 타입2개를 수정한 뒤 영향2 suites/7 tests와 tsc를 재실행해 통과했어요. 전체 suite나7파일 전체 반복은 하지 않았어요.

```powershell
npm.cmd test -- --runInBand src/__tests__/radioPodcast.test.ts src/__tests__/radioShadowSpeech.test.ts src/__tests__/radioSentenceReader.test.ts src/__tests__/radioShadowing.test.tsx src/__tests__/longRadioScreen.test.ts src/__tests__/longRadioWordSheet.test.tsx src/__tests__/n2LearningContent.test.ts
npm.cmd run typecheck
```

검사 소스를 먼저 쓰고 구현했으나 CPU 조율 때문에 사전 RED 실행 근거는 없어요. 최초 실패 및 영향 재검사 결과를 읽고 커밋해요. 원장/보상/서버전사 호출이 새 어댑터에 없고 보호 파일 diff0을 소스로 확인했어요. 실제 녹음·발화/발음 평가·#91 지급은 미구현 별도 후속이에요. 새 서버/Metro/브라우저/EAS/앱 실행/실발화/실기 검증은 하지 않았어요. 실제 iPhone13Pro 화면/선택/키보드/VoiceOver·일본어 보이스/온디바이스 인식·권한·오디오 복귀는 대표님 확인 필요예요. RN UI 통합 코드와 native 모듈 없는 테스트 대역을 신규 모든 기능 완료로 부르지 않아요.
