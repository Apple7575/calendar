"""Withdraw prior internal expansion permission; preserve all evidence and assets."""
raise SystemExit('Historical gate update retired: alpaca/koala now have representative approval with an eye-highlight condition.')
from pathlib import Path
from datetime import datetime,timezone
import json,hashlib
HERE=Path(__file__).resolve().parent
ORDER=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/orders/2026-11-11-animals-11.md')
assert '최우선: 대표님 기본 상태 확인 후 동작 제작' in ORDER.read_text(encoding='utf-8-sig')
archive=HERE/'history/before-representative-gate';archive.mkdir(parents=True,exist_ok=True)
for animal in ['alpaca','koala']:
 p=HERE/'decisions'/(animal+'.json')
 raw=p.read_bytes();old=archive/p.name
 if not old.exists():old.write_bytes(raw)
 d=json.loads(raw)
 d.update(status='internal_base_passed_awaiting_representative',internal_review_status='passed',scope='internal_base_quality_only_no_production_permission',approved_for_30_expansion=False,production_authorized=False,representative_approval={'status':'pending','animal':animal,'evidence_path':None,'evidence_sha256':None,'verified_by':None},policy_update={'at_utc':datetime.now(timezone.utc).isoformat(),'source':str(ORDER),'source_sha256':hashlib.sha256(ORDER.read_bytes()).hexdigest(),'previous_internal_expansion_permission':'superseded_by_representative_approval_required','preserve_existing_idle_wave':True,'new_expansion_must_stop':True})
 for adaptation in d.get('anatomical_substitutions',[]):
  adaptation['internal_concept_review_passed']=adaptation.get('concept_approved',False)
  adaptation['concept_approved']=False
  adaptation['implementation_authorized']=False
  adaptation['representative_approval_required']=True
 p.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8')
print('alpaca/koala internal review retained; production permission withdrawn; representative approval pending.')
