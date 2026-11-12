"""No-render intake report from Rey's actual matrix; never writes artist/runtime files."""
from pathlib import Path
from datetime import datetime, timezone
import json, html, re, hashlib, csv, subprocess, sys

ROOT=Path(__file__).resolve().parent.parent
PORT=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports')
matrix=Path(sys.argv[1]) if len(sys.argv)>1 else PORT/'review/animals-13-action-matrix-20261112.html'
digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'))
rows=[json.loads(html.unescape(body)) for body in re.findall(r'<details id="x-[^"]+">.*?<pre>(.*?)</pre></details>',matrix.read_text(encoding='utf-8-sig'),re.S)]
assert len(rows)==164
runtime=ROOT/'assets/animals/runtime'
manifest=read(runtime/'manifest.json');allow=read(runtime/'approved-motion-allowlist.json')['motions']
loader=(ROOT/'src/features/routine/animalAssets.ts').read_text(encoding='utf-8-sig')
pending=[];details=[]
for row in rows:
 file=Path(row['path']);actual=digest(file)
 assert actual==row['sha256'],f'Current source differs from matrix: {file}'
 data=read(file)
 name='C05' if row['animal']=='black_cat' else next((x['character'] for x in allow if x['animal']==row['animal']),None)
 registered=[]
 if name:
  character=next(x for x in manifest if x['id']==name)
  block=loader.split(name+':{',1)[1].split('\n},',1)[0]
  registered=[slot for slot,clip in character['actions'].items() if not clip.get('hold_first_frame') and clip['slug']==row['action'] and digest(runtime/clip['json'])==actual and f"{slot}:()=>require('../../../assets/animals/runtime/{clip['json']}')" in block]
 details.append(dict(animal=row['animal'],action=row['action'],sha256=actual,june_exact_pass=row['june_exact_sha_pass'],diana_exact_pass=row['diana_exact_sha_pass'],registered_slots='|'.join(registered)))
 if row['animal']!='black_cat' or registered:continue
 issues=[]
 def walk(value):
  if isinstance(value,list):
   for x in value:walk(x)
  if not isinstance(value,dict):return
  if value.get('ty')==2 or isinstance(value.get('x'),str) or value.get('ef') or value.get('masksProperties') or value.get('tt'):issues.append('unsupported vector feature')
  for x in value.values():walk(x)
 walk(data)
 assert data['w']==512 and data['h']==512 and data['fr']==30 and data['op']>data['ip'] and not data.get('assets') and not issues
 pending.append(dict(animal='black_cat',action=row['action'],source=str(file),approved_source_sha256=None,candidate_source_sha256=actual,bytes=file.stat().st_size,canvas=[512,512],fps=30,frames=data['op']-data['ip'],technical_status='PASS_STATIC_VECTOR_ONLY',visual_status='PENDING_EXACT_JUNE_DIANA_SCOPE',ceo_scope='EXISTING_30_QUALITY_ACCEPTED_BROAD_SCOPE',exact_motion_june_pass=row['june_exact_sha_pass'],exact_motion_diana_pass=row['diana_exact_sha_pass'],registered=False,activity_slot=None,rendered_this_audit=False,native_iphone_verified=False))
assert len(pending)==7
assert sum(bool(x['registered_slots']) for x in details)==29
assert sum(x['animal']!='black_cat' and x['june_exact_pass'] and x['diana_exact_pass'] for x in details)==6
out=ROOT/'docs/animal-intake-20261112';out.mkdir(parents=True,exist_ok=True)
base=next(x for x in rows if x['animal']=='black_cat' and x['action']=='wave')
result=dict(observed_at=datetime.now(timezone.utc).isoformat(),matrix=str(matrix),matrix_sha256=digest(matrix),base_commit='2a52c172d92b7c0bea2e1802fd849f821e175daf',black_cat_reference_source=base['path'],black_cat_reference_sha256=base['sha256'],black_cat_reference_approval_scope='LEGACY_CEO_QUALITY_ACCEPTED_NOT_INDIVIDUAL_JUNE_DIANA_MOTION_PASS',source_file_count=164,new_species_candidates=134,new_species_exact_dual_pass=6,current_unique_motion_registration=29,pending_black_cat=pending)
(out/'pending-black-cat.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
with (out/'action-connections.csv').open('w',encoding='utf-8-sig',newline='') as f:
 writer=csv.DictWriter(f,fieldnames=list(details[0]));writer.writeheader();writer.writerows(details)
print(json.dumps(dict(candidate_files=len(rows),new_species_candidates=134,new_exact_dual_pass=6,current_unique_motion_registration=29,pending_black_cat_static_pass=len(pending),pending_actions=[x['action'] for x in pending]),ensure_ascii=True))
