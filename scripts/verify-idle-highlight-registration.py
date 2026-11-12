"""Small static exact-registration receipt; no app startup, renderer, tsc or Jest."""
from pathlib import Path
import json,hashlib,subprocess,csv
ROOT=Path(__file__).resolve().parent.parent
RUNTIME=ROOT/'assets/animals/runtime'
read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
plan=read(ROOT/'docs/animal-intake-20261112/pending-idle-highlights.json')
final_path=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/design/animals-11-20261111/diana/idle-highlight-final-20261112/APP-IDLE-HIGHLIGHT-ALLOWLIST.json')
final=read(final_path)
manifest=read(RUNTIME/'manifest.json')
source=(ROOT/'src/features/routine/animalAssets.ts').read_text(encoding='utf-8-sig')
baseline=subprocess.check_output(['git','show','HEAD:src/features/routine/animalAssets.ts'],cwd=ROOT).decode('utf-8-sig')
old_manifest=json.loads(subprocess.check_output(['git','show','HEAD:assets/animals/runtime/manifest.json'],cwd=ROOT).decode('utf-8-sig'))
assert manifest[:5]==old_manifest[:5]
assert len(manifest)==17
receipts=[];normalized=source
for row in plan['rows']:
 character=next(x for x in manifest if x['id']==row['character']);clip=character['actions']['A01']
 assert clip['json']==row['runtime'] and clip['slug']=='idle' and clip['hold_first_frame'] is True
 assert clip['approved_source_sha256']==row['sha256']
 assert sha(RUNTIME/clip['json'])==row['sha256']==sha(Path(row['source_absolute']))
 assert sha(RUNTIME/row['prior_runtime'])==row['prior_sha256']
 assert sha(RUNTIME/'display-fit.json')==row['fit_file_sha256']
 decision=next(x for x in final['rows'] if x['animal']==row['animal'] and x['sha256']==row['sha256'])
 assert decision['status']=='PASS_BASE_HIGHLIGHT_IDLE_EXACT_SHA' and decision['allow_exact_idle_registration'] is True
 block=source.split(row['character']+':{',1)[1].split('\n},',1)[0]
 assert "A01:()=>require('../../../assets/animals/runtime/"+row['runtime']+"')" in block
 normalized=normalized.replace(row['runtime'],row['prior_runtime'])
 receipts.append(dict(character=row['character'],animal=row['animal'],slot='A01',action='idle',sha256=row['sha256'],runtime=clip['json'],source=row['source'],diana=decision['status'],old_runtime_preserved=True,fit_unchanged=True))
def loaders(value):return value.split('const loaders:',1)[1].split('export const hasAnimalAction',1)[0]
assert loaders(normalized)==loaders(baseline),'Loader order/body changed beyond eight idle require paths'
for name in ['animalPresentation.ts','animalCast.ts','AnimalMascot.tsx','BoriAnimation.tsx']:
 assert subprocess.check_output(['git','show','HEAD:src/features/routine/'+name],cwd=ROOT).replace(b'\r\n',b'\n')==(ROOT/'src/features/routine'/name).read_bytes().replace(b'\r\n',b'\n')
unique={c['id']:{clip['slug'] for clip in c['actions'].values() if clip['slug'] not in ['idle','read_book'] and not clip.get('hold_first_frame')} for c in manifest[4:]}
assert sum(map(len,unique.values()))==29
out=ROOT/'docs/animal-intake-20261112'
result=dict(registration_scope='own feature worktree only; not integrated/deployed/runtime visual PASS',base_head='2a52c172d92b7c0bea2e1802fd849f821e175daf',diana_document=str(final_path),diana_document_sha256=sha(final_path),idle_replacements=8,new_unique_motions=0,registered_unique_motion_counts={k:len(v) for k,v in unique.items()},registered_unique_motion_total=29,loader_order_and_lazy_require_body_preserved=True,startup_eager_lottie_imports_added=0,native_iphone_verified=False,rows=receipts)
(out/'idle-registration-result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
with (out/'idle-registration-result.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.DictWriter(f,fieldnames=list(receipts[0]));w.writeheader();w.writerows(receipts)
(out/'diana-idle-final-snapshot.json').write_bytes(final_path.read_bytes())
print(json.dumps({k:v for k,v in result.items() if k!='rows'},ensure_ascii=True))
