"""Index already existing evidence only. No render/browser/artist writes."""
from pathlib import Path
import json,csv,hashlib
ROOT=Path(__file__).resolve().parent.parent
PORT=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports')
INBOX=Path('C:/Users/SSAFY/orca/projects/routine/team-reports/assets/rey-inbox')
THEO=INBOX/'animals-11/_theo-validation'
read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
pending=read(ROOT/'docs/animal-intake-20261112/pending-black-cat.json')['pending_black_cat']
render=Path(read(THEO/'latest.json')['run'])/'render.json'
reports=read(render)['reports']
june=INBOX/'animals-11-june-review'
existing=read(june/'renders/black_cat/render-evidence.json')['reports']
rows=[]
for item in pending:
 action=item['action'];source=Path(item['source']);digest=sha(source)
 assert digest==item['candidate_source_sha256']
 old=next(x for x in reports if x.get('animal')=='black_cat' and x.get('sha256')==digest)
 assert sha(Path(old['snapshot_file']))==digest
 directory=Path(old['evidence_directory']);assert directory.is_dir()
 jr=next(x for x in existing if x['sha256']==digest);assert sha(Path(jr['snapshot']))==digest
 jdir=Path(jr['snapshot']).parent
 row=dict(action=action,json_absolute_path=str(source),sha256=digest,bytes=source.stat().st_size,
  gif_status='NOT_HELD_IN_VERIFIED_EVIDENCE',phases_status='NO_NAMED_PHASES; KEYFRAMES_ONLY',all60_visual_status='NOT_HELD; GEOMETRY_SCAN_60_IS_NOT_60_PNG_OR_VISUAL_PASS',
  theo_keyframes=[str(directory/f'frame-{f}-{bg}.png') for bg in ['light','dark','transparent'] for f in old['sample_frames']],
  june_keyframes=[str(x) for x in sorted(jdir.glob('*.png'))],
  light_contact=str(directory/'contact-light.png'),dark_contact=str(directory/'contact-dark.png'),
  small_preview=str(directory/'web-96px.png'),geometry_frames=old['all_frames_geometry']['scanned_frames'],
  existing_june_verdict='EXISTING30_SAMPLED_OBSERVATION_ONLY; EXACT_FULL_MOTION_PASS_NOT_CONFIRMED',
  existing_diana_verdict='EXACT_FULL_MOTION_PASS_NOT_FOUND',
  june_observation_document=str(june/'black-cat-existing-30-review.md'),
  june_observation_sha256=sha(june/'black-cat-existing-30-review.md'),
  theo_render_evidence=str(render),theo_render_evidence_sha256=sha(render),june_render_evidence=str(june/'renders/black_cat/render-evidence.json'),
  ceo_scope='EXISTING_BLACK_CAT_ALL30_QUALITY_ACCEPTED; NOT_INDIVIDUAL_JUNE_DIANA_PASS',
  review_request='June first, then Diana same SHA; no new render without root CPU slot',new_rendered=False)
 assert all(Path(p).is_file() for p in row['theo_keyframes']+row['june_keyframes']+[row['light_contact'],row['dark_contact'],row['small_preview']])
 rows.append(row)
out=ROOT/'docs/animal-intake-20261112'
result=dict(scope='C05 original seven unregistered; existing C05 23 and Nora six remain active',rows=rows,new_render_count=0)
(out/'c05-seven-review-handoff.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
with (out/'c05-seven-review-handoff.csv').open('w',encoding='utf-8-sig',newline='') as f:
 writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader()
 for row in rows:writer.writerow({k:json.dumps(v,ensure_ascii=False) if isinstance(v,list) else v for k,v in row.items()})
delivery=PORT/'review/theo-c05-seven-20261112';delivery.mkdir(parents=True,exist_ok=True)
for name in ['c05-seven-review-handoff.json','c05-seven-review-handoff.csv']:(delivery/name).write_bytes((out/name).read_bytes())
print(json.dumps(dict(files=7,theo_verified_keyframes=sum(len(x['theo_keyframes']) for x in rows),june_verified_png=sum(len(x['june_keyframes']) for x in rows),new_render_count=0,delivery=str(delivery))))
