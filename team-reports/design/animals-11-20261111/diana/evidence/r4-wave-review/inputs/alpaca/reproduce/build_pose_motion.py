"""Named anatomical contour correspondence, exact cubic subdivision of approved R3 SVGs."""
from pathlib import Path
import json,math,re,copy,hashlib,xml.etree.ElementTree as E,sys
OUT=Path(__file__).resolve().parents[1];BASE=next(p for p in OUT.parents if p.name in ('alpaca','koala'));A=BASE.name
STATIC=BASE/'pilots/ceo-3-actions/revisions/r3-static-fixes/static-keyposes'
ACTION=sys.argv[1] if len(sys.argv)>1 else 'lie_down'
TARGET=OUT/ACTION;TARGET.mkdir(exist_ok=True)
p=lambda v:{'a':0,'k':v}
IDENT=[1,0,0,1,0,0]
def mul(x,y):
 a,b,c,d,e,f=x;g,h,i,j,k,l=y
 return [a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f]
def matrix(text):
 m=IDENT[:]
 for name,args in re.findall(r'(translate|rotate|scale)\(([^)]*)\)',text):
  v=list(map(float,re.findall(r'[-+]?(?:\d*\.\d+|\d+)',args)))
  if name=='translate':n=[1,0,0,1,v[0],v[1] if len(v)>1 else 0]
  elif name=='scale':n=[v[0],0,0,v[1] if len(v)>1 else v[0],0,0]
  else:
   t=math.radians(v[0]);n=[math.cos(t),math.sin(t),-math.sin(t),math.cos(t),0,0]
  m=mul(m,n)
 return m
def point(q,m,offset=True):
 a,b,c,d,e,f=m;return [a*q[0]+c*q[1]+(e if offset else 0),b*q[0]+d*q[1]+(f if offset else 0)]
def path(d):
 tokens=re.findall(r'[MLCZ]|[-+]?(?:\d*\.\d+|\d+)',d);i=0;v=[];ins=[];outs=[];closed=False
 while i<len(tokens):
  cmd=tokens[i];i+=1
  if cmd=='Z':closed=True;continue
  n=6 if cmd=='C' else 2;q=list(map(float,tokens[i:i+n]));i+=n
  if cmd in ('M','L'):v.append(q);ins.append([0,0]);outs.append([0,0])
  else:
   outs[-1]=[q[j]-v[-1][j] for j in (0,1)]
   if q[4:]==v[0] and i<len(tokens) and tokens[i]=='Z':ins[0]=[q[j+2]-v[0][j] for j in (0,1)]
   else:v.append(q[4:]);ins.append([q[j+2]-q[j+4] for j in (0,1)]);outs.append([0,0])
 return {'v':v,'i':ins,'o':outs,'c':closed}
def ellipse(e):
 x=float(e.get('cx'));y=float(e.get('cy'));rx=float(e.get('rx'));ry=float(e.get('ry'));k=.55228475
 return {'v':[[x+rx,y],[x,y+ry],[x-rx,y],[x,y-ry]],'i':[[0,-ry*k],[rx*k,0],[0,ry*k],[-rx*k,0]],'o':[[0,ry*k],[-rx*k,0],[0,-ry*k],[rx*k,0]],'c':True}
def reverse(s):
 order=[0]+list(range(len(s['v'])-1,0,-1));return {'v':[s['v'][i] for i in order],'i':[s['o'][i] for i in order],'o':[s['i'][i] for i in order],'c':s['c']}
def area(s):
 v=s['v'];return sum(v[i][0]*v[(i+1)%len(v)][1]-v[(i+1)%len(v)][0]*v[i][1] for i in range(len(v)))
ALIASES={'cream pear shaped body':'torso','koala soft face belly':'torso','continuous neck chest torso core':'torso','warm body edge':'torso_shadow','koala pear silhouette edge':'torso_shadow','torso core shadow':'torso_shadow','alpaca scalloped face and wool crown':'head','head face occlusion silhouette':'head','stationary left foot':'far hind foot','stationary right foot':'near hind foot','right tucked forearm':'far tucked forearm'}
def scene(pose):
 result={};tree=E.parse(STATIC/'svg'/f'{A}_{pose}.svg')
 def walk(e,m,name='',sub=''):
  m=mul(m,matrix(e.get('transform','')));name=e.get('data-part',name);tag=e.tag.split('}')[-1]
  if e.get('id')=='ground':return
  if tag in ('path','ellipse'):
   raw=path(e.get('d')) if tag=='path' else ellipse(e)
   center=sum(q[0] for q in raw['v'])/len(raw['v'])
   nm=ALIASES.get(name,name)
   if name in ('white sclera','amber iris','dark pupil','soft eyebrow','koala cheek fur'):nm+=':far' if center<260 else ':near'
   if name in ('round cream wool curl','wool curl soft lower edge'):nm+=':'+str(round(center))
   # Side near ear has its own front draw slot; do not teleport behind crown.
   if A=='alpaca' and pose=='side' and name in ('right tall alpaca ear','right peach inner ear'):nm+=':profile-front-slot'
   key=nm+'/'+sub
   # Nested glints inherit the pupil's semantic ID; sub is stable within that group.
   shape={k:[point(q,m,k=='v') for q in raw[k]] for k in ('v','i','o')};shape['c']=raw['c']
   result[key]={'shape':shape,'fill':e.get('fill','none'),'stroke':e.get('stroke'),'width':float(e.get('stroke-width','1.8')),'name':nm,'raw_count':len(raw['v'])}
  else:
   for i,child in enumerate(e):walk(child,m,name,sub+'.'+str(i) if not child.get('data-part') else '')
 for child in tree.getroot():walk(child,IDENT)
 # Raw paths inside named groups use child positions; normalize the single-path name aliases.
 normalized={}
 for key,record in result.items():
  nm=record['name']
  if nm in ('torso','torso_shadow','head','near hind foot','far hind foot') or 'tail' in nm:key=nm
  normalized[key]=record
 return normalized

def mix(a,b,t):return [a[i]*(1-t)+b[i]*t for i in (0,1)]
def split(c,t):
 a,b,c1,d=c;ab=mix(a,b,t);bc=mix(b,c1,t);cd=mix(c1,d,t);abc=mix(ab,bc,t);bcd=mix(bc,cd,t);mid=mix(abc,bcd,t)
 return [a,ab,abc,mid],[mid,bcd,cd,d]
def segments(s):
 n=len(s['v']);out=[]
 for i in range(n if s['c'] else n-1):
  j=(i+1)%n;out.append([s['v'][i],[s['v'][i][k]+s['o'][i][k] for k in (0,1)],[s['v'][j][k]+s['i'][j][k] for k in (0,1)],s['v'][j]])
 return out
def from_segments(curves,closed):
 v=[c[0] for c in curves];ins=[[0,0] for _ in v];outs=[[c[1][j]-c[0][j] for j in (0,1)] for c in curves]
 for i,c in enumerate(curves):
  if i+1<len(curves):ins[i+1]=[c[2][j]-c[3][j] for j in (0,1)]
  elif closed:ins[0]=[c[2][j]-c[3][j] for j in (0,1)]
 if not closed:v.append(curves[-1][3]);ins.append([curves[-1][2][j]-curves[-1][3][j] for j in (0,1)]);outs.append([0,0])
 return {'v':v,'i':ins,'o':outs,'c':closed}
def subdivide(curves,count):
 # Exact de Casteljau subdivisions within a named anatomical band, never arc-length resampling.
 out=[];n=len(curves)
 for index,c in enumerate(curves):
  pieces=count//n+(index<count%n);rest=c
  for k in range(pieces-1):left,rest=split(rest,1/(pieces-k));out.append(left)
  out.append(rest)
 return out

def anchors(part,pose,s):
 if part in ('torso','torso_shadow'):
  if A=='alpaca':
   if pose=='front':return [0,4,7,10,13,16] if part=='torso' else [0,4,7,9,12,14]
   return [0,2,3,4,5,7] if pose in ('support','prone') else [0,2,3,4,5,6]
  if pose=='front':return [0,4,8,11,15,19,23]
  return {'support':[0,1,3,4,6,7,8],'prone':[0,1,3,4,7,8,9],'quarter':[0,1,4,5,6,7,9],'side':[0,1,5,6,7,8,10]}[pose]
 if part=='head':return [0,6,14,22,27,32] if pose in ('front','support','prone') else [0,2,5,7,9,10] if pose=='quarter' else [0,1,3,5,7,8]
 return [0]

POSES=['front','support','prone'] if ACTION=='lie_down' else ['front','quarter','side']
scenes={pose:scene(pose) for pose in POSES}
approval=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/design/animals-11-20261111/diana/R3-STATIC-VERDICTS.json')
decision=json.loads(approval.read_text(encoding='utf-8'))
for row in decision['rows']:
 if row['animal']==A and row['pose'] in POSES:assert hashlib.sha256((STATIC/'svg'/f'{A}_{row["pose"]}.svg').read_bytes()).hexdigest()==row['sha256'] and row['diana']=='PASS_STATIC'

def drawslot(name):
 if 'tail' in name:return 0
 if 'hind foot' in name:return 10
 if 'profile-front-slot' in name or 'basal wool' in name:return 76
 if 'ear' in name:return 20
 if 'fully occluded' in name:return 25
 if name=='torso_shadow':return 30
 if name=='torso':return 31
 if 'folded' in name:return 40
 if 'support arm' in name:return 45
 if 'boundary' in name or 'grounded paw' in name:return 50
 if name=='head' or 'cheek fur' in name:return 60
 if 'wool' in name:return 70
 if 'sclera' in name:return 80
 if 'iris' in name:return 81
 if 'pupil' in name:return 82
 if 'eyebrow' in name:return 83
 if 'nose' in name or 'mouth' in name:return 90
 return 95
def rgb(h):return [int(h[i:i+2],16)/255 for i in (1,3,5)]
def prop(vals,shape=False,hold=False):
 out=[]
 for i,(t,val) in enumerate(vals):
  row={'t':t,'s':[val] if shape or not isinstance(val,list) else val}
  if hold:row['h']=1
  elif i<len(vals)-1:row.update(o={'x':[.33],'y':[0]},i={'x':[.67],'y':[1]})
  out.append(row)
 return {'a':1,'k':out}
timeline=[(0,'front'),(5,'front'),(17,POSES[1]),(30,POSES[2]),(36,POSES[2]),(47,POSES[1]),(56,'front'),(59,'front')]
allkeys=set().union(*(set(x) for x in scenes.values()));layers=[];mapping=[]
for key in sorted(allkeys):
 available={pose:scenes[pose][key] for pose in POSES if key in scenes[pose]};first=next(iter(available.values()));name=first['name'];shapes={pose:copy.deepcopy(rec['shape']) for pose,rec in available.items()}
 # Normalize only named compatible contours; absent parts retain identity and use view visibility.
 for pose,s in shapes.items():
  if s['c'] and name in ('torso','torso_shadow') and A=='alpaca' and pose!='front':shapes[pose]=reverse(s)
 direction=next(iter(shapes.values()))
 for pose,s in shapes.items():
  if s['c'] and area(s)*area(direction)<0:shapes[pose]=reverse(s)
 bands={}
 for pose,s in shapes.items():
  cs=segments(s);ix=anchors(name,pose,s)
  bands[pose]=[cs[ix[i]:ix[i+1]] if i+1<len(ix) else cs[ix[i]:] for i in range(len(ix))]
 bandcount=len(next(iter(bands.values())));assert all(len(v)==bandcount for v in bands.values()),key
 counts=[max(len(v[i]) for v in bands.values()) for i in range(bandcount)]
 for pose,s in shapes.items():shapes[pose]=from_segments([c for i,b in enumerate(bands[pose]) for c in subdivide(b,counts[i])],s['c'])
 # For hidden view branches, borrow the nearest anatomical pose, not another part's path index.
 for pose in POSES:
  if pose not in shapes:
   neighbor=min(shapes,key=lambda q:abs(POSES.index(q)-POSES.index(pose)));shapes[pose]=copy.deepcopy(shapes[neighbor])
 shapeprop=prop([(t,shapes[pose]) for t,pose in timeline],True)
 visibility=[]
 for t,pose in timeline:
  opacity=100 if pose in available else 0
  # Far features are behind the turning face; discrete switch on the quarter/side branch.
  visibility.append((t,opacity))
 styles=[]
 if first['fill']!='none':styles.append({'ty':'fl','c':p(rgb(first['fill'])),'o':p(100),'r':1})
 if first['stroke']:styles.append({'ty':'st','c':p(rgb(first['stroke'])),'o':p(100),'w':p(first['width']),'lc':2,'lj':2})
 layer={'ddd':0,'ind':len(layers)+1,'ty':4,'nm':key,'ln':'part-'+str(len(layers)+1),'sr':1,'ks':{'o':prop(visibility,hold=ACTION=='look_back' and (':far' in name or 'left ' in name or 'profile-front-slot' in name)),'r':p(0),'p':p([0,0,0]),'a':p([0,0,0]),'s':p([100,100,100])},'ao':0,'shapes':[{'ty':'sh','ks':shapeprop}]+styles,'ip':0,'op':60,'st':0,'bm':0,'_slot':drawslot(name)}
 layers.append(layer);mapping.append({'part_id':key,'present_in':list(available),'draw_slot':layer['_slot'],'anatomical_band_segment_counts':counts,'source_vertices':{pose:rec['raw_count'] for pose,rec in available.items()},'mapped_vertices':len(next(iter(shapes.values()))['v']),'closed':direction['c'],'direction_consistent':all(not s['c'] or area(s)*area(direction)>0 for s in shapes.values())})
layers.sort(key=lambda l:(-l['_slot'],-l['ind']))
for l in layers:l.pop('_slot')
ground={'ddd':0,'ind':9000,'ty':4,'nm':'source ground contact shadow','ln':'source-ground','sr':1,'ks':{'o':p(100),'r':p(0),'p':p([0,0,0]),'a':p([0,0,0]),'s':p([100,100,100])},'ao':0,'shapes':[{'ty':'el','p':p([265,453]),'s':p([340,18])},{'ty':'fl','c':p(rgb('#cd906a')),'o':p(100),'r':1}],'ip':0,'op':60,'st':0,'bm':0}
layers.append(ground)
data={'v':'5.12.2','fr':30,'ip':0,'op':60,'w':512,'h':512,'nm':A+' R4 '+ACTION+' semantic R3 pose rig','ddd':0,'assets':[],'layers':layers}
raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode();(TARGET/f'{A}_{ACTION}.json').write_bytes(raw)
manifest={'animal':A,'action':ACTION,'revision':'R4','static_approval_sha256':hashlib.sha256(approval.read_bytes()).hexdigest(),'outputs':[{'action':ACTION,'file':f'{A}_{ACTION}.json','bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()}],'anatomical_mapping':mapping,'timeline':timeline,'native_iphone_verified':False,'visual_status':'TRANSITION_REVIEW_PENDING','method':'Stable semantic part IDs, explicit anatomical contour bands, exact de Casteljau subdivision, common world-coordinate pose phase; no scene path-index or arc-length matching.'}
(TARGET/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
old=(OUT/'preview.html').read_text(encoding='utf-8');player=old.split('<script>',1)[1].split('</script>',1)[0]
page='<!doctype html><meta charset="utf-8"><title>'+A+' '+ACTION+' R4</title><style>body{margin:0;background:#f5f1e8;font:16px sans-serif}header{height:80px;padding:8px;box-sizing:border-box}#stage{width:512px;height:512px}button{padding:8px}</style><header>'+A+' '+ACTION+' R4 / pending visual review <button onclick="anim.isPaused?anim.play():anim.pause()">Play/Pause</button></header><div id="stage"></div><script>'+player+'</script><script>const DATA='+json.dumps({ACTION:data},separators=(',',':'))+';window.errors=[];window.ready=false;window.anim=null;window.addEventListener("error",e=>errors.push(e.message));window.loadAction=action=>{window.ready=false;if(anim)anim.destroy();anim=lottie.loadAnimation({container:document.querySelector("#stage"),renderer:"svg",loop:true,autoplay:false,animationData:JSON.parse(JSON.stringify(DATA[action]))});anim.addEventListener("DOMLoaded",()=>{window.ready=true;anim.goToAndStop(0,true)})};window.seek=f=>anim.goToAndStop(f,true);loadAction("'+ACTION+'");</script>'
(TARGET/'preview.html').write_text(page,encoding='utf-8');print(A,ACTION,len(raw),hashlib.sha256(raw).hexdigest(),'parts',len(mapping))
