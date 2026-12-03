from pathlib import Path
from PIL import Image,ImageDraw,ImageChops
import json,hashlib
from collections import deque
OUT=Path(__file__).resolve().parents[1];BASE=next(p for p in OUT.parents if p.name in ('alpaca','koala'));A=BASE.name
def components(im):
 alpha=bytearray(1 if v>16 else 0 for v in im.getchannel('A').tobytes());w,h=im.size;counts=[]
 for start in range(len(alpha)):
  if not alpha[start]:continue
  alpha[start]=0;q=deque([start]);count=0
  while q:
   pos=q.popleft();count+=1;x=pos%w;y=pos//w
   for dy in (-1,0,1):
    for dx in (-1,0,1):
     xx=x+dx;yy=y+dy
     if 0<=xx<w and 0<=yy<h:
      k=yy*w+xx
      if alpha[k]:alpha[k]=0;q.append(k)
  if count>=4:counts.append(count)
 return sorted(counts,reverse=True)
rows=[]
for f in range(60):
 im=Image.open(OUT/f'frames/wave-character-{f}.png').convert('RGBA');parts=components(im)
 rows.append({'frame':f,'character_components':parts,'connected':len(parts)==1,'transparent_corner':im.getpixel((0,0))[3]==0})
frames=[Image.open(OUT/f'frames/wave-light-{f}.png').convert('RGB').resize((384,384),Image.Resampling.LANCZOS) for f in range(60)]
gif=OUT/f'{A}_wave.gif';frames[0].save(gif,save_all=True,append_images=frames[1:],duration=[30,30,40]*20,loop=0,disposal=2)
frames[0].save(OUT/f'{A}_wave.webp',save_all=True,append_images=frames[1:],duration=[33,33,34]*20,loop=0,lossless=True)
sheet=Image.new('RGB',(10*154,6*174),'#f5f1e8');draw=ImageDraw.Draw(sheet)
for f in range(60):
 x=f%10*154;y=f//10*174;sheet.paste(frames[f].resize((154,154)),(x,y+20));draw.text((x+5,y+4),f'f{f:02}',fill='#222222')
sheet.save(OUT/'wave-all60.png')
phase=Image.new('RGB',(6*256,282),'#f5f1e8');draw=ImageDraw.Draw(phase)
for i,f in enumerate((0,10,18,29,43,59)):
 phase.paste(frames[f].resize((256,256)),(i*256,26));draw.text((i*256+8,5),f'wave f{f}',fill='#222222')
phase.save(OUT/'wave-phases.png')
end={}
for bg in ('light','dark','transparent'):
 diff=ImageChops.difference(Image.open(OUT/f'frames/wave-{bg}-0.png').convert('RGBA'),Image.open(OUT/f'frames/wave-{bg}-59.png').convert('RGBA'));end[bg]=max(v[1] for v in diff.getextrema())
render=json.loads((OUT/'render-validation.json').read_text(encoding='utf-8'));manifest=json.loads((OUT/'manifest.json').read_text(encoding='utf-8'))
report={'revision':'R4_WAVE','all_60_frame_connectivity':rows,'all_connected':all(r['connected'] for r in rows),'endpoint_RGBA_maxdiff':end,'source_json_sha256':manifest['outputs'][0]['sha256'],'gif_sha256':hashlib.sha256(gif.read_bytes()).hexdigest(),'render_errors':render['reports'][0]['errors'],'native_iphone_verified':False,'visual_status':'REVIEW_PENDING_NOT_APPROVED'}
(OUT/'wave-validation.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
(OUT/'README.md').write_text('# R4 wave actual playback - review pending\n\n[Offline Lottie playback](preview.html) / [Actual-render GIF]('+A+'_wave.gif) / [All 60 frames](wave-all60.png) / [Phases](wave-phases.png)\n\nApproved R3 closed rounded arm preserved; shoulder pivot is shared with body parent. Eye highlights remain inside pupil layer for gaze/blink. No R1 pose morph generator. All light/dark/transparent frames and character-only frames are actual Lottie renders. Connectivity is technical evidence, not visual approval. Native iPhone not verified. Lie-down/look-back remain in production; 30-action expansion stopped.\n',encoding='utf-8')
print(A,'wave packaged; all60 connected',report['all_connected'],'endpoint maxdiff',end,'GIF SHA',report['gif_sha256'])
