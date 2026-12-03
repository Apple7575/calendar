"""Pin the rejected six R1 files before any diagnostic render. No producer writes."""
from pathlib import Path
import hashlib,json
HERE=Path(__file__).resolve().parent
JUNE=Path('C:/Users/SSAFY/orca/projects/routine/team-reports/assets/rey-inbox/animals-11-june-review')
out=HERE/'evidence/ceo-recheck-r1';inputs=out/'inputs';inputs.mkdir(parents=True,exist_ok=True)
def sha(b):return hashlib.sha256(b).hexdigest()
docket=JUNE/'pilot6-verdicts-r1.json';data=json.loads(docket.read_text(encoding='utf-8-sig'));rows=[]
for r in data['decisions']:
 p=Path(r['snapshot']);raw=p.read_bytes();assert sha(raw)==r['sha256']
 target=inputs/(r['animal']+'-'+r['action']+'.json');target.write_bytes(raw)
 current=Path(r['file']);current_hash=sha(current.read_bytes()) if current.is_file() else None
 rows.append({'animal':r['animal'],'action':r['action'],'sha256':sha(raw),'bytes':len(raw),'snapshot':str(target),'june_r1_snapshot':str(p),'producer_current_file':str(current),'producer_current_sha256':current_hash,'current_matches_r1':current_hash==sha(raw),'visual_status':'CEO_REJECTED' if r['animal']=='alpaca' else 'RECHECK_REQUIRED','new_revision_not_covered':current_hash!=sha(raw)})
assert len(rows)==6
(out/'intake.json').write_text(json.dumps({'scope':'exact R1 six-file visual recheck, no approval of new revisions','june_docket':str(docket),'june_docket_sha256':sha(docket.read_bytes()),'files':rows,'native_iphone_verified':False},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps([{'animal':r['animal'],'action':r['action'],'sha':r['sha256'][:12],'current_matches':r['current_matches_r1']} for r in rows]))
