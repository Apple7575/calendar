"""Record the representative's two-animal approval; do not authorize production yet."""
raise SystemExit('Historical condition recorder retired: R2 passed and latest scope is max-three pilots, mass30 on hold.')
from pathlib import Path
from datetime import datetime,timezone
import json,hashlib
HERE=Path(__file__).resolve().parent
order=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/orders/2026-11-11-animals-11.md')
text=order.read_text(encoding='utf-8-sig')
heading='## 대표님 승인: 알파카·코알라 기본형 + 눈 하이라이트'
assert heading in text
section=text[text.index(heading):].split('\n## ',1)[0]
record=HERE/'representative/alpaca-koala-eye-condition.md';record.parent.mkdir(exist_ok=True)
record.write_text(('# 대표님 승인 근거 스냅샷\n\n출처: '+str(order)+'\n\n'+section).rstrip()+'\n',encoding='utf-8')
archive=HERE/'history/before-eye-condition';archive.mkdir(parents=True,exist_ok=True)
for animal in ['alpaca','koala']:
 p=HERE/'decisions'/(animal+'.json');raw=p.read_bytes()
 if not (archive/p.name).exists():(archive/p.name).write_bytes(raw)
 d=json.loads(raw)
 d.update(status='representative_quality_approved_awaiting_eye_highlight_review',scope='representative_approved_base_quality_eye_highlight_condition_pending',approved_for_30_expansion=False,production_authorized=False,representative_approval={'status':'approved_with_conditions','animal':animal,'quality_approved':True,'requires_repeat_representative_approval':False,'verified_by':'diana','evidence_path':str(record),'evidence_sha256':hashlib.sha256(record.read_bytes()).hexdigest(),'condition':'Nora eye highlight revision then June first review then Diana final eye highlight review'},highlight_review={'status':'awaiting_nora_revision_then_june_then_diana','baseline_sha256':d['output_sha256'],'reviewed_output_sha256':{},'production_gate_passed':False},policy_update={'at_utc':datetime.now(timezone.utc).isoformat(),'source':str(order),'source_sha256':hashlib.sha256(order.read_bytes()).hexdigest(),'new_expansion_until_highlight_review':'not_authorized','scope_only':['alpaca','koala']})
 p.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8')
print('Representative quality approved for alpaca/koala only. Eye-highlight condition pending; production permission remains 0.')
