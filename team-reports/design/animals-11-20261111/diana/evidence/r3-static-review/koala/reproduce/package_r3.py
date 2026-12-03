"""Package static-only review evidence; no motion or transition generation."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, hashlib, ast

OUT=Path(__file__).resolve().parents[1]
BASE=next(p for p in OUT.parents if p.name in ('alpaca','koala'))
A=BASE.name
OLD=BASE/'pilots/ceo-3-actions/revisions/r2-rework/static-keyposes'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
changes=[]
for pose in ('front','raised_arm','support','prone','quarter','side'):
 old=OLD/'svg'/f'{A}_{pose}.svg';new=OUT/'svg'/f'{A}_{pose}.svg'
 changed=sha(old)!=sha(new)
 assert changed == (pose in ('support','quarter') or (A=='alpaca' and pose=='side'))
 changes.append({'pose':pose,'r2_sha256':sha(old),'r3_sha256':sha(new),'changed':changed})
for f in (OUT/'reproduce').glob('*.py'):ast.parse(f.read_text(encoding='utf-8'))
m=json.loads((OUT/'manifest.json').read_text(encoding='utf-8'))
m.update({'revision':'R3','previous_revision':'R2 preserved in r2-rework/static-keyposes','changes':changes,
 'june_r2_confirmed_poses_preserved': [x['pose'] for x in changes if not x['changed']],
 'visual_status':'R3_STATIC_REVIEW_PENDING','transition_authorized':False,'production_30_authorized':False})
(OUT/'manifest.json').write_text(json.dumps(m,ensure_ascii=False,indent=2),encoding='utf-8')
landmarks={
 'support':{'near':{'shoulder':[187,337],'elbow':[180,383],'wrist':[190,416],'floor':[184,451]},
 'far':{'shoulder':[238,337],'elbow':[231,383],'wrist':[241,416],'floor':[235,451]}},
 'prone':{'near':{'shoulder':[188,391],'elbow':[177,411],'wrist':[203,434],'floor':[184,451]},
 'far':{'shoulder':[239,391],'elbow':[228,411],'wrist':[254,434],'floor':[235,451]}},
 'quarter':{'far':{'shoulder':[213,289],'elbow':[211,311],'paw':[214,328]},'visibility':'fully occluded behind opaque torso; no floating silhouette fragment'},
 'side':{'near_ear':{'tip':[316,45],'inner_top':[319,60],'root':[309,124]},'far_ear':'hidden'} if A=='alpaca' else {'near_ear':'unchanged R2','far_ear':'hidden'}
}
(OUT/'landmarks.json').write_text(json.dumps({'static_only':True,'coordinate_system':'512x512 world, static design landmarks; not implemented animation pivots','poses':landmarks,'native_iphone_verified':False},indent=2),encoding='utf-8')
scenes={}
for pose,details in landmarks.items():
 svg=(OUT/'svg'/f'{A}_{pose}.svg').read_text(encoding='utf-8');marks=[]
 for depth,points in details.items():
  if not isinstance(points,dict):continue
  color='#246bc1' if depth=='near' else '#b23c70'
  xy=list(points.values());marks.append('<polyline points="'+' '.join(f'{x},{y}' for x,y in xy)+f'" fill="none" stroke="{color}" stroke-width="2" stroke-dasharray="5 4"/>')
  for name,(x,y) in points.items():
   marks.append(f'<circle cx="{x}" cy="{y}" r="3" fill="{color}"/><text x="{x+5}" y="{y-4}" font-family="sans-serif" font-size="11" fill="{color}" stroke="white" stroke-width="3" paint-order="stroke">{depth}:{name}</text>')
 if pose=='quarter':
  marks.insert(0,'<path d="M195 289 C195 264 231 264 231 289 L232 328 C232 352 196 352 196 328 Z" fill="#b23c70" fill-opacity=".12" stroke="#b23c70" stroke-width="2" stroke-dasharray="4 4"/>')
  marks.append('<text x="120" y="480" font-family="sans-serif" font-size="13" fill="#b23c70">Diagnostic ghost: far arm hidden in actual artwork</text>')
 scenes[pose]=svg.replace('</svg>','<g id="diagnostic-only">'+''.join(marks)+'</g></svg>')
page='<!doctype html><meta charset="utf-8"><title>R3 static joint diagnostics</title><style>body{margin:0;background:#f5f1e8}header{height:80px;font:16px sans-serif}#stage{width:512px;height:512px}</style><header>R3 diagnostic only - not artwork / not motion</header><div id="stage"></div><script>const POSES='+json.dumps(scenes)+';window.showPose=name=>document.getElementById("stage").innerHTML=POSES[name];showPose("support");window.ready=true;</script>'
(OUT/'diagrams.html').write_text(page,encoding='utf-8')
# Same-scale comparisons: new and old poses, plus support versus prone.
for bg in ('light','dark'):
 canvas=Image.new('RGB',(1536,1080),'#f5f1e8' if bg=='light' else '#17202b');draw=ImageDraw.Draw(canvas)
 for index,pose in enumerate(('support','quarter','side')):
  for row,folder in enumerate((OLD,OUT)):
   image=Image.open(folder/'png'/f'{A}_{pose}-{bg}.png').convert('RGB')
   canvas.paste(image,(index*512,row*540+28));draw.text((index*512+8,row*540+6),f'{A} {pose} / R{2+row}',fill='#222222' if bg=='light' else '#ffffff')
 canvas.save(OUT/f'r2-r3-comparison-{bg}.png')
 canvas=Image.new('RGB',(1024,540),'#f5f1e8' if bg=='light' else '#17202b');draw=ImageDraw.Draw(canvas)
 for i,pose in enumerate(('support','prone')):
  canvas.paste(Image.open(OUT/'png'/f'{A}_{pose}-{bg}.png').convert('RGB'),(i*512,28));draw.text((i*512+8,6),f'{pose} / same 512px scale',fill='#222222' if bg=='light' else '#ffffff')
 canvas.save(OUT/f'support-prone-{bg}.png')
 small=Image.new('RGB',(6*112,130),'#f5f1e8' if bg=='light' else '#17202b');draw=ImageDraw.Draw(small)
 for i,pose in enumerate(('front','raised_arm','support','prone','quarter','side')):
  small.paste(Image.open(OUT/'png'/f'{A}_{pose}-{bg}.png').convert('RGB').resize((96,96),Image.Resampling.LANCZOS),(i*112,24));draw.text((i*112+2,5),pose,fill='#222222' if bg=='light' else '#ffffff')
 small.save(OUT/f'small-96px-{bg}.png')
lines=['# R3 static fixes - REVIEW PENDING','','R2 and all seven June-confirmed static SVGs preserved. No new animation or transition.','','[Light poses](keyposes-light.png) / [Dark poses](keyposes-dark.png) / [Static viewer](preview.html)','', '[Before-after light](r2-r3-comparison-light.png) / [Before-after dark](r2-r3-comparison-dark.png)','', '[Support versus prone](support-prone-light.png) / [96px light](small-96px-light.png) / [96px dark](small-96px-dark.png)','', '[Joint/occlusion diagnostics](diagrams.html) / [Coordinates](landmarks.json)','','S1/S2: original-color 1.8px partial forearm boundaries from shoulder to elbow/wrist, with unchanged joined chest and floor contact. S3/S4: entire far upper arm and paw sit behind solid torso at this view; diagnostic ghost shows attachment. S5 alpaca: near ear drawn in front of crown bulk; only basal seam wool-covered. Far ear stays hidden.','','These are static drawings. Coordinates are static design landmarks, not animated parent/pivot implementation. Alpha connectivity does not establish visual approval. June then Diana review required. Native iPhone not verified.','','|Pose|Changed|SVG SHA256|','|---|---|---|']
for row in changes:lines.append(f'|{row["pose"]}|{row["changed"]}|{row["r3_sha256"]}|')
(OUT/'README.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
print(A,'R3 changed',sum(x['changed'] for x in changes),'unchanged',sum(not x['changed'] for x in changes),'sheet',sha(OUT/'keyposes-light.png'))
