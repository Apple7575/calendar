"""Diagnostic contact sheets from unmodified rendered frames, never character edits."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import sys,json
ROOT=Path(__file__).resolve().parent/('evidence/r5-cheer-review' if len(sys.argv)>2 and sys.argv[2]=='nonturn' else 'evidence/r4-wave-review' if len(sys.argv)>2 and sys.argv[2]=='r4' else 'evidence/ceo-delivered-r1' if len(sys.argv)>2 and sys.argv[2]=='delivered' else 'evidence/ceo-recheck-r1')
phase=sys.argv[1] if len(sys.argv)>1 else 'keyposes'
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',16)
out=ROOT/'sheets';out.mkdir(exist_ok=True)
for folder in sorted((ROOT/phase).iterdir()):
 if not folder.is_dir() or folder.name=='video':continue
 files=sorted(folder.glob('f-*.png')) if phase!='playback' else sorted(folder.glob('live-*.png'))
 batch=30 if phase=='allframes' else 8;tile=192 if phase=='allframes' else 256;cols=5 if phase=='allframes' else 4
 for start in range(0,len(files),batch):
  group=files[start:start+batch];rows=(len(group)+cols-1)//cols
  sheet=Image.new('RGB',(cols*tile,rows*(tile+24)),(242,239,231));draw=ImageDraw.Draw(sheet)
  for i,p in enumerate(group):
   im=Image.open(p).convert('RGBA');im.thumbnail((tile,tile));x=(i%cols)*tile;y=(i//cols)*(tile+24);sheet.paste(im,(x,y),im);draw.text((x+6,y+tile+2),p.stem,fill=(20,20,20),font=font)
  name=f'{folder.name}-{phase}-{start:02d}.png';sheet.save(out/name)
  print(name)
