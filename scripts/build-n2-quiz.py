from pathlib import Path
import json,collections
ROOT=Path(__file__).resolve().parents[1]
source=ROOT/'assets/japanese-quiz/n2-source.txt'
rows=[]
for line in source.read_text(encoding='utf-8').splitlines():
    if not line or line.startswith('#'):continue
    r=line.split('|')
    if len(r)==14:r=r[:4]+r[7:]
    assert len(r)==11,(len(r),r[:2])
    if r[1]=='経験':r[1]='失敗'
    if r[1]=='要望':r[1]='要求';r[2]=r[2].replace('住民の要望','住民の要求');r[5]=r[5].replace('ようぼう','ようきゅう')
    rows.append(r)
source.write_text('# type|word|sentence|target|meaning|reading|answer|wrong1|wrong2|wrong3|explanation\n'+'\n'.join('|'.join(r) for r in rows)+'\n',encoding='utf-8')
notes=json.loads((ROOT/'assets/decks/n2-vocabulary.json').read_text(encoding='utf-8'))['notes']
by_word={n['Word']:n for n in notes}
questions=[]
for i,r in enumerate(rows):
    kind,word,sentence,target,meaning,reading,answer,*rest=r
    wrong=rest[:3];note=rest[3]
    assert word in by_word,word
    choices=[answer,*wrong];shift=i%4;choices=choices[shift:]+choices[:shift]
    assert len(set(choices))==4 and choices.count(answer)==1
    assert (kind=='meaning' and sentence.count(target)==1) or (kind=='blank' and sentence.count('（　　）')==1 and target==answer)
    questions.append(dict(id=f'n2-q-{i+1:03}',type=kind,level='N2',wordId=by_word[word]['ID'],word=word,sentence=sentence,target=target,meaning=meaning,reading=reading,choices=choices,answer=answer,note=note))
assert len(questions)==100 and collections.Counter(q['type'] for q in questions)=={'meaning':50,'blank':50}
(ROOT/'assets/japanese-quiz/n2-100.json').write_text(json.dumps(dict(version=1,createdAt='2026-11-10',level='N2',source='Original learning questions; not official JLPT questions or copied textbook sentences.',questions=questions),ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('100 original N2 questions; 50 meaning / 50 blank; all link to existing N2 notes')
