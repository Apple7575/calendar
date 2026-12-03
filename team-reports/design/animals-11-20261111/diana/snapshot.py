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
rejection=read_json(HERE/'representative/rejection-policy.json') if (HERE/'representative/rejection-policy.json').is_file() else {}
rejection_source=Path(rejection.get('evidence_path') or '__missing__')
rework_hold=(rejection.get('status')=='CEO_REJECTED_REWORK_PENDING' and rejection_source.is_file() and sha(rejection_source)==rejection.get('evidence_sha256'))
if rework_hold:pilot_scope_valid=False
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
    if rework_hold and animal!='black_cat':
        approved=False
        status='CEO_REJECTED_REWORK_PENDING' if animal in ['alpaca','koala'] else 'same_rig_extension_on_hold'
    rows.append({'animal':animal,'owner':owner,'reference':source,'base_outputs':candidates,'base_layout_contract_met':layout_met,'manifest_present':(folder/'manifest.json').is_file(),'internal_review_status':internal_status,'status':status,'requires_representative_approval':animal!='black_cat' and not quality_approved and not pilot_authorized,'representative_quality_approved':quality_approved,'representative_approval':'approved_exact_animal' if approved else ('existing_quality_accepted' if animal=='black_cat' else ('base_quality_and_pilot_scope_only' if quality_approved and pilot_authorized else ('pilot_scope_only_base_quality_not_claimed' if pilot_authorized else ('approved_quality_eye_condition_pending' if quality_approved else 'pending')))),'highlight_final_passed':highlight_ready,'pilot_creation_authorized':pilot_authorized,'pilot_max_actions':3 if pilot_authorized else 0,'pilot_allowed_actions':pilot_policy.get('allowed_actions',[]) if pilot_authorized else [],'pilot_final_review_status':'CEO_REJECTED_REWORK_PENDING' if rework_hold and animal in ['alpaca','koala'] else 'not_reviewed','rework_keypose_preparation_allowed':rework_hold and animal in ['alpaca','koala'],'same_rig_extension_stopped':rework_hold and animal!='black_cat','approved_for_30_expansion':approved,'production_authorized':approved,'mass_production_authorized':approved,'existing_assigned_scope_work_allowed':animal=='black_cat','decision_path':str(decision_path) if decision else None,'native_iphone_verified':False})
duplicate={'owl':sha(REFS/'owl.png'),'owl_duplicate':sha(REFS/'owl-duplicate.png')}
duplicate['same_file_content']=duplicate['owl']==duplicate['owl_duplicate']
result={'observed_at_utc':datetime.now(timezone.utc).isoformat(),'scope':'Latest instruction: max3 pilots per assigned animal, Nora6 priority. Mass30 on hold; black cat existing assigned scope only. Pilot scope permission is not visual acceptance.','contract':item(PORTFOLIO/'orders/contract.md'),'instruction':item(PORTFOLIO/'orders/2026-11-11-animals-11.md'),'pilot_policy':pilot_policy,'expected_animals':13,'expected_action_mappings':390,'duplicate_reference':duplicate,'internal_base_passed_count':sum(x['internal_review_status']=='passed' for x in rows),'highlight_final_passed_count':sum(x['highlight_final_passed'] for x in rows),'nora_pilot_final_passed_count':0,'approved_for_30_expansion_count':sum(x['approved_for_30_expansion'] for x in rows),'animals':rows,'native_iphone_verified':False}
if rework_hold:
    result['scope']='CEO rejection: six pilots require rework. Static keyposes first, then June and Diana visual review before new transitions. Mass30 and same-rig expansion stopped. Black cat existing assigned scope only.'
    result['active_rejection_policy']=rejection
static_file=HERE/'R3-STATIC-VERDICTS.json'
if static_file.is_file():
    st=read_json(static_file)
    static_valid=st.get('verified_by')=='diana' and st.get('static_pass_count')==12 and len(st.get('rows',[]))==12 and all(Path(x['snapshot']).is_file() and sha(Path(x['snapshot']))==x['sha256'] and x.get('diana')=='PASS_STATIC' for x in st.get('rows',[]))
    if static_valid:
        result['r3_static_final_pass_count']=12
        result['r3_static_verdict_sha256']=sha(static_file)
        for row in rows:
            if row['animal'] in ['alpaca','koala']:
                row['r3_static_final_status']='PASS_STATIC'
                row['rework_transition_creation_authorized']=True
                row['rework_transition_allowed_actions']=['wave','lie_down','look_back']
                row['status']='R3_STATIC_PASSED_SIX_TRANSITION_REWORK_ONLY'
        result['scope']='R3 static12 passed. Nora existing six pilot transition rework only; animation0/6 remains rejected pending review. Mass30 and same-rig extension to other animals stopped. Black cat existing assigned scope only.'
current_policy=read_json(HERE/'representative/current-production-policy.json') if (HERE/'representative/current-production-policy.json').is_file() else {}
current_source=Path(current_policy.get('evidence_path') or '__missing__')
independent_production=(current_policy.get('status')=='ALL_BASE_APPROVED_INDEPENDENT_PILOTS' and current_policy.get('verified_by')=='diana' and current_source.is_file() and sha(current_source)==current_policy.get('evidence_sha256'))
if independent_production:
    result['historical_rejection_policy']=result.pop('active_rejection_policy',None)
    result['active_production_policy']=current_policy
    result['scope']='All13 base quality CEO approved. Each owner independently creates three pilots. Each species expands to total30 after three June+Diana visual passes; no CEO reapproval. Reject specific defective actions only. Elephant mouth correction is local to elephant.'
    result['blanket_hold']=False
    result['base_quality_approved_count']=13
    for row in rows:
        a=row['animal']
        row.update(representative_quality_approved=True,requires_representative_approval=False,representative_approval='all_base_quality_approved',same_rig_extension_stopped=False,production_blocked_by_other_animals=False)
        if a!='black_cat':
            row.update(pilot_creation_authorized=True,pilot_max_actions=3,pilot_allowed_actions=['wave','lie_down','look_back'],status='INDEPENDENT_PILOT_PRODUCTION_AUTHORIZED',expansion_condition='three exact-hash June+Diana motion visual passes for this species',base_correction_required='mouth below trunk on face' if a=='elephant' else None)
        else:row['status']='EXISTING_ASSIGNED_WORK_CONTINUES'
    motion_passes=[]
    for verdict_file in (HERE/'motion-decisions').glob('*.json'):
        v=read_json(verdict_file)
        source=Path(v.get('snapshot') or '__missing__');june_path=Path(v.get('june_evidence_path') or '__missing__')
        if v.get('diana')=='PASS_VISUAL' and v.get('june')=='PASS_VISUAL' and source.is_file() and sha(source)==v.get('sha256') and june_path.is_file() and sha(june_path)==v.get('june_evidence_sha256'):
            motion_passes.append(v)
    rotation_policy=read_json(HERE/'representative/rotation-policy.json') if (HERE/'representative/rotation-policy.json').is_file() else {}
    rotation_source=Path(rotation_policy.get('evidence_path') or '__missing__')
    rotation_stopped=rotation_policy.get('status')=='CEO_REJECTED_SAME_ROTATION_APPROACH_STOPPED' and rotation_source.is_file() and sha(rotation_source)==rotation_policy.get('evidence_sha256')
    if rotation_stopped:
        motion_passes=[v for v in motion_passes if v['action']!='look_back']
        result['rotation_policy']=rotation_policy
    result['motion_final_passes']=motion_passes
    result['motion_final_passed_count']=len(motion_passes)
    for row in rows:
        passed={v['action'] for v in motion_passes if v['animal']==row['animal']}
        row['pilot_final_passed_actions']=sorted(passed)
        row['non_turning_motion_final_passed_count']=len(passed-{'look_back'})
        row['app_eligible_actions']=sorted(passed)
        if rotation_stopped:
            row['same_approach_rotation_production_authorized']=False
            row['look_back_visual_status']='CEO_REJECTED' if row['animal'] in ['alpaca','koala'] else 'same_approach_stopped'
            row['pilot_allowed_actions']=['wave','lie_down'] if row['animal']!='black_cat' else []
            row['normal_non_turning_production_authorized']=True
            row['rework_transition_allowed_actions']=['wave','lie_down']
        row['pilot_final_passed_count']=len(passed & {'wave','lie_down','look_back'})
        expanded={'wave','lie_down','look_back'}.issubset(passed)
        row.update(approved_for_30_expansion=expanded,production_authorized=expanded,mass_production_authorized=expanded)
        if row['animal']!='black_cat':row['pilot_final_review_status']='three_passed_expand_total30' if expanded else f"{row['pilot_final_passed_count']}_of_3_passed_others_independent"
    result['nora_pilot_final_passed_count']=sum(r['pilot_final_passed_count'] for r in rows if r['animal'] in ['alpaca','koala'])
    result['approved_for_30_expansion_count']=sum(x['approved_for_30_expansion'] for x in rows)
(HERE/'intake-status.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
md=['# Diana 기본형·파일럿 검수 현황','',f"관측 시각 UTC: {result['observed_at_utc']}",'','**최신: 알파카·코알라 하이라이트 최종 확인 통과, 각 wave/lie_down/look_back 3개 파일럿만 우선 진행해요. 다른 담당 동물도 최대3개 착수 범위이며 Nora6개가 우선이에요. 전 종30개 양산은 보류해요. 파일럿 실물 최종 통과는 아직0/6이에요.**','', '| 동물 | 담당 | 기본형 JSON | 내부 검수 | 현재 허용 범위/검수 |','|---|---|---:|---|---|']
for r in rows:md.append(f"| {r['animal']} | {r['owner']} | {len(r['base_outputs'])} | {r['internal_review_status']} | {'기존 맡은 작업만 허용' if r['animal']=='black_cat' else ('하이라이트 최종통과 · 파일럿3개만 / 양산보류' if r['highlight_final_passed'] else ('최대3개 파일럿 착수 범위 · 품질 미통과 / 양산보류' if r['pilot_creation_authorized'] else '새 진행 승인 대기'))} |")
md+=['','원본 부엉이 중복 SHA256 일치: '+str(duplicate['same_file_content']),'','black_cat의 0은 신규 base 폴더 수예요. 기존 R2 30동작은 별도 원본 폴더에 보존돼 있고 제작 미완성 0개라는 뜻이 아니에요. Theo가 기존/신규 390개 대응을 따로 집계해요.','', '기본형 없는 상태를 반려나 실패로 세지 않아요. June 1차 문서와 동일 출력 해시를 받은 뒤 직접 판단해요. `FIDELITY.md`가 종별 기준이에요. `native_iphone_verified:false`예요.']
if rework_hold:md[4]='**긴급 최신: 대표님 파일럿 반려. 두 종6개 재검사·연결 구조 재작업, 신규30양산/동일리깅확장 중단. 정적 키포즈→전프레임전이→실제연속재생 순서로 다시 시각 판정해요. 이전 하이라이트/기술 PASS는 파일럿 시각 통과가 아니에요. 검은고양이 기존 정상 작업은 보존해요.**'
if rework_hold:
    md=[s.replace('하이라이트 최종통과 · 파일럿3개만 / 양산보류','하이라이트 이력 보존 · 파일럿 반려/정적 재작업').replace('새 진행 승인 대기','동일리깅 확장 중지 · 기본형 보존') for s in md]
if result.get('r3_static_final_pass_count')==12:
    md.insert(4,'**R3 최신: June 동일SHA로 Diana 정적12/12 최종통과예요. 두 종 기존6개 수정 전이만 진행 가능하며 동작통과0/6·30양산중지는 유지해요. [결과](R3-STATIC-RESULT.md)**')
if independent_production:
    md=['# Diana 최신 제작·검수 현황','',f"관측 UTC: {result['observed_at_utc']}",'','**대표님13종 기본형 승인. 포괄HOLD·기본형재승인대기 해제, 모든 담당 독립3파일럿 제작 가능해요. 종별3동작 June→Diana 시각통과 시 해당종 총30범위로 확장해요. 특정결함만 반려하며 다른정상동작은 계속해요.**','','코끼리만 입을 코아래 얼굴로 수정해요. 코끝 부착/코 관통 금지, 전후 같은프레임 확인이 필요해요. 검은고양이 기존30개는 보존·활용해요.','','|동물|담당|제작 허용|30확장|','|---|---|---|---|']
    for row in rows:md.append(f"|{row['animal']}|{row['owner']}|{'기존 맡은 작업' if row['animal']=='black_cat' else '독립 wave/lie_down/look_back 제작·결함수정'}|{'종별3개 시각통과 조건 충족' if row['approved_for_30_expansion'] else '종별3개 시각통과 뒤 진행'}|")
    md+=['','|동물|최종 파일럿 동작 통과|','|---|---|']
    for row in rows:md.append(f"|{row['animal']}|{', '.join(row.get('pilot_final_passed_actions',[])) or '미판정'} · 비회전 {row.get('non_turning_motion_final_passed_count',0)}개 통과|")
    if result.get('rotation_policy'):
        md.insert(4,'**최신: look_back R4/R5 대표님반려·동일접근회전중단, 정상비회전제작계속. 통과motion부터 앱연결가능하며 다른종/전체30대기없어요. [연결허용6개](APP-MOTION-ALLOWLIST.json) · [lie_down/cheer최종](R5-CHEER-RESULT.md)**')
    md+=['','정적12/12 통과와 기존결함 반려 이력은 보존해요. 동작별 새SHA·전프레임·실제연속재생을 June1차 뒤 즉시 최종판정해요. 기술PASS를 시각PASS로 세지 않아요. native_iphone_verified:false예요.']
(HERE/'STATUS.md').write_text('\n'.join(md)+'\n',encoding='utf-8')
# Original files are displayed, not redrawn. Full PNG bytes stay unchanged.
tiles=[]
for r in rows:
    a=r['animal']
    png=REFS/(a+'.png') if a not in ['dog','black_cat'] else ASSETS/('dog-lottie' if a=='dog' else 'black-cat-lottie')/'frames-review-r2'/(a+'_wave-light-0.png')
    if not png.is_file():continue
    uri='data:image/png;base64,'+base64.b64encode(png.read_bytes()).decode()
    tiles.append(f'<article><h2>{a} · {r["owner"]}</h2><img class="full" src="{uri}" alt="{a} 원본 또는 기존 R2 기준"><div class="sizes"><figure><img src="{uri}" width="96" height="96" alt="96px 참고"><figcaption>96 CSS px</figcaption></figure><figure><img src="{uri}" width="64" height="64" alt="64px 참고"><figcaption>64 CSS px</figcaption></figure></div><p>{html.escape(r["status"])}</p></article>')
board='''<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Diana · 13종 원본 기준표</title><style>*{box-sizing:border-box}body{margin:0;background:#08090a;color:#f7f8f8;font:16px/1.6 system-ui}main{max-width:1200px;margin:auto;padding:24px}h1{font-size:26px}h2{font-size:18px}p{color:#b4bac2}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}.full{width:100%;height:auto;display:block}.sizes{display:flex;gap:20px;align-items:start}figure{margin:12px 0}figure img{display:block}figcaption{font-size:13px}a{color:#a9c3ff;display:inline-flex;align-items:center;min-height:44px}a:focus-visible{outline:3px solid #6b95ff}@media(max-width:850px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:500px){.grid{grid-template-columns:1fr}main{padding:16px}}</style></head><body><main><h1>13종 원본 기준표</h1><p>제공 원본11종과 기존 dog/black_cat R2 기준 프레임이에요. 캐릭터를 새로 그리거나 원본을 변경하지 않았어요. 이 보드는 출력 후보 비교·시각 승인·실기기 증거가 아니에요. 원본의 배경 여백이 달라 실제 같은 몸 높이 비교는 제출물에서 따로 해요.</p><p><a href="FIDELITY.md">원본 충실도 기준</a> · <a href="STATUS.md">접수 현황</a></p><div class="grid">'''+''.join(tiles)+'</div></main></body></html>'
(HERE/'reference-board.html').write_text(board,encoding='utf-8')
print(json.dumps({'animals':len(rows),'base_jsons_received':sum(len(x['base_outputs']) for x in rows),'approved_for_expansion':result['approved_for_30_expansion_count'],'duplicate_owl':duplicate['same_file_content']},ensure_ascii=False))
