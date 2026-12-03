"""Approved R3 arm silhouette, rigid shoulder pivot; no R1 morph generator."""
from pathlib import Path
import json,copy,hashlib,re,xml.etree.ElementTree as E
OUT=Path(__file__).resolve().parents[1]
BASE=next(p for p in OUT.parents if p.name in ('alpaca','koala'))
A=BASE.name;STATIC=BASE/'pilots/ceo-3-actions/revisions/r3-static-fixes/static-keyposes'
DECISION=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/design/animals-11-20261111/diana/R3-STATIC-VERDICTS.json')
p=lambda v:{'a':0,'k':v}
def keys(values):
 rows=[]
 for i,(t,v) in enumerate(values):
  row={'t':t,'s':v if isinstance(v,list) else [v]}
  if i<len(values)-1:
   nxt=values[i+1][1];row.update(e=nxt if isinstance(nxt,list) else [nxt],o={'x':[.33],'y':[0]},i={'x':[.67],'y':[1]})
  rows.append(row)
 return {'a':1,'k':rows}

def svg_path(d):
 # R3 arm consists only of explicit M/L/C/Z. Keep authored vertices and handles.
 tokens=re.findall(r'[MLCZ]|[-+]?(?:\d*\.\d+|\d+)',d);i=0;v=[];ins=[];outs=[];closed=False
 while i<len(tokens):
  cmd=tokens[i];i+=1
  if cmd=='Z':closed=True;continue
  n=6 if cmd=='C' else 2;q=list(map(float,tokens[i:i+n]));i+=n
  if cmd in ('M','L'):
   v.append(q);ins.append([0,0]);outs.append([0,0])
  else:
   outs[-1]=[q[j]-v[-1][j] for j in (0,1)]
   if q[4:]==v[0] and i<len(tokens) and tokens[i]=='Z':ins[0]=[q[j+2]-v[0][j] for j in (0,1)]
   else:v.append(q[4:]);ins.append([q[j+2]-q[j+4] for j in (0,1)]);outs.append([0,0])
 return {'v':v,'i':ins,'o':outs,'c':closed}

approval=json.loads(DECISION.read_text(encoding='utf-8'))
for row in approval['rows']:
 if row['animal']==A:
  f=STATIC/'svg'/f'{A}_{row["pose"]}.svg'
  assert hashlib.sha256(f.read_bytes()).hexdigest()==row['sha256'] and row['diana']=='PASS_STATIC'
data=json.loads((BASE/'base'/f'{A}_idle.json').read_text(encoding='utf-8'))
for layer in data['layers']:
 if layer['nm']=='source ground contact shadow':layer['ln']='source-ground'
 if layer['ty']==3:
  for name in ('p','s','r'):
   prop=layer['ks'][name]
   if prop.get('a'):layer['ks'][name]=p(prop['k'][0]['s'])
 if layer['nm']=='left tucked forearm':layer['ks']['o']=keys([(0,100),(5,100),(10,0),(48,0),(54,100),(59,100)])
 if layer['nm'] in ('dark pupil','amber iris'):
  layer['ks']['p']=keys([(0,[0,0,0]),(8,[0,0,0]),(18,[-3,-2,0]),(36,[-3,-2,0]),(50,[0,0,0]),(59,[0,0,0])])
tree=E.fromstring((STATIC/'svg'/f'{A}_raised_arm.svg').read_text(encoding='utf-8'))
arm=next(x for x in tree.iter() if x.get('data-part')=='near raised closed rounded arm')
crease=next(x for x in tree.iter() if x.get('data-part')=='paw back crease')
def rgb(h):return [int(h[i:i+2],16)/255 for i in (1,3,5)]
shapes=[{'ty':'sh','ks':p(svg_path(arm.attrib['d']))},{'ty':'fl','c':p(rgb(arm.attrib['fill'])),'o':p(100),'r':1},
 {'ty':'gr','it':[{'ty':'sh','ks':p(svg_path(crease.attrib['d']))},{'ty':'st','c':p(rgb(crease.attrib['stroke'])),'o':p(100),'w':p(1.8),'lc':2,'lj':2},{'ty':'tr','p':p([0,0]),'a':p([0,0]),'s':p([100,100]),'r':p(0),'o':p(100)}]}]
shapes=[shapes[2],{'ty':'gr','it':[shapes[0],shapes[1],{'ty':'tr','p':p([0,0]),'a':p([0,0]),'s':p([100,100]),'r':p(0),'o':p(100)}]}]
arm_layer={'ddd':0,'ind':2001,'ty':4,'nm':'R3 rounded arm; fixed shoulder pivot 180,295','sr':1,'parent':1000,
 'ks':{'o':keys([(0,0),(5,0),(10,100),(48,100),(54,0),(59,0)]),'r':keys([(0,-138.608),(6,-138.608),(18,0),(23,-9),(29,9),(35,-9),(40,0),(53,-138.608),(59,-138.608)]),'p':p([180,295,0]),'a':p([180,295,0]),'s':p([100,100,100])},'ao':0,'shapes':shapes,'ip':0,'op':60,'st':0,'bm':0}
data['layers'].insert(0,arm_layer);data['nm']=f'{A} R4 wave from approved R3';data['assets']=[]
OUT.mkdir(parents=True,exist_ok=True)
raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode();(OUT/f'{A}_wave.json').write_bytes(raw)
manifest={'revision':'R4_PILOT_TRANSITIONS','animal':A,'static_approval_file':str(DECISION),'static_approval_sha256':hashlib.sha256(DECISION.read_bytes()).hexdigest(),'static_sources':[row for row in approval['rows'] if row['animal']==A],'outputs':[{'action':'wave','file':f'{A}_wave.json','bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()}],'production_30_authorized':False,'visual_status':'TRANSITION_REVIEW_PENDING','native_iphone_verified':False,'rig':'Closed approved arm path rigidly rotates around shoulder shared with body parent1000. No contour resampling. Eye highlights stay nested in pupil for gaze and blink.'}
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
old=(BASE/'pilots/ceo-3-actions/preview.html').read_text(encoding='utf-8');player=old.split('<script>',1)[1].split('</script>',1)[0]
page='<!doctype html><meta charset="utf-8"><title>'+A+' R4 wave review</title><style>body{margin:0;background:#f5f1e8;font:16px sans-serif}header{height:80px;padding:8px;box-sizing:border-box}#stage{width:512px;height:512px}button{padding:8px}</style><header>'+A+' R4 wave / review pending / 2s <button onclick="anim.isPaused?anim.play():anim.pause()">Play / Pause</button></header><div id="stage"></div><script>'+player+'</script><script>const DATA='+json.dumps({'wave':data},ensure_ascii=False,separators=(',',':'))+';window.errors=[];window.addEventListener("error",e=>errors.push(e.message));window.anim=null;window.ready=false;window.loadAction=action=>{window.ready=false;if(anim)anim.destroy();anim=lottie.loadAnimation({container:document.querySelector("#stage"),renderer:"svg",loop:true,autoplay:false,animationData:JSON.parse(JSON.stringify(DATA[action]))});anim.addEventListener("DOMLoaded",()=>{window.ready=true;anim.goToAndStop(0,true)});anim.addEventListener("data_failed",()=>errors.push("data_failed"))};window.seek=f=>anim.goToAndStop(f,true);loadAction("wave");</script>'
(OUT/'preview.html').write_text(page,encoding='utf-8');print(A,'wave',len(raw),hashlib.sha256(raw).hexdigest())
