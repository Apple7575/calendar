"""Static front-view packet only. No animation, production, or approval controls."""
from pathlib import Path
import base64,hashlib,json
HERE=Path(__file__).resolve().parent
ASSETS=Path('C:/Users/SSAFY/orca/projects/routine/team-reports/assets/rey-inbox/animals-11')
REFS=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/design/animals-11-20261111/references')
out=HERE/'representative';out.mkdir(exist_ok=True)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def uri(raw):return 'data:image/png;base64,'+base64.b64encode(raw).decode()
labels={'alpaca':('알파카','긴 귀·분홍 안쪽·솜털·크림 몸·작은 꼬리는 남겼어요. 원본의 부드러운 음영과 종이 질감은 넓은 평면 색 구획으로 단순화했어요. 앞발/발끝의 세밀함과 실제 iPhone 작은 타일은 미확인이에요.'),'koala':('코알라','큰 둥근 귀·크림 속털·넓은 코·회색 몸·짧은 꼬리는 남겼어요. 곡면 음영이 평면 면으로 바뀌어 납작한 차이가 있어요. 앞발 세부와 실제 iPhone 가독성은 한계가 남아요.')}
cards=[];sources=[]
for animal,(label,note) in labels.items():
 decision=json.loads((HERE/'decisions'/(animal+'.json')).read_text(encoding='utf-8'))
 assert decision['representative_approval'].get('quality_approved') is True
 idle=HERE/'evidence/nora-base-r1'/(animal+'_idle.json');raw=idle.read_bytes()
 baseline=decision.get('highlight_review',{}).get('baseline_sha256',decision['output_sha256'])
 assert sha(raw)==baseline[idle.name]
 (out/(animal+'-base.json')).write_bytes(raw)
 images=[]
 source=REFS/(animal+'.png');source_raw=source.read_bytes()
 assert sha(source_raw)==decision['reference_sha256'][source.name]
 images.append(('대표님 제공 원본',uri(source_raw),'source'))
 record={'animal':animal,'shown_revision':'R1 before eye-highlight addition','internal_quality_review':'R1 passed','representative_quality':'R1 quality approved','representative_production_permission':'eye_highlight_followup_required','idle_json_sha256':sha(raw),'source_png_sha256':sha(source_raw),'images':[],'native_iphone_verified':False}
 for theme,title in [('light','밝은 배경 · 정면 f0'),('dark','어두운 배경 · 정면 f0'),('transparent','투명 PNG · 정면 f0')]:
  cached=out/(animal+'-'+theme+'.png');p=cached if cached.is_file() else ASSETS/animal/'frames'/('idle-'+theme+'-0.png');data=p.read_bytes();cached.write_bytes(data)
  images.append((title,uri(data),theme));record['images'].append({'source':str(p),'sha256':sha(data)})
 sources.append(record)
 figures=''.join(f'<figure class="{theme}"><img src="{src}" width="512" height="512" alt="{label} {title}"><figcaption>{title}</figcaption></figure>' for title,src,theme in images)
 cards.append(f'<section><h2>{label} · 대표님 품질 승인 R1 기본형</h2><p>R1 품질 승인본 / 눈 하이라이트 보완 전 / 수정본 June→Diana 후 진행</p><div class="grid">{figures}</div><p>{note}</p><p class="hash">정면 JSON SHA256: {sha(raw)}</p><a href="{animal}-base.json">정면 기본형 벡터 JSON 보기</a><p>원본과 출력은 전체 캔버스에 맞춰 표시해요. 원본 배경 여백이 달라 완전히 같은 몸 높이로 정렬한 비교는 아니에요. 비율 내부 검토는 판정서에 따로 있어요.</p></section>')
page='''<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>대표님 품질 승인 R1 기본형 · 알파카/코알라 정면 기본형</title><style>*{box-sizing:border-box}body{margin:0;background:#08090a;color:#f7f8f8;font:16px/1.65 system-ui}main{max-width:1050px;margin:auto;padding:24px}h1{font-size:26px}h2{font-size:22px}p{color:#b4bac2}section{margin:32px 0 56px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}figure{margin:0;overflow:hidden;border-radius:16px}figure img{display:block;width:100%;height:auto}figcaption{padding:12px;background:#17181b;color:#f7f8f8}.transparent{background-color:#dededb;background-image:linear-gradient(45deg,#b9b9b5 25%,transparent 25%),linear-gradient(-45deg,#b9b9b5 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#b9b9b5 75%),linear-gradient(-45deg,transparent 75%,#b9b9b5 75%);background-size:20px 20px;background-position:0 0,0 10px,10px -10px,-10px 0}.hash{font-size:13px;overflow-wrap:anywhere}a{color:#a9c3ff;display:inline-flex;min-height:44px;align-items:center}a:focus-visible{outline:3px solid #6b95ff;outline-offset:4px}.notice{padding:16px;background:#17181b;border-left:3px solid #6b95ff}@media(max-width:560px){main{padding:16px}.grid{grid-template-columns:1fr}h1{font-size:23px}}</style></head><body><main><a href="../REPRESENTATIVE-QUEUE.md">Paul 전달 요약</a><h1>품질 승인 R1 기본형 보존본</h1><p class="notice">이 페이지는 대표님이 품질을 승인한 R1 기본형 보존본이며 눈 하이라이트 보완 전이에요. 수정본은 Nora→June→Diana 확인 후 두 종만 30동작을 진행해요. 대표님 재승인 질문은 없어요. 나머지 동물로 승인을 넓히지 않아요.</p>'''+''.join(cards)+'''<p>기존 idle/wave와 검수 증거는 보존했어요. 검은고양이는 대표님이 인정한 기존 맡은 범위만 계속하고 새 범위를 늘리지 않아요. native_iphone_verified:false예요.</p></main></body></html>'''
(out/'basic-review.html').write_text(page,encoding='utf-8')
(out/'basic-review-manifest.json').write_text(json.dumps({'static_front_only':True,'production_permission_count':0,'animals':sources},ensure_ascii=False,indent=2),encoding='utf-8')
print('Static front-view packet ready: 2 animals, 0 production permissions, no autoplay.')
