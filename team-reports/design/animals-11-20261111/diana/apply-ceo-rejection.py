"""Freeze expansion and preserve CEO rejection evidence. No producer writes."""
from pathlib import Path
from datetime import datetime,timezone
import json,hashlib
HERE=Path(__file__).resolve().parent
PORT=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports')
order=PORT/'orders/2026-11-11-animals-11.md';text=order.read_text(encoding='utf-8-sig')
heading='## 긴급 반려: 대표님 파일럿 실물 지적 — 연결 구조 재작업'
assert heading in text
section=text[text.index(heading):].split('\n## ',1)[0]
record=HERE/'representative/ceo-rejection-order.md'
record.write_text(('# CEO rejection policy snapshot\n\nSource: '+str(order)+'\n\n'+section).rstrip()+'\n',encoding='utf-8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
evidence=HERE/'evidence/ceo-recheck-r1/ceo';evidence.mkdir(parents=True,exist_ok=True)
images=[]
for p in sorted((PORT/'design/animals-11-20261111/ceo-rejection-r1').glob('issue-*.png')):
 target=evidence/p.name
 if not target.exists():target.write_bytes(p.read_bytes())
 images.append({'source':str(p),'snapshot':str(target),'sha256':sha(target)})
assert len(images)==4
policy={'status':'CEO_REJECTED_REWORK_PENDING','observed_at_utc':datetime.now(timezone.utc).isoformat(),'verified_by':'diana','evidence_path':str(record),'evidence_sha256':sha(record),'ceo_images':images,'nora_pilot_recheck_required':6,'mass_production_authorized':False,'same_rig_extension_authorized':False,'rework_order':['static_keyposes','all_display_frames','actual_continuous_playback'],'static_keypose_visual_gate_required':True,'black_cat':'preserve_normal_existing_assigned_work_only'}
(HERE/'representative/rejection-policy.json').write_text(json.dumps(policy,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
archive=HERE/'history/before-ceo-pilot-rejection';archive.mkdir(parents=True,exist_ok=True)
for animal in ['alpaca','koala']:
 p=HERE/'decisions'/(animal+'.json')
 if not (archive/p.name).exists():(archive/p.name).write_bytes(p.read_bytes())
 d=json.loads(p.read_text(encoding='utf-8'));d.update(status='CEO_REJECTED_PILOT_REWORK_PENDING',pilot_creation_authorized=False,pilot_visual_status='CEO_REJECTED' if animal=='alpaca' else 'RECHECK_REQUIRED',pilot_actions_reviewed_count=0,approved_for_30_expansion=False,production_authorized=False,mass_production_authorized=False,rework_keypose_preparation_allowed=True,rework_gate='static_keyposes_then_all_frames_then_actual_playback',rejection_policy=policy)
 p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Recorded CEO rejection; all same-rig expansion stopped. Basic assets and prior evidence retained.')
