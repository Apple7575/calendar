# Haruka n2-09 JP-KO 37문장 수용 · 2026-11-12

이 문서는 선행37건 수용 시점의 보존 기록이에요. 이후 전체375건이 완료돼 r3로 수용했으며 현재338건이 남아 있는 상태가 아니에요. 최신 상태는 [ALL-375-KO-HANDOFF.md](ALL-375-KO-HANDOFF.md)를 봐요.

Haruka가 제공한 **고정 n2-09.JP-KO.json 37건만** 읽어 stable ID로 조인했어요. 계속 작성 중인 전체 JP-KO.json은 가져오지 않았어요. r1은 보존하고 `assets/radio/revisions/n2-sentences-r2-n2-09-ko/`를 새로 만들었어요. 기존 pipeline·앱·원본 N2/MP3/진도 ID는 수정하지 않았어요.

- 원본: `C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/review/radio-sentences-japanese-20261112/n2-09.JP-KO.json`
- 재현용 같은 바이트 입력: [inputs/n2-09.JP-KO.haruka-20261112.json](inputs/n2-09.JP-KO.haruka-20261112.json)
- 번역 입력 SHA256: `16286cffc7301fe59864dc55076c244f700f4a94b0f68e5fb3fbdfa9ed1c41a1`
- 원문 n2-programs SHA256: `11988b2bc94c6f2ad321b10576e0f09eceb5d32bec43cb9e9a29213cbcd4356a`
- 기존 r1 catalog SHA256: `2138ecf490d9fcfab6078ce60524866598aaf5cd543f3e756faa7be6c2080f98`
- r2 catalog SHA256: `95519a11e29a91ba38d121023ed7ed51f7d33dce07daf258706861d7455078ed`

## 확인 결과

37건 ID 집합이 r1의 **n2-09 전체37건과 정확히 일치**해요. 제공된 ja/jaSha256/programId/paragraphRef/ordinal/sourceSpan/legacyParagraphId/legacyAudioKey를 모두 원본 catalog에 대조했어요. reviewer=haruka/reviewed=true와 source SHA도 일치했고 apply_translations가 수용했어요. 다른 회차에 같은 JP/해시가 있어도 stable ID로 구분해 n2-09에만 반영했어요.

r1↔r2의 모든375개 ID/정확JP/span/순서/부모120개/프로그램10개는 같아요. audio manifest의375개 entries와 source-audio snapshot도 완전히 같아요. **번역은37 mapped/338 pending, 문장음원은0 ready/375 pending**이에요. 문단 KO 복제는0이고 나머지338개는 null을 유지해요. 결과는 [N2-09-ACCEPTANCE.json](N2-09-ACCEPTANCE.json)의 `PASS_DATA_JOIN_ONLY`예요.

```powershell
python -B scripts/radio-sentences/pipeline.py verify --revision n2-sentences-r2-n2-09-ko

# 다시 만들려면 반드시 비어 있는 새 revision을 사용해요.
python -B scripts/radio-sentences/pipeline.py build --revision n2-sentences-r3-n2-09-ko --production C:/Users/SSAFY/orca/workspaces/routine/cabezon/rey-out/n2-production --translations docs/ethan-radio-sentences/inputs/n2-09.JP-KO.haruka-20261112.json
```

기존 로컬 검사13개(skip0)와 r2 verify가 통과했어요. `tsc --noEmit`도 종료0·진단없음을 읽었어요. 번역 검토는 Haruka의 JP/KO 의미 대응이며 Ethan의 독립 한국어 교열/발음/음원 경계 청취/실기 검수는 아니에요. Haruka 인계의 문장30/31 설명조·앞뒤 연결과 의미상 유보를 임의로 합치거나 바꾸지 않았어요.

## Haruka / Sophie 계약

[N2-09-ID-CONTRACT.json](N2-09-ID-CONTRACT.json)은 정확37개 ID/JP/SHA/sourceSpan/legacy audio 참조예요. sourceSpan은 Unicode code point이며 JS는 Array.from(parent.ja)를 기준으로 읽어요. ID 형식·원문 SHA는 Haruka 지정 터미널에 실제 send로 전달해요.

Sophie는 n2-09의 검토된 KO만 해당 stable ID에 조인할 수 있어요. `reviewed_sentence_mapping`은 문장음원 ready가 아니에요. 현재375음원은 모두 재생 불가이며 원본문단 MP3를 문장별 음원처럼 복제/alias하지 않아요. 자동 ASR/정렬·TTS·모델 다운로드는 실행하지 않아요.

후속338건은 계속 작성 중이에요. 새로운 revision을 생성할 때 n2-09의37건을 빠뜨리지 않도록 **기존37건을 포함한 고정 전체 입력**을 받아 검증해야 해요. pipeline은 원본에서 재생성하므로338건만 주면 새 revision의 n2-09 KO가 null로 돌아가요. 기존37건과 신규338건을 조인하려면 ID/JA hash를 확인하고 중복·충돌을 거부한 전체375건 입력을 사용해요. 현재 작성 중인 파일을 임의로 읽어 완료 처리하지 않아요.
