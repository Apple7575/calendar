# Haruka 전체375 JP-KO 수용 · 2026-11-12

최신 사용 데이터는 `assets/radio/revisions/n2-sentences-r3-jp-ko/catalog.json`이에요. 기존 r1과 선행37건 r2는 보존했어요. **10편375건 한국어 mapped / 0 pending, 문장음원은0 ready / 375 pending**이에요. 문장 뜻 검토와 음원 ready를 분리해요.

## 원본과 재현

- Haruka 완료본: `C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/review/radio-sentences-japanese-20261112/JP-KO.json`
- 같은 바이트 고정 입력: [inputs/all-375.JP-KO.haruka-20261112.json](inputs/all-375.JP-KO.haruka-20261112.json)
- 입력 SHA256: `2e6a989e2c7600ae0c40a1dcf99d1f70b8fc5937a75922d00cfa0f18547782c8`
- 원본 n2-programs SHA256: `11988b2bc94c6f2ad321b10576e0f09eceb5d32bec43cb9e9a29213cbcd4356a`
- r3 catalog SHA256: `1cf58d9b9318bbee09347256faa9bcac694de4e7010c63a13419f80d1a2be901`

```powershell
python -B scripts/radio-sentences/pipeline.py verify --revision n2-sentences-r3-jp-ko

# 재생성 시 기존 revision을 덮어쓰지 않고 새 이름을 사용해요.
python -B scripts/radio-sentences/pipeline.py build --revision n2-sentences-r4-jp-ko --production C:/Users/SSAFY/orca/workspaces/routine/cabezon/rey-out/n2-production --translations docs/ethan-radio-sentences/inputs/all-375.JP-KO.haruka-20261112.json
```

## 수용 검사

입력375개 ID 집합이 r1의375개와 정확히 같고 각 ja/jaSha256/programId/paragraphRef/ordinal/sourceSpan/legacyParagraphId/legacyAudioKey가 일치했어요. reviewer=haruka/reviewed=true, 원문 SHA, 비어 있지 않은 문장 KO를 확인하고 기존 apply_translations로 수용했어요. 여러 문장짜리 문단의 KO 전체를 문장에 복제한 항목은0이에요.

완료 입력의 n2-09 37건은 선행 고정37건과 모든 필드가 같아요. r3의375개 ID/JP/span/표시순서/부모120개/프로그램10개도 r1과 같아요. source-audio snapshot과 audio manifest의375개 entries는 r1과 완전히 같아 **번역을 넣으며 음원 상태를 승격한 항목이 없어요**. r1/r2 catalog 원래 SHA도 그대로예요.

회차별 정확 개수는 n2-01=30, 02=36, 03=38, 04=39, 05=39, 06=41, 07=38, 08=37, 09=37, 10=40이에요. [ALL-375-ACCEPTANCE.json](ALL-375-ACCEPTANCE.json)은 `PASS_DATA_JOIN_ONLY`예요. r3 생성/verify에서 원본120 MP3 hash/bytes 검증도 통과했어요. pipeline 코드는 변경하지 않아 직전 동일 코드의13개 검사(skip0)·tsc 종료0 결과를 재사용하고, 이번375건의 추가 실데이터 조인/불변성/verify를 별도로 실행했어요. 앱 테스트·음원 청취·ASR를 다시 실행한 것은 아니에요.

## Sophie / root 인계

Sophie는 r3의 `sentence.id`로 한국어를 조인하고 [N2-09-ID-CONTRACT.json](N2-09-ID-CONTRACT.json)의 선행37 ID도 계속 사용할 수 있어요. 표시 ordinal이나 동일한 JP hash만으로 다른 회차를 조인하지 않아요. sourceSpan은 Unicode code point이며 `Array.from(parent.ja)` 기준이에요. 이 위치는 음원의 시작/끝 시간이 아니에요.

기존 문단 재생·진도 ID와 앱 코드는 변경하지 않았어요. 새375문장 음원은 모두 pending이므로 기존 문단 MP3를375개 문장 clip처럼 alias/재생 가능 표시하지 않아요. 자동 ASR/정렬·균등시간·무음 자동PASS·TTS·모델 다운로드·키/env 접근은 없어요. 경계 입력은 여전히 root 확인이 필요해요. 기존8소리 갤러리는 Felix 공용앱 이식 소유로 중복 제작하지 않아요.

Haruka의 언어 검토는 받아 보존했지만, 별도 인물의 독립 일본어/한국어 교열·음원과의 청취 대조·문장경계·375clip·iPhone/앱 UI는 미검증이에요. Haruka가 설명한 일부 설명조/열거형 문장을 임의로 합치거나 원문/ID를 수정하지 않았어요.
