# 통합 A · 단독 작성/연결 계약

2026-11-12 최신 주문 기준. **Diana가 integrated/index.html 단독 writer**예요. a/b/c 초안과 공유팩은 보존해요. A의 색/표지/목록·상세·미니·전체·대본 스타일을 그대로 쓰며 선택 허브나 B/C의 다른 스타일을 추가하지 않아요. root는 허브 기본 URL만 연결해요. June/Ethan은 제안/검수 결과만 전달해요.

- 실제 공유 입력은 `../shared/sample-data.js`의 window.RADIO_SAMPLE, activeProgramId=n2-09예요. MP3는 segments[].audioSrc를 그대로 사용해요. 대본/음원 복제·새 뜻·새 음성·ASR/합성은 없어요. 08/10은 metadata-only/재생불가예요.
- 통합 DOM과 `Audio` 인스턴스는 각각 한 벌이에요. 목록/상세/미니/전체/대본/쉐도잉은 그 상태를 공유해요. PC 독립 화면도 추가 iframe/Audio 없이 같은 DOM을 phone 폭으로 보여요. root 허브의 iframe `?embedded=1&frame=1`에는 제품 외부바/워크벤치가 없고 100%×100dvh예요.
- public `window.RADIO_FLOW.getState()`는 programId/segmentId/currentTime/segmentDuration/sourceDurationSeconds/rate/playing/showKorean/mode를 반환해요. currentTime과 duration은 현재 문단의 실제 Audio값, sourceDurationSeconds=244는 원본 metadata예요. 전체244초의 정밀 타임라인으로 환산하지 않아요.
- `openEpisode(id)`, `showTranscript()`, `playParagraph(segmentId)`는 기존 흐름의 진입점이에요. `getSelectedSentence()`는 선택문장/원문단/문단id를, `getWords()`는 해당 program의 공유 words만 돌려줘요. `radio:state`/`radio:selection` 이벤트로 제안을 연결할 수 있어요. 별도 Audio/iframe/저장소 호출을 제안 코드에 넣지 않아요.
- 일본어 `。/！/？`는 문장 표시/선택 단위예요. 문장 선택은 원문맥만 전달하고 재생 위치를 바꾸지 않아요. 실제 재생/밝은 강조는 원본12문단 단위, 명시된 ‘이 문단 듣기’와 하단 previous/next만 문단을 바꿔요. 단어/문장 정밀싱크가 아니에요. 한국어는 제공된 문단 전체 뜻을 opt-in으로 보여요. 문장별 번역을 추정하지 않아요.
- 수동 wheel/touch 스크롤·문장 선택은 자동 추적을 멈추고 ‘현재 문단으로’가 복귀시켜요. 모드/미니/대본 전환은 재생 위치·배속을 초기화하지 않아요. 하단은 이전구간/중앙재생/다음구간이며 첫/끝 disable, native select5값 유지예요. 옛15/30초 skip과 별도 이전/다음 텍스트 행은 제거했어요.
- 실제 서버가 seekable을 제공하지 않으면 시간 progress 조작만 비활성/설명해요. 문단 전환/ended는 그대로예요. 새로운 서버/Range 설정은 이 파일의 책임이 아니에요.
- 쉐도잉은 한 문장 표시→그 문장이 든 기존 문단 듣기→직접 따라말하기 완료→다시듣기/다음문장이에요. 마이크/녹음/자동 음성평가는 없어요. 연습 중 ended는 자동 다음문단으로 넘어가지 않아요. ‘웹 연습 시안 · 보상 기준 검토 중’, 임의 분수/실제 원장/스크린타임 지급 연결 없음이에요.
- Ethan의 단어 dialog/메모리 내단어 제안은 수신했지만 현재 UI에 실제 저장처럼 연결하지 않았어요. 이후 추가 시 공유 words만, 문맥 미리보기→메모리 목록, X/Escape 포커스복귀·재생/배속 유지 원칙으로 Diana만 작성해요. June의 대본 제안도 같은 Audio/현재문단을 읽어요.

기존 A에서 실제재생/배속/ended/취소/320/390/PC 22건과 임베드후속8건을 승인받은 headless1개로 순차 확인하고 슬롯을 반납했어요. **최신 통합/문장/하단skip/쉐도잉 변경은 추가대형검사 중지 지시대로 정적 문법·단일Audio·마이크API0·옛skip제거만 확인했어요. 최신통합본 브라우저PASS로 승계하지 않아요.** root 허브 종합QA→June1차→Diana최종/대표님 확인으로 이어가요. 앱코드/서버/Metro/빌드/키/API/실저장 수정 없음이에요.

공식 참고를 직접 읽었어요. [Apple 대본](https://podcasters.apple.com/support/5316-transcripts-on-apple-podcasts)의 대본 진입/텍스트 재생·강조 흐름을 참고하되 우리 데이터는 문단 단위로 제한해요. [Pocket Casts 재생](https://support.pocketcasts.com/knowledge-base/playing-episodes-and-managing-your-queue/)의 하단미니→전체 및 상세/대본 연결을 참고했어요. 외부 아트/대본은 복사하지 않았어요.
