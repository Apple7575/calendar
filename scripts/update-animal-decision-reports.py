"""Apply the four CEO mapping decisions to reports, preserving old snapshots and assets."""
from pathlib import Path
import json,csv,re,html,hashlib,datetime

ROOT=Path(__file__).resolve().parent.parent
PORT=Path('C:/Users/SSAFY/Desktop/routine-portfolio/team-reports')
ORDERS=PORT/'orders';REVIEW=PORT/'review'
OUT=ORDERS/'theo-animal-decisions-20261112';OUT.mkdir(parents=True,exist_ok=True)
DOC=ROOT/'docs/black-cat-six-20261112';DOC.mkdir(parents=True,exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'))
decision=ORDERS/'animal-decisions-20261112.md';june=ORDERS/'june-c05-six-technical-20261112.json'
swaps={'look_back':'look_up','twirl':'front_limb_taps','roll_onto_back':'doze_front','chase_tail':'inspect_paw'}
original=['wave','cheer','walk','run','running_leap','jump','land','dance','twirl','tiptoe','reach_up','forward_stretch','sit','loaf','lie_down','roll_onto_back','rock_side_to_side','rub_eye','yawn','lick_paw','paw_to_cheek','scratch_ear','chase_tail','prepare_to_pounce','pounce','look_back','head_tilt','clap','blow_a_kiss','hug']
targets=[swaps.get(x,x) for x in original];assert len(set(targets))==30
matrix=REVIEW/'animals-13-action-matrix-20261112.html'
matrix_bytes=matrix.read_bytes();text=matrix_bytes.decode('utf-8-sig')
snapshots=[json.loads(html.unescape(body)) for body in re.findall(r'<details id="x-[^"]+">.*?<pre>(.*?)</pre></details>',text,re.S)]
assert len(snapshots)==164
manifest=read(ROOT/'assets/animals/runtime/manifest.json')
ids={'black_cat':'C05','dog':'C06','fox':'C07','owl':'C08','alpaca':'C09','ferret':'C10','turtle':'C11','deer':'C12','wolf':'C13','lion':'C14','koala':'C15','raccoon':'C16','elephant':'C17'}
owners={'black_cat':'Theo','dog':'Grace','owl':'Grace','turtle':'Grace','fox':'Rey','wolf':'Rey','elephant':'Rey','alpaca':'Nora','koala':'Nora','ferret':'Mason','raccoon':'Mason','deer':'Kai','lion':'Kai'}
by_key={(r['animal'],r['action']):r for r in snapshots}
technical={r['action']:r for r in read(june)['results']}
records=[]
for animal,character in ids.items():
 actions=next(x for x in manifest if x['id']==character)['actions']
 for i,(old,target) in enumerate(zip(original,targets),1):
  source=by_key.get((animal,target));valid=bool(source and Path(source['path']).is_file() and sha(Path(source['path']))==source['sha256'])
  slots=[slot for slot,clip in actions.items() if clip['slug']==target and not clip.get('hold_first_frame') and (not source or sha(ROOT/'assets/animals/runtime'/clip['json'])==source['sha256'])]
  row={'animal':animal,'owner':owners[animal],'pose':i,'row':(i-1)//5+1,'column':(i-1)%5+1,'original_action':old,'action':target,'replacement_authorized':old!=target,'source':source['path'] if source else '', 'sha256':source['sha256'] if valid else '', 'source_file_verified':valid,'source_basis':'REY_164_SNAPSHOT_CURRENT_SHA_RECHECK_ONLY', 'june_visual_pass':bool(valid and source.get('june_exact_sha_pass')),'diana_visual_pass':bool(valid and source.get('diana_exact_sha_pass')),'june_technical_pass':bool(animal=='black_cat' and target in technical and technical[target]['technical_verdict']=='PASS' and valid),'feature_registered_slots':'|'.join(slots),'build61_allowed':False,'native_iphone_verified':False,'status':'SOURCE_CANDIDATE_ONLY' if valid else 'MISSING_TARGET_SOURCE'}
  records.append(row)
assert len(records)==390
def csvwrite(p,rows):
 with p.open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
# Keep every replaced report as an unchanged historical file; never change artist files.
prior=OUT/'previous';prior.mkdir(exist_ok=True)
for name in ['animals-13-390-actions.csv','animals-13-action-map.md','animals-13-theo-progress.md']:
 p=REVIEW/name;q=prior/name
 if not q.exists():q.write_bytes(p.read_bytes())
csvwrite(REVIEW/'animals-13-390-actions.csv',records);csvwrite(DOC/'action-status-390.csv',records)
maprows=[{'pose':i,'original_action':old,'target_action':new,'decision_sha256':sha(decision)} for i,(old,new) in enumerate(zip(original,targets),1)]
csvwrite(OUT/'approved-action-map.csv',maprows)
mapping='# 대표님 확정 동작 목록 · 2026-11-12\n\n결정1에 따라 회전4칸만 대체하고 나머지26칸은 그대로예요. 제작자의 다른 대체 동작은 승인되지 않았어요. 원본/기존 앱 파일을 삭제하거나 변형하지 않았어요. 이 표의 pose는 표준30칸 번호이며 앱의 A슬롯 번호와 달라요.\n\n|칸|기존|확정 동작|\n|---:|---|---|\n'+''.join(f'|{i}|{old}|{new}|\n' for i,(old,new) in enumerate(zip(original,targets),1))+f'\n결정 SHA256: `{sha(decision)}`\n\nC05 chase_tail은 등록 제외예요. six 기술PASS는 June 정확 SHA만 적용하며 기술 확인을 새 시각최종 PASS로 표현하지 않아요. Nora rub_eye는 승인 어깨 기준점을 유지하고 R3 새 축을 채택하지 않아요. idle8 e62afb19와 C056 신규 등록 모두 빌드61/develop 병합 금지, 다음 빌드 재승인이 필요해요.\n'
(REVIEW/'animals-13-action-map.md').write_text(mapping,encoding='utf-8');(DOC/'approved-action-map.md').write_text(mapping,encoding='utf-8')
summary=[]
for animal in ids:
 items=[r for r in records if r['animal']==animal]
 summary.append({'animal':animal,'denominator':30,'snapshot_source_candidates':sum(r['source_file_verified'] for r in items),'june_visual_pass':sum(r['june_visual_pass'] for r in items),'diana_visual_pass':sum(r['diana_visual_pass'] for r in items),'june_technical_pass':sum(r['june_technical_pass'] for r in items),'feature_target_motion_registered':sum(bool(r['feature_registered_slots']) for r in items)})
assert sum(x['snapshot_source_candidates'] for x in summary)==128
csvwrite(OUT/'current-canonical-status.csv',summary)
latest=f'''# 대표님 결정 반영 현황 · 2026-11-12

결정 SHA `{sha(decision)}` / June 기술6 문서 SHA `{sha(june)}`예요.
회전4칸만 look_up/front_limb_taps/doze_front/inspect_paw로 대체했고 나머지26칸은 원래대로예요. 13×30=390칸을 갱신했어요. 원본은 보존했어요.

기존 Rey164행 스냅샷의 파일 SHA를 다시 확인한 결과 **새 표준30칸에 맞는 확인 후보는128개**예요. 이는 전체 최신 제작 스캔이나 시각 완료 수가 아닌 해당 스냅샷 최소치예요. 나머지36개(기존회전4 + 승인되지 않은 대체32)는 원본을 보존하되 이 완료 모수에서 제외해요. June/Diana 시각, June 기술, 앱 등록을 CSV에서 별도 열로 구분했어요.

별도 feature의 실제 고유 등록은 기존35개(기존29+정확C056)이고, 이 중 새 표준30칸에 맞는 등록은 **32개**예요(C0526+Nora6). 기존 C05 회전3의 연결은 정상 원본/등록 보존 범위로 남겼으며 새4대체의 제작 완료로 세지 않아요. develop/빌드61에는 이번 동물 변경을 반영하지 않아요. idle8 e62도 별도 보존이며 이 새 브랜치에 섞지 않았어요.

C056은 A61~A66의 새 독립 슬롯으로 연결해 기존A01~A60을 보존해요. 현재 호출은 기존 동작검수 화면에서 직접 선택하는 경로예요. 루틴/보상 이벤트를 임의로 새로 연결하지 않았어요. source scale/geometry/fit 변경0, native_iphone_verified:false예요.

현황: `animals-13-390-actions.csv`, 결정 매핑: `animals-13-action-map.md`, orders 인계: `theo-animal-decisions-20261112/`예요. 렌더/tsc/Jest는 별도 CPU 슬롯 전에는 시작하지 않아요.
'''
(REVIEW/'animals-13-theo-progress.md').write_text(latest+'\n\n<details><summary>이전 관측 이력</summary>\n\n'+(prior/'animals-13-theo-progress.md').read_text(encoding='utf-8-sig')+'\n</details>\n',encoding='utf-8')
(OUT/'STATUS.md').write_text(latest,encoding='utf-8')
data={'decision_sha256':sha(decision),'june_technical_sha256':sha(june),'snapshot_matrix_sha256':hashlib.sha256(matrix_bytes).hexdigest(),'branch':'feature/theo-black-cat-six-20261112','base':'8fa7e90da460b6356f10184ba2add16028ff2fc9','canonical_source_candidates_snapshot':128,'raw_candidates_snapshot':164,'build61_excluded':True,'develop_merge_authorized':False,'rows':summary}
(OUT/'decision-status.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:v for k,v in data.items() if k!='rows'},ensure_ascii=True))
