"""Read-only source and deliverable audit. Does not open backups or app data."""
from pathlib import Path
import json, hashlib, math, re
ROOT=Path(__file__).resolve().parent
INBOX=Path('C:/Users/SSAFY/orca/projects/routine/team-reports/assets/rey-inbox/dog-lottie')
out=ROOT/'evidence'
out.mkdir(exist_ok=True)
rey=json.loads((INBOX/'validation-all.json').read_text(encoding='utf-8-sig'))
def walk(x):
    yield x
    if isinstance(x,dict):
        for v in x.values(): yield from walk(v)
    elif isinstance(x,list):
        for v in x: yield from walk(v)
report={'native_iphone_verified':False,'dog':[],'contrast':[],'html':[]}
for name in ['dog_wave.json','dog_cheer.json','dog_read_book.json']:
    raw=(INBOX/name).read_bytes();d=json.loads(raw);nodes=list(walk(d))
    ids={l['ind'] for l in d['layers']}; sha=hashlib.sha256(raw).hexdigest()
    src=next(r for r in rey['reports'] if r['file']==name)
    checks={'canvas':d['w']==d['h']==512,'fps':d['fr']==30,'duration':(d['op']-d['ip'])/d['fr']==2,'size':len(raw)<=60000,'assets':not d.get('assets'),'forbidden':not any(isinstance(v,dict) and (v.get('ty')==2 or v.get('masksProperties') or v.get('tt') or v.get('ef') or isinstance(v.get('x'),str)) for v in nodes),'parent_refs':all(l.get('parent') is None or l['parent'] in ids for l in d['layers']),'finite':all(not isinstance(v,float) or math.isfinite(v) for v in nodes),'matches_rey_validation':sha==src['sha256']}
    report['dog'].append({'file':name,'bytes':len(raw),'sha256':sha,'checks':checks,'pass':all(checks.values()),'prior_render_evidence':'Rey validation-all.json (hash-matched), not newly rendered in this task'})
def rgb(h):return [int(h[i:i+2],16)/255 for i in [1,3,5]]
def lum(c):
    a=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c]
    return sum(x*y for x,y in zip(a,[.2126,.7152,.0722]))
def ratio(a,b):
    aa,bb=sorted([lum(rgb(a)),lum(rgb(b))]);return (bb+.05)/(aa+.05)
for theme,fg,bg,muted,glass,a in [('light','#3E6A2A','#E9F0D9','#555246','#FFFDF9',.82),('dark','#C4EA89','#27331A','#C0C0B9','#161616',.90),('night','#A8C47A','#252B1A','#C5B9A4','#1A1611',.94)]:
    # Worst endpoint backdrops: black and white. Blur/saturation are not native measurements.
    inactive=[]
    for under in [0,1]:
        channels=[a*c+(1-a)*under for c in rgb(glass)]
        hi,lo=sorted([lum(rgb(muted)),lum(channels)],reverse=True)
        inactive.append((hi+.05)/(lo+.05))
    r=ratio(fg,bg);report['contrast'].append({'theme':theme,'selected':round(r,2),'inactive_worst_black_white':round(min(inactive),2),'pass':min([r]+inactive)>=4.5,'scope':'CSS compositing arithmetic only; native glass contrast unverified'})
for f in ROOT.glob('*.html'):
    text=f.read_text(encoding='utf-8');checks={'lang':'lang="ko"' in text,'no_remote_asset':not re.search(r'(?:src|href)=["\']https?://',text),'korean':bool(re.search('[가-힣]',text))}
    report['html'].append({'file':f.name,'checks':checks,'pass':all(checks.values())})
report['all_passed']=all(r['pass'] for k in ['dog','contrast','html'] for r in report[k])
(out/'source-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False,indent=2))
raise SystemExit(0 if report['all_passed'] else 1)
