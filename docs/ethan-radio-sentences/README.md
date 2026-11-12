# N2 문장 자산 pipeline · 2026-11-12

**최신 번역 반영:** Haruka의 전체375문장 JP-KO 검토를 별도 `n2-sentences-r3-jp-ko`에 수용했어요. 문장 한국어375 mapped/0 pending이며 **음원은375 전부 pending**이에요. [전체 인계](ALL-375-KO-HANDOFF.md)를 봐요. 우선37건의 r2·[37 ID 계약](N2-09-ID-CONTRACT.json), 아래 r1 초기 상태는 보존돼 있어요.

원본 10편·120문단·120 MP3를 보존한 채 **375문장 catalog와 별도 revision manifest**를 만들었어요. 앱 LongRadio/player/기존 진도 ID/audio map을 연결하거나 바꾸지 않아요. 앱 연동은 Sophie 소유예요.

초기 결과는 `assets/radio/revisions/n2-sentences-r1/`이며, 아래 표는 r1의 보존 기록이에요. 최신 번역은 r3를 사용해요.

| 파일 | 내용 |
| --- | --- |
| catalog.json | 10편/120문단/375문장, 원본문단 FK·문자 위치·정확 JP·stable ID |
| audio-manifest.json | 375개 모두 pending_alignment, playable=false, file/sha/시간=null |
| source-audio.json | 기존120 MP3의 파일/bytes/SHA/원문SHA·원본 JSON/audio map SHA |
| existing-evidence-audit.json | 기존 ASR JSON63개 파일별 hash/키 목록, 경계 근거로 자동승격하지 않음 |

**문장 음원 0 ready / 375 pending, 문장 한국어 0 mapped / 375 pending**이에요. 문장 데이터 생성·정적검사 PASS를 음원 제작 완료나 앱/실기 PASS로 해석하지 않아요. 기존 ASR은 transcript/similarity를 보존한 60개 개별 결과+3개 요약이며 문장/단어 타임스탬프가 없었어요. 다른 음원의 word-repair API 스크립트는 실행하지 않았어요.

## 재현 명령

Python 표준라이브러리만 사용해요. 새 설치·모델·TTS·ASR·환경변수·키·네트워크 호출이 없어요. `build`는 로컬 자산 생성 명령이며 앱 빌드가 아니에요.

```powershell
# 기존 revision 검사: 쓰기 없음
python -B scripts/radio-sentences/pipeline.py verify

# 빈 새 revision으로만 생성. 같은 이름이 이미 있으면 무조건 거부해요.
python -B scripts/radio-sentences/pipeline.py build --revision n2-sentences-r2 --production C:/Users/SSAFY/orca/workspaces/routine/cabezon/rey-out/n2-production

# 로컬 fixture 검사. 기존 설치 FFmpeg만 명시적으로 사용해요.
$ffmpegPath = (Get-Command ffmpeg).Source
python -B scripts/radio-sentences/test_pipeline.py --ffmpeg $ffmpegPath -v
```

입력은 기존 `assets/radio/n2-programs.json`, `n2RadioAudio.ts`, 원본120 MP3와 명시한 production/audio-manifest.json이에요. production의 generation/ASR 실행 스크립트는 import/실행하지 않아요. 원본파일 SHA/bytes/JA SHA가 맞지 않거나 source audio 경로가 radio 밖이면 생성 전에 거부해요.

## stable ID와 번역 계약

ID 예: `n2-01.p001.sf8b072c7faa0a4fe`. 프로그램·원본문단 ID + 정확 문장 UTF-8 SHA256 앞16자리예요. 같은 문단의 다른 문장을 앞에 삽입해도 기존 문장 ID는 유지돼요. 같은 문장이 문단에 반복될 때만 두 번째부터 `.r2`처럼 발생순서를 덧붙여 충돌을 피하고, 해시 충돌은 거부해요. `ordinalInProgram`은 표시 순서이며 ID/진도키가 아니에요. 텍스트가 바뀌면 새 ID이고 자동 진도 이관은 없어요.

분리는 `。`에서만 하며 해당 문장 뒤 닫는 일본어 따옴표/괄호는 함께 보존해요. `？/！`·문자 수·침묵·시간비율로 임의 분할하지 않아요. `sourceSpan`은 **Unicode code point** 위치예요. JS가 재구성하면 `Array.from(parent.ja).slice(start,end).join('')`를 사용해야 해요. 원본 JA/KO는 paragraphs에 한 번만 보존하고 sentences는 paragraphRef로 참조해요.

문단 KO를 문장마다 복사하거나, JP/KO 문장 개수가 같다는 이유로 순번을 매핑하지 않아요. 현재 모든 sentence.ko는 null이에요. 명시적 번역 입력을 쓰려면 `routine.radio-sentences.translations.v1`, sourceProgramsSha256, entries[{sentenceId,jaSha256,ko,reviewed:true,reviewer}]가 필요해요. 한 문장에 여러 문장짜리 문단 KO 전체를 복제하면 거부해요. 입력 파일 SHA·검토자를 sentence.koEvidence에 남겨요.

## 경계가 준비된 뒤 clip 생성

[BOUNDARY-TEMPLATE.json](BOUNDARY-TEMPLATE.json)은 첫 문장용 **미확정 양식**이며 그대로는 거부돼요. 시간이 null이고 reviewed=false예요. 승인된 경계 JSON의 schema는 `routine.radio-sentences.boundaries.v1`이에요. sourceProgramsSha256, 각 sentenceId/정확 ja/jaSha256/원본 MP3 SHA, source MP3의 **decoded audio 기준** startSeconds/endSeconds, 검토자와 참조 문서가 필요해요. method는 `human-reviewed-forced-alignment` 또는 `human-annotated-boundaries`만 받아요. 이 검토 증거는 수동 입력의 출처이지 pipeline이 의미·발음을 자동 판정했다는 뜻이 아니에요.

```powershell
python -B scripts/radio-sentences/pipeline.py build --revision n2-sentences-r2 --production C:/Users/SSAFY/orca/workspaces/routine/cabezon/rey-out/n2-production --alignment C:/approved-boundaries.json --extract --ffmpeg C:/existing/ffmpeg.exe
```

근거가 없는 문장은 계속 pending이에요. reviewed 경계만 제공하고 --extract를 생략하면 pending_extraction/file=null이며 ready로 바꾸지 않아요. 숫자 NaN/Infinity/bool, 역순/겹침/원본길이 밖 경계, 다른 JP/MP3 SHA, 미검토/침묵/균등 경계는 거부해요. 추출은 FFmpeg 1스레드, -n(덮어쓰기 금지), 입력 디코딩 뒤 정확 시간으로 자르고 24kHz/mono/16bit PCM WAV를 새 revision/clips에만 써요. WAV 디코딩·실제 frames/길이(2 sample 이내)·SHA·bytes를 다시 검증해야 playable=true예요. 침묵 분석·ASR 유사도로 경계를 자동 PASS하지 않아요.

생성은 새 디렉터리에만 가능하고 verify는 읽기 전용이에요. 실패 중 남은 새 산출물은 자동 삭제/수리하지 않아요. 다른 revision 이름으로 재시도하고 실패 디렉터리는 보존해요. pipeline이 원본/파일/브랜치를 지우지 않아요. 테스트도 자체 임시 fixture를 삭제하지 않고 남겨요.

## Sophie 앱 연결 경계

새 sentence ID는 기존 paragraph/audio/progress ID를 대체하지 않아요. 현재 manifest는 음원 375개가 존재하지 않으므로 앱에 바로 연결하면 안 돼요. `playable===true && pending===false && status==='ready'`이며 새 file/sha가 실제 검증된 항목만 추후 재생할 수 있어요. 원본문단 MP3를 여러 문장의 음원처럼 alias하거나 null KO를 문단 뜻으로 몰래 대체하지 않아요. 문단으로 되돌아갈 수 있는 source 참조는 보존돼요. 완성 asset 계약·commit은 Sophie에게 전달하되 앱 코드·진도 저장은 본인 범위 밖이에요.
