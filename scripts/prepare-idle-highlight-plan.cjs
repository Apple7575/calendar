// Read-only artist inspection; only a pending plan is written. No runtime/loader changes.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),runtime=path.join(root,'assets/animals/runtime');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const juneFile=process.argv[2],sourceRoot=process.argv[3];
if(!juneFile||!sourceRoot)throw Error('Pass June idle-priority-stage02.json and artist source root');
const june=read(juneFile),provenance=read(path.join(runtime,'approved-friends-provenance.json'));
const manifest=read(path.join(runtime,'manifest.json')),baseAllowlist=read(path.join(runtime,'approved-base-allowlist.json'));
const allowed=new Set(['fox','wolf','elephant','owl','turtle','dog','ferret','raccoon']);
const rows=june.rows.filter(row=>allowed.has(row.animal)&&row.june==='PASS_BASE_HIGHLIGHT').map(row=>{
 assert.equal(row.source_scale_changed,false);assert.equal(row.action,'idle');
 assert.equal(sha(row.maker_json_path),row.sha256);assert.equal(sha(row.json_path),row.sha256);
 const old=provenance.files.find(item=>item.animal===row.animal&&item.action==='idle');assert(old);
 const before=read(path.join(runtime,old.runtime)),after=read(row.maker_json_path);
 const top=value=>Object.fromEntries(Object.entries(value).filter(([key])=>!['layers','nm','meta'].includes(key)));
 assert.deepEqual(top(after),top(before),'Canvas/fps/timing or asset structure changed');
 assert.equal(after.layers.length,before.layers.length);
 const changed=[];
 after.layers.forEach((layer,index)=>{
  if(JSON.stringify(layer)===JSON.stringify(before.layers[index]))return;
  const reference=before.layers[index];
  assert(/gaze|eye/i.test(layer.nm??''),'Non-eye layer changed');
  const exceptShapes=value=>Object.fromEntries(Object.entries(value).filter(([key])=>key!=='shapes'));
  assert.deepEqual(exceptShapes(layer),exceptShapes(reference),'Source transforms/parents changed');
  changed.push(index);
 });
 assert.equal(changed.length,2,'Expected exactly two eye shape changes');
 const relative=path.relative(sourceRoot,row.maker_json_path).replaceAll('\\','/');
 assert(relative.startsWith(row.animal+'/')&&!relative.includes('..'));
 return {animal:row.animal,character:old.character,action:'idle',source:relative,source_absolute:row.maker_json_path,sha256:row.sha256,bytes:fs.statSync(row.maker_json_path).size,
  prior_runtime:old.runtime,prior_sha256:old.sha256,prior_source:old.source,runtime:`${old.character}/${row.animal}_idle_highlight_${row.sha256.slice(0,12)}.json`,
  prior_clip:manifest.find(item=>item.id===old.character).actions.A01,prior_approval:baseAllowlist.bases.find(item=>item.character===old.character),prior_provenance:old,
  june:'PASS_BASE_HIGHLIGHT',june_document:juneFile,june_document_sha256:sha(juneFile),diana:'PENDING_EXACT_FINAL',
  changed_eye_shape_layer_indices:changed,non_eye_geometry_unchanged:true,all_layer_transforms_parents_unchanged:true,
  fit_file_sha256:sha(path.join(runtime,'display-fit.json')),new_motion_count:0};
});
assert.equal(rows.length,8);
fs.writeFileSync(path.join(root,'docs/animal-intake-20261112/pending-idle-highlights.json'),JSON.stringify({scope:'Eight idle replacements only. Exact Diana final required; no new motion approval.',rows},null,2)+'\n');
console.log(JSON.stringify({pendingIdle:rows.length,eyeOnlyShapesVerified:rows.length,runtimeWrites:0,renderCount:0}));
