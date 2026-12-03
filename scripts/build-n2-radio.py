"""Build only the original N2 radio pack; never reads or replaces deck audio."""
from pathlib import Path
import json

ROOT=Path(__file__).resolve().parents[1]
programs=[]
for block in (ROOT/'assets/radio/n2-source.txt').read_text(encoding='utf-8').split('@@ ')[1:]:
    header,*lines=block.strip().splitlines()
    pid,title,subtitle,terms=header.split('|')
    sentences=[{'id':i,'ja':line.split('|')[0],'ko':line.split('|')[1],'audio':f'{pid}/{i:03}'} for i,line in enumerate(lines,1)]
    words=[]
    for term in terms.split(';'):
        word,reading,meaning=term.split(',')
        first=next((s['id'] for s in sentences if word in s['ja']),None)
        if first is not None:words.append(dict(word=word,reading=reading,meaning=meaning,firstSentence=first))
    programs.append(dict(id=pid,title=title,subtitle=f'{subtitle} · N2 목표 · AI 음성',level='N2',words=words,sentences=sentences))
assert len(programs)==10 and len({p['id'] for p in programs})==10
manifest=ROOT.parent/'rey-out/n2-production/audio-manifest.json'
if manifest.exists():
    audio=json.loads(manifest.read_text(encoding='utf-8'))
    for p in programs:p['durationSeconds']=round(sum(r['duration'] for r in audio if r['key'].startswith(p['id']+'/'))+.3*(len(p['sentences'])-1))
(ROOT/'assets/radio/n2-programs.json').write_text(json.dumps({'version':1,'source':'Original fictional learning essays, 2026-11-10; not official JLPT items.','programs':programs},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps([{'id':p['id'],'segments':len(p['sentences']),'characters':sum(len(s['ja']) for s in p['sentences'])} for p in programs]))
