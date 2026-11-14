"""One clip per sentence for the N2 long radio, plus the curated pre-listening word audio.

Default is a DRY RUN: it lists jobs, characters and an estimated cost. It never reads credentials and
never touches the network in dry-run mode.

  python scripts/generate-n2-radio-sentence-audio.py                       # dry run (all jobs)
  python scripts/generate-n2-radio-sentence-audio.py --only=sentences      # dry run, sentence clips only
  python scripts/generate-n2-radio-sentence-audio.py --generate --max-new=900 --budget-usd=6

--generate needs OPENAI_API_KEY in the environment (read only at that moment, never printed) and
ffmpeg/ffprobe on PATH. It is resumable: a finished clip is skipped, a downloaded raw clip is reused, and
filenames carry the request hash, so changed text or instructions make a new file. Output:
  assets/radio/<program>/s###-<hash12>.mp3              one sentence (key "<program>/s###")
  assets/radio/prep/<program>/w##-<hash12>.mp3          curated word, read in kana (key "prep/<program>/w##")
  assets/radio/prep/<program>/e##-<hash12>.mp3          curated word's example sentence (key "prep/<program>/e##")
  assets/radio/radio-sentence-audio-manifest.json       every ready clip (key, file, sha256, duration...)
After a run it rebuilds assets/radio/n2SentenceAudio.ts (static requires for Metro) through
scripts/build-radio-sentence-audio-map.py; run that script alone to rebuild the map by hand.

Options: --only=sentences|words|all  --program=n2-01[,n2-02]  --max-new=N (API calls this run, default 50)
         --budget-usd=X (stop before the running estimate passes X, default 6)  --workers=N (default 4)
"""
from pathlib import Path
import argparse, concurrent.futures, hashlib, json, os, re, shutil, subprocess, sys, threading, time, urllib.error, urllib.request

ROOT = Path(__file__).resolve().parents[1]
RADIO = ROOT / 'assets/radio'
SENTENCES = RADIO / 'n2-sentences.json'
PREP = RADIO / 'n2-prep-words.json'
MANIFEST = RADIO / 'radio-sentence-audio-manifest.json'
CACHE = ROOT / '.cache/radio-tts/raw'
MODEL = os.environ.get('RADIO_TTS_MODEL', 'gpt-4o-mini-tts-2025-12-15')  # GMS only serves the undated alias: RADIO_TTS_MODEL=gpt-4o-mini-tts
VOICE = 'cedar'
# 11/14 대표님 음질 비교(A/B/C): 0.95배 + MP3 재압축(A)은 지지직, 1.0배 원본(B)이 깨끗했다.
# 그래서 무손실 WAV로 받아 앞뒤만 자르고 MP3는 한 번만 만든다(128k). 속도는 단어카드처럼 1.0.
SPEED = float(os.environ.get('RADIO_TTS_SPEED', '1.0'))
FORMAT = 'wav'
MP3_BITRATE = '128k'
STALE_CLIP = re.compile(r'^(s\d{3}|w\d\d|e\d\d)-[0-9a-f]{12}\.mp3$')
# Same narrator as the grouped clips (generate-n2-radio-audio.py), told it is one sentence of a longer talk.
SENTENCE_INSTRUCTIONS = '標準的な日本語の落ち着いたラジオの語り手として、自然な抑揚で読んでください。中上級の日本語学習者向けです。これは長い話の中の一文です。本文だけを一度読み、前置き、説明、翻訳、繰り返しを追加しないでください。句読点に自然な短い間を置き、単語ごとに区切らないでください。'
# Same wording as the word deck audio (n2-generate-corpus-audio.mjs).
WORD_INSTRUCTIONS = 'Speak this single Japanese vocabulary item exactly once in natural standard Japanese. Do not repeat, spell, explain, or add any other words. No introduction. Neutral, clear delivery.'
def example_instructions(word: str, reading: str) -> str:
    return f'日本語の語彙学習用音声です。標準的な日本語で、落ち着いた自然な声ではっきり読んでください。本文だけを読み、説明や前置き、読み方の紹介を追加しないでください。本文中の「{word}」は「{reading}」と読みます。単語ごとに区切らず、文全体を自然な抑揚で一回だけ読んでください。'

# Price used for the estimate (OpenAI gpt-4o-mini-tts): ~$0.015 per minute of audio out, $0.60 / 1M text tokens in.
USD_PER_AUDIO_MINUTE = 0.015
USD_PER_INPUT_TOKEN = 0.60 / 1_000_000
FALLBACK_CHARS_PER_SECOND = 6.0


def chars_per_second() -> float:
    """Calibrated on the grouped N2 clips that already exist (same voice, same speed)."""
    try:
        programs = json.loads((RADIO / 'n2-programs.json').read_text(encoding='utf-8'))['programs']
        chars = sum(len(s['ja']) for p in programs for s in p['sentences'])
        seconds = sum(p.get('durationSeconds') or 0 for p in programs)
        return chars / seconds if seconds else FALLBACK_CHARS_PER_SECOND
    except (OSError, KeyError, ValueError):
        return FALLBACK_CHARS_PER_SECOND


def request_hash(payload: dict) -> str:
    return hashlib.sha256(json.dumps(payload, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def build_jobs(only: str, programs_filter: set[str] | None) -> list[dict]:
    jobs = []
    def add(kind, key, program, stem, text, instructions, folder):
        payload = dict(model=MODEL, voice=VOICE, input=text, instructions=instructions, response_format=FORMAT, speed=SPEED)
        digest = request_hash(payload)
        dest = folder / f'{stem}-{digest[:12]}.mp3'
        jobs.append(dict(kind=kind, key=key, program=program, payload=payload, hash=digest, dest=dest))
    if only in ('all', 'sentences'):
        for program in json.loads(SENTENCES.read_text(encoding='utf-8'))['programs']:
            if programs_filter and program['id'] not in programs_filter:
                continue
            for s in program['sentences']:
                assert s['audio'] == f"{program['id']}/s{s['n']:03}"
                add('sentence', s['audio'], program['id'], f"s{s['n']:03}", s['ja'], SENTENCE_INSTRUCTIONS, RADIO / program['id'])
    if only in ('all', 'words'):
        for pid, words in json.loads(PREP.read_text(encoding='utf-8'))['programs'].items():
            if programs_filter and pid not in programs_filter:
                continue
            for w in words:
                n = w['audio']['word'].rsplit('/w', 1)[1]
                # Kana input, like the word deck, so the voice never guesses a kanji reading.
                add('word', w['audio']['word'], pid, f'w{n}', w['reading'], WORD_INSTRUCTIONS, RADIO / 'prep' / pid)
                add('example', w['audio']['example'], pid, f'e{n}', w['example']['ja'], example_instructions(w['word'], w['reading']), RADIO / 'prep' / pid)
    keys = [j['key'] for j in jobs]
    if len(keys) != len(set(keys)):
        raise SystemExit('Duplicate audio keys')
    return jobs


def estimate(jobs: list[dict], cps: float) -> dict:
    chars = sum(len(j['payload']['input']) for j in jobs)
    seconds = sum(max(1.0, len(j['payload']['input']) / cps) + .4 for j in jobs)  # +0.4 s lead-in/out before trimming
    tokens = sum(len(j['payload']['input']) + len(j['payload']['instructions']) for j in jobs)  # ~1 token per JA char: generous
    audio_usd = seconds / 60 * USD_PER_AUDIO_MINUTE
    text_usd = tokens * USD_PER_INPUT_TOKEN
    return dict(jobs=len(jobs), chars=chars, audioMinutes=round(seconds / 60, 1), estimatedUSD=round(audio_usd + text_usd, 3),
                withMarginUSD=round((audio_usd + text_usd) * 1.3, 3))


def checked(args):
    flags = subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0
    r = subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, creationflags=flags)
    if r.returncode:
        raise RuntimeError('Audio conversion failed: ' + r.stderr.decode('utf-8', errors='replace')[-300:])
    return r


def duration(path: Path) -> float:
    return float(json.loads(checked(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', str(path)]).stdout)['format']['duration'])


def trim(raw: Path, dest: Path, minimum: float):
    """Same silence trim as the grouped clips: cut leading/trailing silence, keep a short tail."""
    total = duration(raw)
    log = checked(['ffmpeg', '-hide_banner', '-i', str(raw), '-af', 'silencedetect=noise=-45dB:d=0.08', '-f', 'null', '-']).stderr.decode(errors='replace')
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', log)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]
    start = max(0, ends[0] - .02) if starts and starts[0] < .03 and ends else 0
    end = min(total, starts[-1] + .08) if starts and ends and ends[-1] >= total - .05 else total
    if end - start < minimum:
        raise RuntimeError(f'Clip too short after trim ({end - start:.2f}s): {dest.name}')
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix('.tmp.mp3')
    checked(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-ss', str(start), '-t', str(end - start), '-ar', '24000', '-ac', '1',
             '-codec:a', 'libmp3lame', '-b:a', MP3_BITRATE, '-write_xing', '1', str(tmp)])
    checked(['ffmpeg', '-v', 'error', '-i', str(tmp), '-f', 'null', '-'])
    tmp.replace(dest)


def raw_path(job: dict) -> Path:
    return CACHE / f"{job['hash']}.{job['payload'].get('response_format', 'mp3')}"


def prune_stale(jobs: list[dict]) -> int:
    """Remove an older clip only when the current clip for the same stem is ready in the same folder."""
    current = {j['dest'] for j in jobs}
    ready_stems = {(j['dest'].parent, j['dest'].name.split('-')[0]) for j in jobs if j['dest'].exists()}
    removed = 0
    for folder in {j['dest'].parent for j in jobs}:
        for f in folder.glob('*.mp3'):
            if STALE_CLIP.match(f.name) and f not in current and (folder, f.name.split('-')[0]) in ready_stems:
                f.unlink(); removed += 1
    return removed


def manifest_row(job: dict, generated: bool) -> dict:
    dest = job['dest']
    return dict(key=job['key'], kind=job['kind'], program=job['program'], file=dest.relative_to(ROOT).as_posix(),
                sha256=hashlib.sha256(dest.read_bytes()).hexdigest(), duration=round(duration(dest), 3), bytes=dest.stat().st_size,
                text=job['payload']['input'], requestHash=job['hash'], model=MODEL, voice=VOICE, speed=SPEED, generated=generated)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--generate', action='store_true', help='call the TTS API (paid). Without it: dry run.')
    ap.add_argument('--dry-run', action='store_true', help='default; listed for clarity')
    ap.add_argument('--only', choices=['all', 'sentences', 'words'], default='all')
    ap.add_argument('--program', default='', help='comma-separated program ids, e.g. n2-01,n2-02')
    ap.add_argument('--max-new', type=int, default=50)
    ap.add_argument('--budget-usd', type=float, default=6.0)
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--env-file', default='', help='KEY=VALUE file (e.g. calendar/.env.gms.local) read at --generate time; values never printed')
    args = ap.parse_args()
    if args.generate and args.dry_run:
        raise SystemExit('Choose --generate or --dry-run, not both')
    if not 1 <= args.max_new <= 2000 or not 1 <= args.workers <= 8:
        raise SystemExit('Invalid --max-new or --workers')
    programs_filter = {p.strip() for p in args.program.split(',') if p.strip()} or None
    jobs = build_jobs(args.only, programs_filter)
    cps = chars_per_second()
    ready = [j for j in jobs if j['dest'].exists()]
    pending = [j for j in jobs if not j['dest'].exists()]
    cached = [j for j in pending if raw_path(j).exists()]
    summary = dict(mode='generate' if args.generate else 'dry-run', only=args.only, charsPerSecond=round(cps, 2),
                   all=estimate(jobs, cps), ready=len(ready), pending=estimate(pending, cps), rawCached=len(cached),
                   byKind={k: estimate([j for j in pending if j['kind'] == k], cps) for k in ('sentence', 'word', 'example')})
    nxt = pending[:args.max_new]
    summary['thisRun'] = estimate([j for j in nxt if j not in cached], cps) | {'cap': args.max_new}
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    if not args.generate:
        print('DRY RUN: nothing called, nothing written. Add --generate --max-new=N to create clips.')
        return
    for tool in ('ffmpeg', 'ffprobe'):
        if not shutil.which(tool):
            raise SystemExit(f'{tool} not found on PATH')
    env = dict(os.environ)
    if args.env_file:
        for line in open(args.env_file, encoding='utf-8'):
            m = re.match(r'^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$', line)
            if m and not line.lstrip().startswith('#'):
                env.setdefault(m.group(1), m.group(2).strip('"\''))
    # GMS (SSAFY gateway) first, then a plain OpenAI key. GMS_BASE_URL may point at any /v1/... endpoint.
    key = env.get('GMS_API_KEY') or env.get('OPENAI_API_KEY') or env.get('gpt')  # root .env names the team OpenAI key `gpt`
    if not key:
        raise SystemExit('GMS_API_KEY / OPENAI_API_KEY / gpt missing (needed only for --generate)')
    base = env.get('GMS_BASE_URL') if env.get('GMS_API_KEY') else ''
    base = (base.split('/v1')[0] + '/v1') if base and '/v1' in base else 'https://api.openai.com/v1'
    speech_url = base + '/audio/speech'
    print('TTS endpoint host:', speech_url.split('/')[2], '(key not shown)')
    CACHE.mkdir(parents=True, exist_ok=True)
    lock, spent, created, failures = threading.Lock(), [0.0], [0], []

    def run(job):
        raw = raw_path(job)
        generated = False
        if not raw.exists():
            cost = estimate([job], cps)['estimatedUSD']
            with lock:
                if spent[0] + cost > args.budget_usd:
                    raise RuntimeError('budget guard reached')
                spent[0] += cost
            body = json.dumps(job['payload'], ensure_ascii=False).encode()
            tries = int(os.environ.get('RADIO_TTS_ATTEMPTS', '3'))
            for attempt in range(tries):
                req = urllib.request.Request(speech_url, data=body,
                                             headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
                try:
                    with urllib.request.urlopen(req, timeout=float(os.environ.get('RADIO_TTS_TIMEOUT', '180'))) as response:
                        audio = response.read()
                    if len(audio) < 1000:
                        raise RuntimeError('Speech response too small')
                    raw.write_bytes(audio); generated = True; break
                except urllib.error.HTTPError as exc:
                    if exc.code not in (429, 500, 502, 503, 504) or attempt == tries - 1:
                        detail = exc.read()[:300].decode('utf-8', 'replace').replace(key, '***')
                        raise RuntimeError(f'TTS HTTP {exc.code}: {detail}; no credentials logged') from None
                    time.sleep(3 * (attempt + 1))
                except (TimeoutError, urllib.error.URLError, ConnectionError) as exc:  # gateway hang/drop: retry
                    if attempt == tries - 1:
                        raise RuntimeError(f'TTS network error after {tries} tries: {exc}') from None
                    time.sleep(2 * (attempt + 1))
        trim(raw, job['dest'], .25 if job['kind'] == 'word' else .5)
        return manifest_row(job, generated)

    rows = {}
    if MANIFEST.exists():
        rows = {r['key']: r for r in json.loads(MANIFEST.read_text(encoding='utf-8'))['clips']}
    for j in ready:  # adopt clips made earlier (or by hand) so the manifest always matches disk
        if j['key'] not in rows or rows[j['key']]['requestHash'] != j['hash']:
            rows[j['key']] = manifest_row(j, False)

    def save():
        clips = sorted(rows.values(), key=lambda r: r['key'])
        MANIFEST.write_text(json.dumps({'schema': 'routine.radio-sentence-audio.v1', 'model': MODEL, 'voice': VOICE,
                                        'count': len(clips), 'clips': clips}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8', newline='\n')
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {pool.submit(run, j): j for j in nxt}
        for done in concurrent.futures.as_completed(futures):
            job = futures[done]
            try:
                row = done.result()
            except Exception as exc:  # keep going; report at the end
                failures.append(f"{job['key']}: {exc}"); continue
            with lock:
                rows[row['key']] = row; created[0] += 1
                if created[0] % 10 == 0:
                    save()
            print(f"{created[0]}/{len(nxt)} {row['key']} {row['duration']:.1f}s", flush=True)
    save()
    print('old clips removed:', prune_stale(jobs))
    subprocess.run([sys.executable, str(ROOT / 'scripts/build-radio-sentence-audio-map.py')], check=True)
    left = len([j for j in jobs if not j['dest'].exists()])
    print(json.dumps(dict(created=created[0], failed=len(failures), estimatedSpentUSD=round(spent[0], 3), stillPending=left), indent=1))
    for f in failures:
        print('FAILED', f, file=sys.stderr)
    if failures:
        sys.exit(1)


if __name__ == '__main__':
    main()
