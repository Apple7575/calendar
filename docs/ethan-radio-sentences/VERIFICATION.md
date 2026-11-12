# 검사 결과 · 2026-11-12

브랜치 `feature/ethan-radio-sentences-20261112`, 기준 local develop `2227a29e959a6aee219d0df516001b91336b02dc`, tree `C:/Users/SSAFY/orca/workspaces/routine/goatfish/radio-sentences`예요. 원본/기존 앱파일 수정 없이 신규 scripts/전용docs/revision 파일만 추가했어요.

## 실제 검사

- `python -B scripts/radio-sentences/test_pipeline.py --ffmpeg <기존 설치 FFmpeg 경로> -v`: **13개 통과, skip0**예요. 최종 검사 약1초이며 작은 fixture만 사용했어요.
- fixture 검사는 정확 source span/따옴표 보존, 내용 기반 ID·앞 문장 삽입/반복 텍스트, KO pending·문단뜻 복제 거부, 원본 map/음원 해시 변경, unknown/중복/stale/미검토/균등/침묵 경계 거부, NaN/Infinity/bool/역순/겹침/범위 밖, 경로 이탈/덮어쓰기/가짜 pending audio를 확인했어요.
- 실제 기존 FFmpeg로 **검수용 1초 PCM WAV의 승인된0.4초 창만** 추출하고 9600 frames·SHA·길이·새 경로·원본 불변을 확인했어요. 이 clip은 임시 fixture에만 있고 실제 N2 문장 음원으로 배포하지 않아요. N2 MP3의 문장 경계/발음 검증으로 확대하지 않아요.
- `python -B scripts/radio-sentences/pipeline.py build --production C:/Users/SSAFY/orca/workspaces/routine/cabezon/rey-out/n2-production`: 실제10편/120문단/375문장 revision을 생성하고 원본120 MP3 SHA/bytes가 모두 일치했어요. 이어 `verify` 읽기 전용 재검사도 통과했어요.
- 결과: sourceMp3Verified120 / readyAudio0 / pendingAudio375 / mappedKorean0 / pendingKorean375. catalog의 모든 ID/JP/source span/부모참조는 현재 원본에서 재생성한 값과 일치했어요. pending에는 file/sha/bytes/시간=null, playable=false예요.
- `node node_modules/typescript/bin/tsc --noEmit`: 종료0, 진단없음을 읽었어요. TS/앱코드 변경이 없으므로 Jest·화면 재검사는 하지 않았어요.

## 보존·입력 SHA256

| 원본 | 검사 SHA256 |
| --- | --- |
| assets/radio/n2-programs.json | 11988b2bc94c6f2ad321b10576e0f09eceb5d32bec43cb9e9a29213cbcd4356a |
| assets/radio/n2RadioAudio.ts | 3f1cdf566d68e595dc37a642390e80571171ee769da2db04bc09f6a21a8a3e9c |

120 MP3 각각의 SHA/bytes/원본 JA SHA는 revision/source-audio.json에 있어요. catalog 부모 한국어는 그대로 보존하고 문장 한국어는 자동 매핑하지 않았어요. 원본 audio/progress ID를 새 ID로 치환하거나 앱 저장을 쓰지 않았어요. 기존 `build-n2-radio.py`·`audit-n2-radio.py`·서비스/키를 읽는 word-repair 실행 코드는 호출/import하지 않았어요. production/보존 ASR JSON만 읽었어요.

## 한계 / root 확인

검토한 기존 production의 ASR JSON63개는 문장별 경계가 없어요. 375개의 의미/발음/경계를 자동 PASS하지 않았고 실제 새 N2 clip은0개예요. 타이밍/번역이 필요하면 [RESOURCE-HANDOFF.md](RESOURCE-HANDOFF.md)의 구체 입력을 root가 제공하거나 승인된 담당/리소스를 정해야 해요. 새 TTS/유료/모델 다운로드/대형 ASR CPU·GPU/API·키·env 접근은 없어요. iPhone/native·Sophie 앱 연결·진도 이관·실제375clip/KO 품질은 미검증이에요. 빌드/merge/push는 없어요.
