from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
P=Path(__file__).resolve().parent
C=json.loads((P/'palette.json').read_text(encoding='utf-8'))
S=[('learning','01-learning-gate','단어 보기','앱 열기 전 관문','지나면 제한 앱이 열려요.','채점·보상은 없어요.','改札','한국어 뜻을 가렸어요','다음 단어'),('rest','02-rest','휴식','잠깐 쉬어가요','집중을 마쳤어요.','잠시 숨을 고르고 돌아와요.','숨을 고르는 시간','쉬고 돌아와도 괜찮아요.','돌아가기'),('record','03-record','기록','오늘의 기록','하루의 작은 순간을 남겨요.','나만 보는 기록이에요.','아직 기록이 없어요','짧은 메모부터 시작해요.','기록 남기기')]
CSS='''*{box-sizing:border-box}body{font:16px/1.6 system-ui;margin:24px;background:#e6e2da;color:#29261d}.compare{display:flex;flex-wrap:wrap;gap:24px}.phone{width:390px;min-height:844px;padding:52px 16px 40px;background:var(--bg);color:var(--text);display:flex;flex-direction:column}header{display:flex;justify-content:space-between;align-items:center;gap:8px}h2{font-size:22px;margin:0}.close{font-size:15px;min-height:44px;padding:10px 0}p{margin:12px 0;color:var(--muted)}.pill{display:inline-flex;align-items:center;gap:8px;background:var(--soft);color:var(--ink);border-radius:12px;padding:8px 12px;font-size:14px;font-weight:700;margin:18px 0;width:fit-content}.icon{width:18px;height:18px;stroke:var(--icon);fill:none;stroke-width:1.6}.content{background:var(--card);border-radius:28px;border:1px solid var(--border);padding:24px;min-height:270px;margin-top:20px}.word{font-size:40px;font-weight:800;color:var(--text);line-height:1.4}.heading{font-size:22px;font-weight:800;color:var(--text)}.actions{margin-top:auto;display:grid;gap:12px}.secondary{padding:14px 16px;border:1px solid var(--border);border-radius:16px;text-align:center;font-weight:700;min-height:48px}.primary{background:var(--primary);color:var(--on);padding:16px;border-radius:16px;min-height:56px;font-weight:800;text-align:center;box-shadow:0 6px 0 var(--edge)}.small{font-size:14px}.bar{height:4px;background:var(--border);border-radius:4px}.bar:before{content:'';display:block;width:10%;height:4px;background:var(--primary)}'''
for role,name,label,title,intro,detail,heading,body,cta in S:
 canvas=Image.new('RGB',(780,844),'white');articles=[]
 for k,theme in enumerate(['light','dark']):
  a=C[theme][role];dark=theme=='dark';bg=C[theme]['background'];card=C[theme]['card'];ink='#F5F5F2' if dark else '#29261D';muted='#A3A3A3' if dark else '#6A6658';border='#2C2C2C' if dark else '#E9E4D8';primary='#C4EA89' if dark else '#3E6A2A';on='#000000' if dark else '#FFFFFF';edge='#95B267' if dark else '#2F5120'
  im=Image.new('RGB',(390,844),bg);d=ImageDraw.Draw(im)
  def text(x,y,s,size=15,bold=False,color=ink,jp=False):d.text((x,y),s,font=ImageFont.truetype('C:/Windows/Fonts/YuGothM.ttc' if jp else 'C:/Windows/Fonts/malgunbd.ttf' if bold else 'C:/Windows/Fonts/malgun.ttf',size),fill=color)
  def box(x,y,w,h,fill,line=None,r=16):d.rounded_rectangle((x,y,x+w,y+h),radius=r,fill=fill,outline=line)
  text(20,12,'9:41',12,True);text(16,60,title,22,True);text(341,66,'닫기',14);text(16,120,intro,15,color=muted);text(16,147,detail,15,color=muted)
  box(16,198,124,36,a['soft'],r=12)
  # Small native-like line icon, always paired with the visible role name.
  if role=='learning':d.rectangle((29,208,43,223),outline=a['icon'],width=2);d.line((36,209,36,222),fill=a['icon'],width=1)
  elif role=='rest':d.arc((28,206,44,224),35,310,fill=a['icon'],width=2)
  else:d.rectangle((29,207,43,224),outline=a['icon'],width=2);d.line((32,213,40,213),fill=a['icon'],width=1);d.line((32,218,39,218),fill=a['icon'],width=1)
  text(53,205,label,14,True,a['ink'])
  if role=='learning':text(304,205,'1 / 10장',14,True);box(16,253,358,4,border,r=2);box(16,253,36,4,primary,r=2)
  box(16,282,358,282,card,border,28)
  text(40,311,'단어' if role=='learning' else label,13,color=muted)
  text(40,355,heading,40 if role=='learning' else 22,True,jp=role=='learning');text(40,448,body,15,color=muted)
  if role=='learning':box(16,679,358,48,card,border);text(110,691,'한국어 뜻 보기',15,True)
  box(16,749,358,56,edge);box(16,743,358,56,primary);text(150 if role!='record' else 139,759,cta,16,True,on)
  d.rounded_rectangle((139,830,251,834),radius=2,fill=ink);canvas.paste(im,(k*390,0))
  path='M2 3h14v14H2z M9 3v14' if role=='learning' else 'M15 3a8 8 0 1 0 0 12' if role=='rest' else 'M3 2h12v16H3z M5 7h8 M5 11h7'
  styles=f'--bg:{bg};--card:{card};--text:{ink};--muted:{muted};--border:{border};--primary:{primary};--on:{on};--edge:{edge};--ink:{a["ink"]};--soft:{a["soft"]};--icon:{a["icon"]}'
  articles.append(f'<section class="phone" style="{styles}" aria-label="{theme} 시안"><header><h2>{title}</h2><span class="close">닫기</span></header><p>{intro}<br>{detail}</p><span class="pill"><svg aria-hidden="true" class="icon" viewBox="0 0 18 20"><path d="{path}"/></svg>{label}</span>'+('<p class="small">1 / 10장</p><div class="bar"></div>' if role=='learning' else '')+f'<article class="content"><span class="small">{label}</span><p class="{"word" if role=="learning" else "heading"}">{heading}</p><p>{body}</p></article><div class="actions">'+('<div class="secondary">한국어 뜻 보기</div>' if role=='learning' else '')+f'<div class="primary">{cta}</div></div></section>')
 canvas.save(P/f'{name}.png')
 (P/f'{name}.html').write_text(f'<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{label} 보조색 시안</title><style>{CSS}</style><h1>{label} · 작은 역할색만</h1><p>색 적용 범위 예시예요. 실제 기능·시간·보상·저장 구현을 뜻하지 않아요. 큰 면과 주 CTA는 기존 색이에요.</p><a href="SPEC-ETHAN.md">구현 사양</a><div class="compare">'+''.join(articles)+'</div></html>',encoding='utf-8')
print('Three screen files, each light/dark pair; six static design views')
