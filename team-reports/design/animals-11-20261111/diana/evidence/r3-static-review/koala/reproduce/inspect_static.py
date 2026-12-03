from pathlib import Path
from PIL import Image,ImageDraw,ImageChops
from collections import deque
import json,hashlib,ast
OUT=Path(__file__).resolve().parents[1];BASE=next(p for p in OUT.parents if p.name in ('alpaca','koala'));ANIMAL=BASE.name
POSES=['front','raised_arm','support','prone','quarter','side']
def components(image):
 alpha=image.getchannel('A');data=bytearray(1 if p>16 else 0 for p in alpha.tobytes());width,height=image.size;groups=[]
 for start in range(len(data)):
  if not data[start]:continue
  data[start]=0;q=deque([start]);count=0;xs=[];ys=[]
  while q:
   index=q.popleft();count+=1;x=index%width;y=index//width;xs.append(x);ys.append(y)
   for dy in (-1,0,1):
    for dx in (-1,0,1):
     nx=x+dx;ny=y+dy
     if 0<=nx<width and 0<=ny<height:
      ni=ny*width+nx
      if data[ni]:data[ni]=0;q.append(ni)
  if count>=4:groups.append({'pixels':count,'bbox':[min(xs),min(ys),max(xs)+1,max(ys)+1]})
 return sorted(groups,key=lambda g:-g['pixels'])
rows=[]
for pose in POSES:
 file=OUT/'png'/f'{ANIMAL}_{pose}-character.png';im=Image.open(file).convert('RGBA');groups=components(im)
 head=Image.open(OUT/'png'/f'{ANIMAL}_{pose}-head.png').convert('RGBA').getchannel('A');torso=Image.open(OUT/'png'/f'{ANIMAL}_{pose}-torso.png').convert('RGBA').getchannel('A')
 overlap=sum(1 for a,b in zip(head.tobytes(),torso.tobytes()) if a>127 and b>127)
 checks={'one_connected_character_without_ground':len(groups)==1,'canvas_corner_transparent':im.getpixel((0,0))[3]==0,'width_height':im.size==(512,512)}
 if ANIMAL=='alpaca' and pose in ('support','prone','quarter','side'):checks['broad_head_torso_overlap_not_a_thread']=overlap>=500
 rows.append({'pose':pose,'checks':checks,'alpha_components_over3pixels':groups,'head_torso_overlap_pixels':overlap,'passed':all(checks.values()),'png_sha256':hashlib.sha256(file.read_bytes()).hexdigest()})
report={'animal':ANIMAL,'static_only':True,'animation_files_created':0,'all_static_connection_checks_passed':all(r['passed'] for r in rows),'rows':rows,'limitations':'Alpha connectivity and overlap checks do not establish visual quality, anatomical correctness, transition safety or native playback.','native_iphone_verified':False}
(OUT/'static-connectivity.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
for bg in ('light','dark'):
 sheet=Image.new('RGB',(1024,720),'#f5f1e8' if bg=='light' else '#17202b');draw=ImageDraw.Draw(sheet);ink='#292929' if bg=='light' else 'white'
 for i,pose in enumerate(POSES):
  x=(i%3)*341;y=(i//3)*360;draw.text((x+12,y+8),f'{ANIMAL} / {pose} / STATIC REVIEW PENDING',fill=ink)
  im=Image.open(OUT/'png'/f'{ANIMAL}_{pose}-{bg}.png').convert('RGB').resize((336,336),Image.Resampling.LANCZOS);sheet.paste(im,(x,y+24))
 sheet.save(OUT/f'keyposes-{bg}.png')
front=Image.open(OUT/'png'/f'{ANIMAL}_front-character.png').convert('RGBA');raised=Image.open(OUT/'png'/f'{ANIMAL}_raised_arm-character.png').convert('RGBA');overlay=Image.blend(front,raised,.5)
paper=Image.new('RGBA',(512,512),'#f5f1e8');paper.alpha_composite(overlay);paper.convert('RGB').save(OUT/'arm-same-scale-overlay.png')
comparison=Image.new('RGB',(1024,550),'#f5f1e8');draw=ImageDraw.Draw(comparison)
old=BASE/'pilots/ceo-3-actions/revisions/r1-before-ceo-rework/frames/wave-light-15.png'
for i,(label,img) in enumerate([('approved front / 47px tucked paw',front),('CEO rejected R1 thin arm',Image.open(old).convert('RGBA')),('R2 closed rounded arm / 48px',raised),('same-scale overlay / comparison only',paper)]):
 draw.text((i*256+7,10),label,fill='#292929');bg=Image.new('RGBA',(256,256),'#f5f1e8');small=img.resize((256,256),Image.Resampling.LANCZOS);bg.alpha_composite(small);comparison.paste(bg.convert('RGB'),(i*256,35))
comparison.save(OUT/'arm-width-comparison.png')
for file in (OUT/'reproduce').glob('*.py'):ast.parse(file.read_text(encoding='utf-8'))
print(json.dumps({'animal':ANIMAL,'static_connectivity':report['all_static_connection_checks_passed'],'poses':[(r['pose'],len(r['alpha_components_over3pixels']),r['head_torso_overlap_pixels'],r['passed']) for r in rows]}))
