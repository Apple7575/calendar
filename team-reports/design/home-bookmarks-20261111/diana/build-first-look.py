from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,base64,math
P=Path(__file__).resolve().parent
palette=json.loads((P/'activity-palette.json').read_text(encoding='utf-8'))
mascot=Image.open(P/'our-mascot.png').convert('RGBA')
tabs=[('추천','primary','star'),('단어','learning','book'),('집중','focus','clock'),('듣기','listening','headset'),('기록','record','note')]
def draw(name,dark=False,large=False,picker=False):
 h=1260 if large else 844;scale=1.6 if large else 1
 bg='#000000' if dark else '#F8F5EE';card='#161616' if dark else '#FFFDF9';ink='#F5F5F2' if dark else '#29261D';muted='#A3A3A3' if dark else '#6A6658';line='#353535' if dark else '#DDD7CB';primary='#C4EA89' if dark else '#3E6A2A';on='#14200A' if dark else '#FFFFFF'
 im=Image.new('RGB',(390,h),bg);d=ImageDraw.Draw(im)
 def text(x,y,s,size=15,bold=False,color=ink):d.text((x,y),s,font=ImageFont.truetype('C:/Windows/Fonts/malgunbd.ttf' if bold else 'C:/Windows/Fonts/malgun.ttf',int(size*scale)),fill=color)
 def box(x,y,w,ht,color,stroke=None,r=16,width=1):d.rounded_rectangle((x,y,x+w,y+ht),radius=r,fill=color,outline=stroke,width=width)
 def wrap(s,x,y,w,size=15,bold=False,color=ink):
  f=ImageFont.truetype('C:/Windows/Fonts/malgunbd.ttf' if bold else 'C:/Windows/Fonts/malgun.ttf',int(size*scale));sline=''
  for ch in s:
   if ch=='\n' or d.textlength(sline+ch,font=f)>w:text(x,y,sline,size,bold,color);y+=int(size*scale*1.5);sline='' if ch=='\n' else ch
   else:sline+=ch
  if sline:text(x,y,sline,size,bold,color);y+=int(size*scale*1.5)
  return y
 def icon(kind,cx,cy,color):
  if kind=='book':d.rectangle((cx-9,cy-8,cx+9,cy+8),outline=color,width=2);d.line((cx,cy-7,cx,cy+7),fill=color,width=2)
  elif kind=='clock':d.ellipse((cx-10,cy-10,cx+10,cy+10),outline=color,width=2);d.line((cx,cy-6,cx,cy,cx+5,cy+3),fill=color,width=2)
  elif kind=='headset':d.arc((cx-10,cy-10,cx+10,cy+10),180,360,fill=color,width=2);d.rectangle((cx-10,cy-1,cx-6,cy+8),fill=color);d.rectangle((cx+6,cy-1,cx+10,cy+8),fill=color)
  elif kind=='note':d.rectangle((cx-8,cy-10,cx+8,cy+10),outline=color,width=2);d.line((cx-4,cy-3,cx+4,cy-3),fill=color,width=2);d.line((cx-4,cy+3,cx+3,cy+3),fill=color,width=2)
  elif kind=='star':
   pts=[(cx,cy-11),(cx+3,cy-4),(cx+11,cy-3),(cx+5,cy+2),(cx+7,cy+10),(cx,cy+6),(cx-7,cy+10),(cx-5,cy+2),(cx-11,cy-3),(cx-3,cy-4)];d.polygon(pts,outline=color,width=2)
  else:
   d.ellipse((cx-9,cy-9,cx+9,cy+9),outline=color,width=3);d.ellipse((cx-3,cy-3,cx+3,cy+3),outline=color,width=2)
   for k in range(8):
    a=k*math.pi/4;d.line((cx+8*math.cos(a),cy+8*math.sin(a),cx+13*math.cos(a),cy+13*math.sin(a)),fill=color,width=3)
 text(20,12,'9:41',12,True);text(16,58,'오늘',24,True);text(265 if not large else 244,64,'프로필',14)
 if not large:text(16,111,'연속일  ·  사용 가능 시간  ·  지갑',13,color=muted)
 else:wrap('연속일 · 사용 가능 시간 · 지갑',16,128,358,13,color=muted)
 top=160 if not large else 200;rail=56 if not large else 80;gap=8;bodyw=358-rail-gap;rx=16+bodyw+gap;ch=540 if not large else 870
 box(16,top,bodyw,ch,card,line,28)
 text(36,top+20,'지금 추천',13,True,primary)
 size=236 if not large else 180;char=mascot.copy();char.thumbnail((size,size));im.paste(char,(int(16+(bodyw-char.width)/2),top+56),char)
 y=top+(304 if not large else 260);y=wrap('단어 학습',36,y,bodyw-40,24,True);y+=12;y=wrap('오늘 단어부터 넘겨요',36,y,bodyw-40,17,color=muted)
 y=max(y+30,top+ch-90 if not large else top+ch-160)
 bh=56 if not large else 112;box(36,y+6,bodyw-40,bh,'#8EAE63' if dark else '#2E501D');box(36,y,bodyw-40,bh,primary);wrap('단어 학습',52,y+12,bodyw-72,17,True,on)
 th=56 if not large else 100
 for k,(label,role,kind) in enumerate(tabs):
  ty=top+k*(th+8);a=palette['dark' if dark else 'light'].get(role);col=primary if a is None else a['icon'];fill=('#27331A' if dark else '#E9F0D9') if k==0 else card
  if k==0:box(rx-6,ty,rail+6,th,fill,primary,12,2)
  else:box(rx,ty,rail,th,fill,line,12)
  icon(kind,rx+rail//2,ty+(19 if not large else 27),col);wrap(label,rx+5,ty+(33 if not large else 50),rail-10,12,k==0,ink)
 ey=top+ch-th;box(rx,ey,rail,th,card,line,12);icon('gear',rx+rail//2,ey+(19 if not large else 27),muted);wrap('편집',rx+5,ey+(33 if not large else 50),rail-10,12,color=muted)
 if not large:text(16,721,'루틴과 학습',17,True)
 navtop=h-84;d.rectangle((0,navtop,390,h),fill=card)
 for k,label in enumerate(['오늘','학습','목표','기록']):
  x=48+k*98;d.ellipse((x-6,navtop+15,x+6,navtop+27),outline=primary if k==0 else muted,width=2);d.text((x-14,navtop+35),label,font=ImageFont.truetype('C:/Windows/Fonts/malgun.ttf',12),fill=primary if k==0 else muted)
 if picker:
  overlay=Image.new('RGBA',im.size,(0,0,0,100));im=Image.alpha_composite(im.convert('RGBA'),overlay);d=ImageDraw.Draw(im);box(0,188,390,h-188,card,r=28);text(20,220,'책갈피 기능 선택',22,True);text(336,226,'닫기',14);text(20,270,'추천은 맨 위에 고정돼요.',15,color=muted)
  labels=[('추천','고정'),('단어 학습','선택'),('집중 공부','선택'),('듣기','선택'),('기록','선택'),('아침 루틴','미선택')]
  for k,(label,status) in enumerate(labels):
   yy=320+k*60;d.line((20,yy+52,370,yy+52),fill=line);text(24,yy+12,label,16,True);box(324,yy+12,24,24,primary if status!='미선택' else card,primary,r=4);text(286 if status=='고정' else 271,yy+15,status,12,color=muted)
   if status!='미선택':d.line((329,yy+24,334,yy+29,343,yy+19),fill=on,width=2)
  box(16,746,358,56,primary);text(178,760,'적용',17,True,on)
 d.rounded_rectangle((139,h-14,251,h-10),radius=2,fill=ink);im.convert('RGB').save(P/f'{name}.png')
for n,args in [('01-home-dark',dict(dark=True)),('02-home-light',{}),('03-home-large-dark',dict(dark=True,large=True)),('04-picker-dark',dict(dark=True,picker=True))]:draw(n,**args)
print('4 first-look design frames; own mascot composited without source alteration')
