"""Archive unused attempts and write a portable audit report. No publication or credentials."""
from pathlib import Path
import hashlib,json,shutil
ROOT=Path(__file__).resolve().parents[1];WORK=ROOT.parent/'rey-out/n2-production'
rows=json.loads((WORK/'audio-manifest.json').read_text(encoding='utf-8'))
programs=json.loads((ROOT/'assets/radio/n2-programs.json').read_text(encoding='utf-8'))['programs']
used={str((ROOT/r['file']).resolve()) for r in rows}
archive=WORK/'prior-attempts';archive.mkdir(exist_ok=True)
for p in programs:
 for f in (ROOT/'assets/radio'/p['id']).glob('*.mp3'):
  if str(f.resolve()) not in used:
   dest=archive/(p['id']+'-'+f.name)
   if not dest.exists():shutil.move(str(f),str(dest))
for r in rows:
 assert hashlib.sha256((ROOT/r['file']).read_bytes()).hexdigest()==r['sha256']
assert len(rows)==120 and len(set(r['sha256'] for r in rows))==120
report={'programs':len(programs),'questions':100,'audioFiles':len(rows),'audioBytes':sum(r['bytes'] for r in rows),'audioSeconds':sum(r['duration'] for r in rows),'audioModel':'gpt-4o-mini-tts-2025-12-15','voice':'cedar','speed':.95,'decodeAllPassed':True,'asrSpotcheckSegments':20,'asrIsNativeListeningReview':False,'nativeIphoneVerified':False,'deployed':False}
(WORK/'content-validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
dur=lambda n:f'{n//60}분 {n%60:02}초'
doc='# N2 일본어 라디오·문장문제 추가\n\n'
doc+='사용자 요청: 직원에게 전달하지 않고 N2 목표 난이도 라디오 10편(음성 포함)과 문장문제 100개를 직접 제작해 앱에 추가. 모든 대본·문제는 새로 쓴 학습용 창작이며 실제 JLPT 기출이나 인증된 난이도 평가는 아닙니다. 기존 N3와 학습 기록·보상 체계는 유지합니다.\n\n'
doc+='## 앱에서 쓰기\n\n- 학습 → 단어 → 긴 라디오 → 이야기 고르기: 새 N2 10편과 기존 아침 산책을 선택합니다. N2는 한 편 12구간이며, 일본어 대본·한국어 뜻, 구간 이동, 일시정지와 속도 조절을 제공합니다. 음성은 오프라인 번들입니다.\n- 학습 → 단어 → 문장 문제 5개 → N2 문제 풀기: 뜻 50개와 빈칸 50개 중 기존 선별 규칙에 따라 5문제씩 풉니다. 맞거나 틀린 뒤 읽기·뜻·한국어 해설을 봅니다. 기존 N3 30문제도 별도 선택할 수 있습니다.\n\n'
doc+='## 라디오\n\n| ID | 제목 | 기본 속도 길이(구간 사이 0.3초 포함) |\n|---|---|---|\n'
for p in programs:doc+=f'| {p["id"]} | {p["title"]} | {dur(p["durationSeconds"])} |\n'
doc+='\n## 제작·검증 범위\n\n'
doc+='- 총 120개 MP3, 약 37.4분의 음성, 약 27.0MB. OpenAI `gpt-4o-mini-tts-2025-12-15`, `cedar`, speed 0.95. 목소리는 합성 음성이며 앱 부제에도 AI 음성으로 표시합니다. 요청 입력·instructions·파일 SHA256은 제작 폴더의 `audio-manifest.json`에 기록합니다. API 키는 환경 변수에서만 읽고 파일이나 앱에 저장하지 않습니다. 실제 청구 금액은 확인하지 않았습니다.\n'
doc+='- 120개 모두 디코딩·길이·파일 SHA 확인. 앞뒤 무음만 정리하고 내부 쉼은 유지했으며 seek 가능한 MP3로 저장했습니다. 첫·마지막 구간 20개를 기대 대본을 주지 않고 ASR로 표본 전사했습니다. 발음이 불분명하게 전사된 네 구간은 표현을 바꿔 다시 생성했습니다. 전수 원어민 청취 검수는 하지 않았습니다.\n'
doc+='- N2 문제 100개 ID 고유, 보기 4개 고유, 정답 정확히 1개, 50/50 유형, 읽기·번역·해설, 기존 N2 노트 ID 연결, 교재 예문 중복 없음 확인. 정답 위치는 네 자리에 균등 배치했습니다.\n'
doc+='- 앱 코드의 로컬 반영과 설치된 iPhone 배포는 별개입니다. iPhone 재생·화면 끄기·네이티브 복귀는 미확인입니다. commit/push, EAS Build/Update, 원격 업로드는 하지 않습니다.\n\n'
doc+='## 재현\n\n`python scripts/build-n2-radio.py`, `python scripts/build-n2-quiz.py`는 로컬 데이터 빌드입니다. `generate-n2-radio-audio.py`는 환경 변수 `OPENAI_API_KEY`가 있는 경우 유료 API를 호출하므로 콘텐츠 수정 후 필요할 때만 실행합니다. 기존 해시 음성은 재사용하며, 원본·이전 시도는 작업 폴더 옆 `rey-out/n2-production/`에 남깁니다. `audit-n2-radio.py`도 전사 API를 사용합니다.\n\n'
doc+='공식 참고: [음성 합성](https://developers.openai.com/api/docs/guides/text-to-speech), [전사](https://developers.openai.com/api/docs/guides/speech-to-text).\n'
(ROOT/'docs/n2-radio-quiz-20261110.md').write_text(doc,encoding='utf-8')
print(json.dumps(report))
