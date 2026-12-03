from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
P=Path(__file__).resolve().parent
words=json.loads((P/'sample-words.json').read_text(encoding='utf-8'))['words']
def screen(name,dark=False,reveal=False,last=False,error=False,empty=False,large=False):
 c=dict(bg='#000000' if dark else '#F8F5EE',card='#161616' if dark else '#FFFDF9',ink='#F5F5F2' if dark else '#29261D',muted='#A3A3A3' if dark else '#6A6658',primary='#C4EA89' if dark else '#3E6A2A',line='#2C2C2C' if dark else '#E9E4D8',on='#18200E' if dark else '#FFFFFF')
 h=1700 if large else 844;im=Image.new('RGB',(390,h),c['bg']);d=ImageDraw.Draw(im);scale=2 if large else 1
 def font(size,bold=False,jp=False):return ImageFont.truetype('C:/Windows/Fonts/YuGothM.ttc' if jp else 'C:/Windows/Fonts/malgunbd.ttf' if bold else 'C:/Windows/Fonts/malgun.ttf',int(size*scale))
 def text(x,y,s,size=15,bold=False,color=None,jp=False):d.text((x,y),s,font=font(size,bold,jp),fill=color or c['ink'])
 def box(x,y,w,h,color,line=None,r=16):d.rounded_rectangle((x,y,x+w,y+h),radius=r,fill=color,outline=line)
 def wrap(s,x,y,w,size=15,bold=False,color=None):
  line=''
  for ch in s:
   if ch=='\n' or d.textlength(line+ch,font=font(size,bold))>w:
    text(x,y,line,size,bold,color);y+=int(size*scale*1.55);line='' if ch=='\n' else ch
   else:line+=ch
  if line:text(x,y,line,size,bold,color);y+=int(size*scale*1.55)
  return y
 text(20,12,'9:41',12,True);y=57
 y=wrap('앱 열기 전 관문',16,y,270,20,True);text(310,58,'닫기',14);y=max(y+20,107)
 y=wrap('지나면 제한 앱이 10분 열려요.\n쓴 만큼 남은 시간에서 빠져요.\n채점·보상은 없어요.',16,y,358,14,color=c['muted'])+18
 if empty:
  box(16,y,358,110,c['card'],c['line']);wrap('아직 본 단어가 없어요.\n두 손가락 10초로 지나갈 수 있어요.',32,y+18,326,15);y+=140;box(16,y,358,280,c['card'],c['primary'],28);text(158,y+62,'10',44,True);wrap('두 손가락을 여기에\n대고 있어요.',65,y+150,260,16)
 else:
  sh=140 if large else 48;box(16,y,358,sh,c['line']);text(28,y+12,'두 손가락 10초',14)
  if large:box(20,y+74,350,62,c['card']);text(28,y+83,'단어 10장 보기',14,True)
  else:box(195,y+4,175,40,c['card'],r=12);text(218,y+12,'단어 10장 보기',14,True)
  y+=sh+20;text(16,y,'10 / 10장' if last or error else '1 / 10장',15,True);y+=30*scale
  box(16,y,358,4,c['line'],r=2);box(16,y,358 if last or error else 36,4,c['primary'],r=2);y+=24
  if error:box(16,y,358,72,c['card'],'#d54343');text(30,y+12,'통행권을 열지 못했어요.',14,True);text(30,y+36,'다시 시도해 주세요.',14);y+=88
  cardh=440 if large else 260;box(16,y,358,cardh,c['card'],c['line'],28);text(40,y+20,'단어',13,color=c['muted']);word=words[-1] if last or error else words[0];text(40,y+55,word['front'],40,True,jp=True)
  if reveal:
   ly=y+(200 if large else 130);d.line((40,ly,350,ly),fill=c['line']);text(40,ly+16,'한국어 뜻',13,color=c['muted']);wrap(word['back'],40,ly+52*scale,310,24,True)
  else:wrap('한국어 뜻을 가렸어요',40,y+(210 if large else 150),310,15,color=c['muted'])
  y=max(y+cardh+24,h-(250 if large else 166));bh=80 if large else 48
  if reveal:wrap('한국어 뜻을 보고 있어요',30,y+10,330,14,color=c['muted'])
  else:box(16,y,358,bh,c['card'],c['primary']);wrap('한국어 뜻 보기',35,y+10,320,15,True,c['primary'])
  y+=bh+16;ph=124 if large else 56;box(16,y+6,358,ph,'#26341c' if dark else '#29491c');box(16,y,358,ph,c['primary'])
  label='다시 시도 · 10분 열기' if error else '다 봤어요 · 10분 열기' if last else '다음 단어';wrap(label,36,y+12,318,16,True,c['on'])
 d.rounded_rectangle((139,h-14,251,h-10),radius=2,fill=c['ink']);im.save(P/f'{name}.png')
names=['01-front-light','02-meaning-light','03-last-dark','04-error-light','05-large-dark','06-empty-light']
for n,o in zip(names,[{},dict(reveal=True),dict(last=True,dark=True),dict(error=True),dict(dark=True,large=True,reveal=True),dict(empty=True)]):screen(n,**o)
board=Image.new('RGB',(1170,1688),'#ddd8cd')
for i,n in enumerate(names):
 im=Image.open(P/f'{n}.png');im.thumbnail((390,844));board.paste(im,(i%3*390,i//3*844))
board.save(P/'design-board.png')
print('Six UTF-8 static design frames generated; native/browser layout not claimed')
