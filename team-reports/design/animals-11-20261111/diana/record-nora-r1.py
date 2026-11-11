"""Historical recorder, retired after the representative approval gate changed."""
raise SystemExit('Retired: internal review cannot authorize production. Use the current representative-review workflow.')
from pathlib import Path
from datetime import datetime,timezone
import hashlib,json
HERE=Path(__file__).resolve().parent
ASSETS=Path('C:/Users/SSAFY/orca/projects/routine/team-reports/assets/rey-inbox')
PORTFOLIO=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports')
expected={
 'alpaca':{'alpaca_idle.json':'18aaa85b9d6f32dec565bc452fcfbbf700a9b9ebac3cef2dad6ba6c05a3bffda','alpaca_wave.json':'6478723d1d795f998bffcd4cf45d3cbf2499b82af6032789117337f6a4a6012d'},
 'koala':{'koala_idle.json':'d116c058b2b7d70b3860c1dbbda4796234f014098e64942f8b44b9fa031c8c27','koala_wave.json':'71be5018f38113212845707d733968b35a552c401c165dea4e953842a7c616de'}}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
evidence=HERE/'evidence/nora-base-r1'
june=ASSETS/'animals-11-june-review/nora-base-r1.md'
browser=json.loads((evidence/'browser-evidence.json').read_text())
assert browser['all_passed'] and len(browser['assets'])==4
assert sha(june)==browser['june']['sha256'],'June evidence changed: re-read before recording.'
latest=json.loads((ASSETS/'animals-11/_theo-validation/latest.json').read_text())
theo_path=Path(latest['run'])/'acceptance.json'
theo=json.loads(theo_path.read_text())
selected=[]
for a,files in expected.items():
 for f,h in files.items():
  assert sha(ASSETS/'animals-11'/a/'base'/f)==h
  assert h in june.read_text(encoding='utf-8')
  r=next(r for r in theo['records'] if r.get('animal')==a and r.get('role')=='delivery' and r.get('sha256')==h)
  assert r['technical_pass'] and r['source_still_matches_now']
  selected.append({k:r.get(k) for k in ['animal','file','sha256','technical_pass','failed_checks','manifest_match','all_frames_geometry','loop_comparison','continuous_playback_pass']})
(evidence/'june-nora-base-r1.md').write_bytes(june.read_bytes())
(evidence/'theo-nora-base.json').write_text(json.dumps({'path':str(theo_path),'sha256':sha(theo_path),'records':selected},ensure_ascii=False,indent=2),encoding='utf-8')
decisions=HERE/'decisions';decisions.mkdir(exist_ok=True)
for animal,files in expected.items():
 ref=PORTFOLIO/'design/animals-11-20261111/references'/(animal+'.png')
 adaptations=[{'id':'14','slug':'loaf','concept_approved':True,'rendered_action_approved':False,'plan':'fold forelegs and crouch' if animal=='alpaca' else 'sit and bring forepaws together'}, {'id':'20','slug':'lick_paw','concept_approved':True,'rendered_action_approved':False,'plan':'inspect foreleg fur' if animal=='alpaca' else 'gently groom forepaws'}, {'id':'23','slug':'chase_tail','concept_approved':True,'rendered_action_approved':False,'plan':'turn body and gaze toward short tail; distinguish from head-only look_back; do not add a long tail'}]
 d={'animal':animal,'reviewer':'diana','reviewed_at_utc':datetime.now(timezone.utc).isoformat(),'status':'base_approved_for_expansion','scope':'exact_hash_base_only','reference_sha256':{ref.name:sha(ref)},'output_sha256':files,'contract_revision':'v1.1','contract_sha256':sha(PORTFOLIO/'orders/contract.md'),'june':{'status':'passed','evidence_path':str(evidence/'june-nora-base-r1.md'),'evidence_sha256':sha(evidence/'june-nora-base-r1.md'),'original_path':str(june),'original_sha256':sha(june),'reviewed_output_sha256':files},'visual_evidence':['NORA-BASE-R1.md','evidence/nora-base-r1/browser-evidence.json','evidence/nora-base-r1/theo-nora-base.json'],'identity_checks':{'species_features_preserved':True,'proportions_accepted_as_vector_approximation':True,'flat_shading_simplification_accepted':True,'sampled_open_closed_eyes_and_wave_readable':True,'web_64_96px_samples_accepted':True},'anatomical_substitutions':adaptations,'size_target_exceptions':[],'approved_for_30_expansion':True,'actions_30_approved':False,'native_iphone_verified':False,'limitations':['Human inspection sampled frames; full-frame technical evidence is separate.','New 30-action files have not been rendered or reviewed.','No native iPhone test.']}
 (decisions/(animal+'.json')).write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8')
print('Recorded Diana R1 base approvals: alpaca, koala. 30-action artifacts remain unapproved.')
