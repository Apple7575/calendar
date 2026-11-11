"""Diana read-only review intake. Never infers approval from a producer claim."""
from pathlib import Path
from datetime import datetime, timezone
import json,hashlib,base64,html

HERE=Path(__file__).resolve().parent
PORTFOLIO=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports')
REFS=PORTFOLIO/'design/animals-11-20261111/references'
ASSETS=Path('C:/Users/SSAFY/orca/projects/routine/team-reports/assets/rey-inbox')
ANIMALS={'fox':'rey','owl':'grace','alpaca':'nora','ferret':'mason','turtle':'grace','deer':'kai','wolf':'rey','lion':'kai','koala':'nora','raccoon':'mason','elephant':'rey','dog':'grace','black_cat':'existing_preserved'}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def item(p):
    raw=p.read_bytes()
    return {'path':str(p),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()}
def read_json(p):
    try:return json.loads(p.read_text(encoding='utf-8-sig'))
    except Exception as e:return {'intake_read_error':str(e)}
pilot_policy=read_json(HERE/'representative/pilot-policy.json') if (HERE/'representative/pilot-policy.json').is_file() else {}
pilot_evidence=Path(pilot_policy.get('evidence_path') or '__missing__')
pilot_scope_valid=(pilot_policy.get('verified_by')=='diana' and pilot_policy.get('max_actions_per_animal')==3 and set(pilot_policy.get('allowed_actions',[]))=={'wave','lie_down','look_back'} and pilot_evidence.is_file() and sha(pilot_evidence)==pilot_policy.get('evidence_sha256'))
rows=[]
for animal,owner in ANIMALS.items():
    source=[item(REFS/(animal+'.png'))] if animal not in ['dog','black_cat'] else [item(ASSETS/('dog-lottie' if animal=='dog' else 'black-cat-lottie')/(animal+'_wave.json'))]
    folder=ASSETS/'animals-11'/animal
    candidate=list((folder/'base').glob('*.json')) if (folder/'base').exists() else []
    if not candidate:
        candidate=[folder/(animal+'_'+a+'.json') for a in ['idle','wave'] if (folder/(animal+'_'+a+'.json')).is_file()]
    candidates=[item(p) for p in sorted(candidate)]
    decision_path=HERE/'decisions'/(animal+'.json')
    decision=read_json(decision_path) if decision_path.exists() else None
    # An explicit Diana decision must bind current outputs and separate June evidence.
    approved=False;internal_passed=False;quality_approved=False;highlight_ready=False;status='awaiting_submission' if not candidates else 'awaiting_june'
    layout_met=bool(candidate) and all(p.parent.name=='base' for p in candidate)
    if candidates and not layout_met:status='awaiting_contract_layout_and_june'
    if animal=='black_cat':status='existing_preserved_awaiting_june'
    if decision:
        status=decision.get('status','invalid_decision')
        bound=decision.get('output_sha256',{})
        current={Path(v['path']).name:v['sha256'] for v in candidates}
        june=decision.get('june',{})
        june_path=Path(june.get('evidence_path') or '__missing__')
        evidence_bound=june_path.is_file() and sha(june_path)==june.get('evidence_sha256')
        internal_passed=(decision.get('reviewer')=='diana' and decision.get('internal_review_status')=='passed' and bool(current) and current==bound and june.get('reviewed_output_sha256')==current and june.get('status')=='passed' and evidence_bound)
        rep=decision.get('representative_approval',{})
        rep_path=Path(rep.get('evidence_path') or '__missing__')
        rep_bound=(rep.get('animal')==animal and rep.get('verified_by')=='diana' and rep_path.is_file() and sha(rep_path)==rep.get('evidence_sha256'))
        quality_approved=rep_bound and rep.get('quality_approved') is True
        highlight=decision.get('highlight_review',{})
        highlight_ready=internal_passed and highlight.get('production_gate_passed') is True and highlight.get('reviewed_output_sha256')==current
        condition_passed=(rep.get('status')=='approved' or (rep.get('status')=='approved_with_conditions' and highlight.get('production_gate_passed') is True and highlight.get('reviewed_output_sha256')==current))
        approved=(internal_passed and decision.get('production_authorized') is True and condition_passed and rep_bound)
    if pilot_scope_valid and pilot_policy.get('mass_production_authorized') is False:approved=False
    pilot_authorized=pilot_scope_valid and animal in pilot_policy.get('animals',[])
    internal_status='passed' if internal_passed else status
    if animal=='black_cat':status='representative_quality_accepted_existing_scope_only'
    elif pilot_authorized:status='highlight_passed_pilot_3_only' if highlight_ready else 'pilot_scope_max3_quality_review_pending'
    else:status='representative_approved_for_production' if approved else ('representative_quality_approved_eye_highlight_pending' if quality_approved else ('awaiting_representative_approval' if candidates else 'awaiting_base_submission'))
    rows.append({'animal':animal,'owner':owner,'reference':source,'base_outputs':candidates,'base_layout_contract_met':layout_met,'manifest_present':(folder/'manifest.json').is_file(),'internal_review_status':internal_status,'status':status,'requires_representative_approval':animal!='black_cat' and not quality_approved and not pilot_authorized,'representative_quality_approved':quality_approved,'representative_approval':'approved_exact_animal' if approved else ('existing_quality_accepted' if animal=='black_cat' else ('base_quality_and_pilot_scope_only' if quality_approved and pilot_authorized else ('pilot_scope_only_base_quality_not_claimed' if pilot_authorized else ('approved_quality_eye_condition_pending' if quality_approved else 'pending')))),'highlight_final_passed':highlight_ready,'pilot_creation_authorized':pilot_authorized,'pilot_max_actions':3 if pilot_authorized else 0,'pilot_allowed_actions':pilot_policy.get('allowed_actions',[]) if pilot_authorized else [],'pilot_final_review_status':'not_reviewed','approved_for_30_expansion':approved,'production_authorized':approved,'mass_production_authorized':approved,'existing_assigned_scope_work_allowed':animal=='black_cat','decision_path':str(decision_path) if decision else None,'native_iphone_verified':False})
duplicate={'owl':sha(REFS/'owl.png'),'owl_duplicate':sha(REFS/'owl-duplicate.png')}
duplicate['same_file_content']=duplicate['owl']==duplicate['owl_duplicate']
result={'observed_at_utc':datetime.now(timezone.utc).isoformat(),'scope':'Latest instruction: max3 pilots per assigned animal, Nora6 priority. Mass30 on hold; black cat existing assigned scope only. Pilot scope permission is not visual acceptance.','contract':item(PORTFOLIO/'orders/contract.md'),'instruction':item(PORTFOLIO/'orders/2026-11-11-animals-11.md'),'pilot_policy':pilot_policy,'expected_animals':13,'expected_action_mappings':390,'duplicate_reference':duplicate,'internal_base_passed_count':sum(x['internal_review_status']=='passed' for x in rows),'highlight_final_passed_count':sum(x['highlight_final_passed'] for x in rows),'nora_pilot_final_passed_count':0,'approved_for_30_expansion_count':sum(x['approved_for_30_expansion'] for x in rows),'animals':rows,'native_iphone_verified':False}
(HERE/'intake-status.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
md=['# Diana 기본형·파일럿 검수 현황','',f"관측 시각 UTC: {result['observed_at_utc']}",'','**최신: 알파카·코알라 하이라이트 최종 확인 통과, 각 wave/lie_down/look_back 3개 파일럿만 우선 진행해요. 다른 담당 동물도 최대3개 착수 범위이며 Nora6개가 우선이에요. 전 종30개 양산은 보류해요. 파일럿 실물 최종 통과는 아직0/6이에요.**','', '| 동물 | 담당 | 기본형 JSON | 내부 검수 | 현재 허용 범위/검수 |','|---|---|---:|---|---|']
for r in rows:md.append(f"| {r['animal']} | {r['owner']} | {len(r['base_outputs'])} | {r['internal_review_status']} | {'기존 맡은 작업만 허용' if r['animal']=='black_cat' else ('하이라이트 최종통과 · 파일럿3개만 / 양산보류' if r['highlight_final_passed'] else ('최대3개 파일럿 착수 범위 · 품질 미통과 / 양산보류' if r['pilot_creation_authorized'] else '새 진행 승인 대기'))} |")
md+=['','원본 부엉이 중복 SHA256 일치: '+str(duplicate['same_file_content']),'','black_cat의 0은 신규 base 폴더 수예요. 기존 R2 30동작은 별도 원본 폴더에 보존돼 있고 제작 미완성 0개라는 뜻이 아니에요. Theo가 기존/신규 390개 대응을 따로 집계해요.','', '기본형 없는 상태를 반려나 실패로 세지 않아요. June 1차 문서와 동일 출력 해시를 받은 뒤 직접 판단해요. `FIDELITY.md`가 종별 기준이에요. `native_iphone_verified:false`예요.']
(HERE/'STATUS.md').write_text('\n'.join(md)+'\n',encoding='utf-8')
# Original files are displayed, not redrawn. Full PNG bytes stay unchanged.
tiles=[]
for r in rows:
    a=r['animal']
    png=REFS/(a+'.png') if a not in ['dog','black_cat'] else ASSETS/('dog-lottie' if a=='dog' else 'black-cat-lottie')/'frames-review-r2'/(a+'_wave-light-0.png')
    if not png.is_file():continue
    uri='data:image/png;base64,'+base64.b64encode(png.read_bytes()).decode()
    tiles.append(f'<article><h2>{a} · {r["owner"]}</h2><img class="full" src="{uri}" alt="{a} 원본 또는 기존 R2 기준"><div class="sizes"><figure><img src="{uri}" width="96" height="96" alt="96px 참고"><figcaption>96 CSS px</figcaption></figure><figure><img src="{uri}" width="64" height="64" alt="64px 참고"><figcaption>64 CSS px</figcaption></figure></div><p>{html.escape(r["status"])} · 확장 미승인</p></article>')
board='''<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Diana · 13종 원본 기준표</title><style>*{box-sizing:border-box}body{margin:0;background:#08090a;color:#f7f8f8;font:16px/1.6 system-ui}main{max-width:1200px;margin:auto;padding:24px}h1{font-size:26px}h2{font-size:18px}p{color:#b4bac2}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}.full{width:100%;height:auto;display:block}.sizes{display:flex;gap:20px;align-items:start}figure{margin:12px 0}figure img{display:block}figcaption{font-size:13px}a{color:#a9c3ff;display:inline-flex;align-items:center;min-height:44px}a:focus-visible{outline:3px solid #6b95ff}@media(max-width:850px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:500px){.grid{grid-template-columns:1fr}main{padding:16px}}</style></head><body><main><h1>13종 원본 기준표</h1><p>제공 원본11종과 기존 dog/black_cat R2 기준 프레임이에요. 캐릭터를 새로 그리거나 원본을 변경하지 않았어요. 이 보드는 출력 후보 비교·시각 승인·실기기 증거가 아니에요. 원본의 배경 여백이 달라 실제 같은 몸 높이 비교는 제출물에서 따로 해요.</p><p><a href="FIDELITY.md">원본 충실도 기준</a> · <a href="STATUS.md">접수 현황</a></p><div class="grid">'''+''.join(tiles)+'</div></main></body></html>'
(HERE/'reference-board.html').write_text(board,encoding='utf-8')
print(json.dumps({'animals':len(rows),'base_jsons_received':sum(len(x['base_outputs']) for x in rows),'approved_for_expansion':result['approved_for_30_expansion_count'],'duplicate_owl':duplicate['same_file_content']},ensure_ascii=False))
