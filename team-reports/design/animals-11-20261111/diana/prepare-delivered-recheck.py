"""Pin the earlier delivered data matching the CEO's six-panel rejection images."""
from pathlib import Path
import hashlib,json
HERE=Path(__file__).resolve().parent
source=Path('C:/Users/SSAFY/orca/projects/routine/team-reports/assets/rey-inbox/animals-11/_ethan-preview/pilot-runs/2026-11-11T02-39-40-216Z')
out=HERE/'evidence/ceo-delivered-r1';inputs=out/'inputs';inputs.mkdir(parents=True,exist_ok=True)
rows=[]
for animal in ['alpaca','koala']:
 for action in ['wave','lie_down','look_back']:
  stem=animal+'_'+action;raw=(source/stem/'source.json').read_bytes();metadata=json.loads((source/stem/'render.json').read_text());snapshot=inputs/(animal+'-'+action+'.json');snapshot.write_bytes(raw)
  later=HERE/'evidence/ceo-recheck-r1/inputs'/(animal+'-'+action+'.json')
  rows.append({'animal':animal,'action':action,'sha256':hashlib.sha256(raw).hexdigest(),'snapshot':str(snapshot),'earlier_render_metadata_source_sha256':metadata['sourceSha256'],'snapshot_encoding_note':'Earlier source.json is JSON.stringify output; its byte hash differs from original source bytes. Compare parsed data, not raw formatting.','parsed_data_equals_June_R1':json.loads(raw)==json.loads(later.read_bytes()),'earlier_render_directory':str(source/stem)})
(out/'intake.json').write_text(json.dumps({'scope':'earlier delivered six-action data, matches six-panel keyframes 0/12/24/35/47/59','files':rows,'native_iphone_verified':False},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Pinned earlier delivered6; four changed inputs and two unchanged wave data compared with later June R1.')
