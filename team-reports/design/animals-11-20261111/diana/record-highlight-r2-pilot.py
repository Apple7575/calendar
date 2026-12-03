"""Record inspected R2 hashes and the latest max-three pilot scope. Never grants 30."""
raise SystemExit('Historical pilot grant retired after CEO visual rejection. Rework requires static-keypose visual review first.')
from pathlib import Path
from datetime import datetime,timezone
import hashlib,json
HERE=Path(__file__).resolve().parent
ASSETS=Path('C:/Users/SSAFY/orca/projects/routine/team-reports/assets/rey-inbox')
order=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/orders/2026-11-11-animals-11.md')
text=order.read_text(encoding='utf-8-sig');heading='## 최신 대표님 지시: 알파카·코알라 각 3동작 파일럿 우선'
assert heading in text
source=HERE/'representative/pilot-only-order.md'
section=text[text.index(heading):].split('\n## ',1)[0]
source.write_text(('# 최신 파일럿 범위 근거\n\n출처: '+str(order)+'\n\n'+section).rstrip()+'\n',encoding='utf-8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
animals=['fox','owl','alpaca','ferret','turtle','deer','wolf','lion','koala','raccoon','elephant','dog']
policy={'status':'representative_authorized_pilot_scope','verified_by':'diana','animals':animals,'max_actions_per_animal':3,'allowed_actions':['wave','lie_down','look_back'],'priority':['alpaca','koala'],'evidence_path':str(source),'evidence_sha256':sha(source),'mass_production_authorized':False,'black_cat':'existing_assigned_scope_only'}
(HERE/'representative/pilot-policy.json').write_text(json.dumps(policy,ensure_ascii=False,indent=2),encoding='utf-8')
evidence=HERE/'evidence/nora-highlight-r2'
browser=json.loads((evidence/'browser-evidence.json').read_text());geometry=json.loads((evidence/'highlight-geometry-check.json').read_text())
assert browser['all_passed'] and geometry['passed'] and len(browser['assets'])==4
june=ASSETS/'animals-11-june-review/nora-highlight-r2-pass.md'
assert sha(june)==browser['june']['sha256']
(evidence/'june-nora-highlight-r2-pass.md').write_bytes(june.read_bytes())
for animal in ['alpaca','koala']:
 p=HERE/'decisions'/(animal+'.json');d=json.loads(p.read_text(encoding='utf-8'))
 current={Path(r['file']).name:r['sha256'] for r in browser['assets'] if r['animal']==animal}
 assert len(current)==2
 for f,h in current.items():assert sha(ASSETS/'animals-11'/animal/'base'/f)==h and h in june.read_text(encoding='utf-8')
 baseline=d['highlight_review']['baseline_sha256']
 d.update(status='highlight_passed_pilot_3_only_mass_production_on_hold',reviewed_at_utc=datetime.now(timezone.utc).isoformat(),internal_review_status='passed',output_sha256=current,june={'status':'passed','evidence_path':str(evidence/'june-nora-highlight-r2-pass.md'),'evidence_sha256':sha(evidence/'june-nora-highlight-r2-pass.md'),'original_path':str(june),'original_sha256':sha(june),'reviewed_output_sha256':current},highlight_review={'status':'passed','baseline_sha256':baseline,'reviewed_output_sha256':current,'production_gate_passed':True,'scope':'eye_highlight_base_check_only'},pilot_approval=policy,pilot_creation_authorized=True,pilot_actions_reviewed_count=0,approved_for_30_expansion=False,production_authorized=False,mass_production_authorized=False,visual_evidence=['NORA-HIGHLIGHT-R2.md','evidence/nora-highlight-r2/browser-evidence.json','evidence/nora-highlight-r2/highlight-geometry-check.json'],actions_30_approved=False,native_iphone_verified=False)
 p.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8')
print('R2 highlight final checks passed for two animals. Pilot scope max3; mass30 permission remains 0.')
