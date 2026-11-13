"""Build assets/radio/n2-sentences.json: one playable unit per reviewed sentence.

Source of truth: assets/radio/n2-programs.json (paragraph text, grouped clips) and
assets/radio/translations/n2-jp-ko-reviewed-20261112.json (375 reviewed sentences with stable IDs).
Every sentence span is checked against its paragraph text, so the sentence list can never drift
from the grouped clip it falls back to. No network, no credentials.

Usage: python scripts/build-n2-radio-sentences.py [--check]
  --check  only verify that the committed file is up to date (exit 1 if not)
"""
from pathlib import Path
import hashlib, json, sys

ROOT = Path(__file__).resolve().parents[1]
PROGRAMS = ROOT / 'assets/radio/n2-programs.json'
REVIEWED = ROOT / 'assets/radio/translations/n2-jp-ko-reviewed-20261112.json'
OUT = ROOT / 'assets/radio/n2-sentences.json'


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build() -> dict:
    programs = json.loads(PROGRAMS.read_text(encoding='utf-8'))['programs']
    entries = json.loads(REVIEWED.read_text(encoding='utf-8'))['entries']
    out = []
    for program in programs:
        paragraphs = {p['id']: p for p in program['sentences']}
        mine = sorted((e for e in entries if e['programId'] == program['id']), key=lambda e: e['ordinalInProgram'])
        if not mine:
            raise SystemExit(f"{program['id']}: no reviewed sentences")
        sentences = []
        for n, e in enumerate(mine, 1):
            if e['ordinalInProgram'] != n or not e.get('reviewed'):
                raise SystemExit(f"{e['sentenceId']}: ordinal gap or not reviewed")
            parent = paragraphs.get(e['legacyParagraphId'])
            if not parent or parent['audio'] != e['legacyAudioKey']:
                raise SystemExit(f"{e['sentenceId']}: paragraph/audio mismatch")
            span = e['sourceSpan']
            if span['unit'] != 'unicode-code-point' or parent['ja'][span['start']:span['end']] != e['ja']:
                raise SystemExit(f"{e['sentenceId']}: span does not match paragraph text")
            if not e['ja'].strip() or not e['ko'].strip():
                raise SystemExit(f"{e['sentenceId']}: empty text")
            sentences.append({'id': e['sentenceId'], 'n': n, 'paragraph': e['legacyParagraphId'],
                              'ja': e['ja'], 'ko': e['ko'], 'audio': f"{program['id']}/s{n:03}"})
        # Every paragraph must be fully covered (concatenated sentences == paragraph text).
        for pid, parent in paragraphs.items():
            joined = ''.join(s['ja'] for s in sentences if s['paragraph'] == pid)
            if joined != parent['ja']:
                raise SystemExit(f"{program['id']}/{pid}: sentences do not cover the paragraph")
        out.append({'id': program['id'], 'sentences': sentences})
    return {
        'schema': 'routine.radio-sentences.v2',
        'note': 'One playable unit per sentence. audio = key in assets/radio/n2SentenceAudio.ts; when a key is missing the app plays the grouped paragraph clip instead.',
        'source': {'programsSha256': sha(PROGRAMS), 'reviewedSha256': sha(REVIEWED)},
        'count': sum(len(p['sentences']) for p in out),
        'programs': out,
    }


def dump(data: dict) -> str:
    """One sentence per line: small file, readable diffs."""
    head = {k: v for k, v in data.items() if k != 'programs'}
    lines = ['{'] + [f' {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)},' for k, v in head.items()] + [' "programs": [']
    for i, program in enumerate(data['programs']):
        rows = [json.dumps(s, ensure_ascii=False, separators=(',', ':')) for s in program['sentences']]
        lines.append(f'  {{"id": {json.dumps(program["id"])}, "sentences": [')
        lines += ['   ' + r + (',' if j < len(rows) - 1 else '') for j, r in enumerate(rows)]
        lines.append('  ]}' + (',' if i < len(data['programs']) - 1 else ''))
    lines += [' ]', '}']
    return '\n'.join(lines) + '\n'


if __name__ == '__main__':
    data = build()
    text = dump(data)
    if '--check' in sys.argv:
        current = OUT.read_text(encoding='utf-8') if OUT.exists() else ''
        if current != text:
            raise SystemExit('n2-sentences.json is out of date: run python scripts/build-n2-radio-sentences.py')
        print('OK', data['count'], 'sentences')
    else:
        OUT.write_text(text, encoding='utf-8', newline='\n')
        print('WROTE', OUT.relative_to(ROOT).as_posix(), data['count'], 'sentences')
