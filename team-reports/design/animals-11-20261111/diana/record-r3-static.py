from pathlib import Path
import json,hashlib,shutil,datetime
P=Path(__file__).resolve().parent
E=P/'evidence/r3-static-review'
J=Path('C:/Users/SSAFY/orca/projects/routine/team-reports/assets/rey-inbox/animals-11-june-review')
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
intake=read(E/'intake.json');june=read(J/'r3-static-review/verdicts.json')
assert june['june_static_pass']==12 and len(june['rows'])==12
rows=[]
for a in intake['records']:
    b=next(x for x in june['rows'] if (x['animal'],x['pose'])==(a['animal'],a['pose']))
    assert a['sha256']==b['svg_sha256']==sha(Path(a['snapshot'])) and b['june']=='PASS_STATIC'
    rows.append({**a,'june':'PASS_STATIC','diana':'PASS_STATIC','animation_visual_pass':False})
shutil.copy2(J/'r3-static-result.md',E/'june-r3-static-result.md')
shutil.copy2(J/'r3-static-review/verdicts.json',E/'june-verdicts.json')
notes={
'front':'승인 기본형의 얼굴·귀·몸통 인상을 유지해요.',
'raised_arm':'가는 막대 대신 둥근 닫힌 팔과 손끝이 있고 어깨가 몸통에 겹쳐요. U자 폭47px와 면 지름48px의 비율만으로 동일성을 판정하지 않았어요.',
'support':'목·가슴이 연결되고 팔꿈치/손목 경계와 둥근 발바닥이 보여요. 완전 엎드림보다 가슴이 높아 지지 자세로 읽혀요. 96px에서는 경계가 약해 전이 중 유지 확인이 필요해요.',
'prone':'머리·목·가슴·배가 이어지고 앞발과 접힌 뒷다리가 바닥과 맞닿아요. 삼각 앞발이나 뜬 꼬리가 보이지 않아요.',
'quarter':'먼 팔은 몸통 뒤로 가려져 뒤쪽 혹이 사라졌어요. 가까운 팔·얼굴은 읽히며 분리 파편이 없어요.',
'side':'한 눈·가까운 귀와 코의 가림이 읽혀요. 알파카 긴 귀와 분홍 안쪽이 보이고 귀 뿌리가 머리에 이어져요. 먼 귀·팔은 실제 표시본에 남기지 않아요.'}
result={'revision':'R3_STATIC_ONLY','verified_by':'diana','observed_at_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'static_pass_count':12,'june_verdict_sha256':sha(E/'june-verdicts.json'),'rows':rows,'findings':notes,'transition_rework_authorized':True,'authorized_animals':['alpaca','koala'],'authorized_actions':['wave','lie_down','look_back'],'authorization_scope':'Rework transitions between reviewed static poses for existing six pilots only; review every integer frame and actual normal playback next. No mass production, no additional actions or animals.','animation_visual_pass_count':0,'production_30_authorized':False,'representative_final_delivery_authorized':False,'native_iphone_verified':False}
(P/'R3-STATIC-VERDICTS.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
md=['# Diana · R3 정적12포즈 최종 통과','', '**June1차와 동일SVG12개 SHA를 대조했고, 직접 시각판정하여 정적12/12 통과예요. 기존6동작 수정 전이만 진행 가능해요. 동작 통과0/6·30양산 보류는 유지해요.**','', '[정적 실물판](R3-STATIC-REVIEW.html) · [정확한 SVG해시/판정](R3-STATIC-VERDICTS.json)','', '라이트·다크 제공시트와 직접 독립렌더12개, 같은배율 팔중첩, R2↔R3 비교, 96px 표시, 투명 지지포즈와 관절/가림 좌표를 확인했어요. 수정5개와 유지7개 모두 June판정 해시와 일치해요.','']
for k,v in notes.items():md.append(f'- {k}: {v}')
md+=['','허용 범위는 알파카·코알라 wave/lie_down/look_back의 기존6개 수정 전이예요. 다른 동물/추가동작/30양산에는 확대하지 않아요. 정적SVG를 Lottie로 옮긴 뒤 부모·앵커·정점대응·접합이 구현됐는지 별도 확인해요. 정적 관절좌표는 실제 애니메이션 리그 구현 증거가 아니에요.','', '다음 검수: 앞발 지지→가슴낮춤→뒷다리접기와 복귀, 먼 눈귀팔발 가림 전환, 귀뿌리·목가슴·어깨 연결, 팔경계 찌그러짐, 접지, 시선/눈감기/하이라이트를0~59 전체PNG와 실제 정상속도 연속재생에서 확인해요. 파편·관통·빈틈이 있으면 기술PASS와 무관하게 반려해요. 모든 소수프레임의 연속성도 별도 한계로 적어요.','', '한계/못 본 것: 아직 없는 수정 전이·실제연속재생·iPhone13Pro 네이티브예요. 측후면은 정면 원본에서 추정한 수작업2D이며 진짜3D가 아니에요. 대표님 확인 필요: 내부검수된 수정 동작 최종 품질과 확대 여부예요. 정적 통과를 대표님 동작 품질승인으로 쓰지 않아요. 전부 끝이 아니에요.']
(P/'R3-STATIC-RESULT.md').write_text('\n'.join(md)+'\n',encoding='utf-8')
h=['<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>R3 정적 최종검수</title><style>body{font:16px/1.7 system-ui;background:#eee9e0;color:#24201d;max-width:1100px;margin:24px}img{max-width:100%;height:auto}section{background:white;padding:16px;margin:20px 0}code{overflow-wrap:anywhere}</style><h1>R3 정적12/12 통과 · 동작0/6</h1><p>기존6개 수정 전이만 진행 가능해요. 30양산·다른동물 확대·대표님 최종본 전달은 보류해요. native_iphone_verified:false</p><a href="R3-STATIC-RESULT.md">최종판정과 다음조건</a>']
for animal in ['alpaca','koala']:
 h.append(f'<section><h2>{animal}</h2>')
 for bg in ['light','dark']:h.append(f'<img src="evidence/r3-static-review/{animal}-independent-{bg}.png" alt="Diana 독립렌더 {bg}">')
 for name in ['small-96px-light.png','small-96px-dark.png','arm-same-scale-overlay.png','support-prone-light.png','r2-r3-comparison-light.png']:
  h.append(f'<details><summary>{name}</summary><img src="evidence/r3-static-review/{animal}/{name}"></details>')
 h.append('</section>')
(P/'R3-STATIC-REVIEW.html').write_text('\n'.join(h)+'\n</html>\n',encoding='utf-8')
print('Diana STATIC PASS12/12; June SVG SHA matched12/12; rework transitions six only; animation PASS0/6; mass30 false')
