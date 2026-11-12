const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');
const root=path.resolve(__dirname,'..'),runtime=path.join(root,'assets/animals/runtime');
const plan=JSON.parse(fs.readFileSync(path.join(root,'docs/animal-intake-20261112/pending-idle-highlights.json'),'utf8'));
const finalFile=path.join(root,'.expo/virtual-idle-final.json');
const approved=()=>({reviewed_by:'diana',approval:'PASS_BASE_HIGHLIGHT_IDLE_EXACT_SHA',rows:plan.rows.map(row=>({animal:row.animal,action:'idle',sha256:row.sha256,status:'PASS_BASE_HIGHLIGHT_IDLE_EXACT_SHA',june:'PASS_BASE_HIGHLIGHT',allow_exact_idle_registration:true,source_geometry_unchanged:true,source_scale_added:false,json_path:row.source_absolute,maker_json_path:row.source_absolute}))});
function run(decisions,overrides=new Map()){
 const file=path.join(__dirname,'apply-idle-highlight-approvals.cjs'),requireHere=createRequire(file);
 const writes=new Map();let generated=0;
 const baseline=new Map();
 for(const name of ['manifest.json','approved-base-allowlist.json','approved-friends-provenance.json']){
  const data=JSON.parse(fs.readFileSync(path.join(runtime,name),'utf8'));
  for(const row of plan.rows){
   if(name==='manifest.json')data.find(item=>item.id===row.character).actions.A01=row.prior_clip;
   else if(name==='approved-base-allowlist.json')data.bases[data.bases.findIndex(item=>item.character===row.character)]=row.prior_approval;
   else data.files[data.files.findIndex(item=>item.character===row.character&&item.action==='idle')]=row.prior_provenance;
  }
  baseline.set(path.join(runtime,name),Buffer.from(JSON.stringify(data)));
 }
 const fakeFs={...fs,readFileSync:(name,encoding)=>{
  const full=path.resolve(name);
  const bytes=full===finalFile?Buffer.from(JSON.stringify(decisions)):overrides.get(full)??baseline.get(full);
  return bytes===undefined?fs.readFileSync(name,encoding):encoding?bytes.toString(encoding):bytes;
 },writeFileSync:(name,bytes)=>writes.set(path.resolve(name),Buffer.from(bytes))};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{
  require:name=>name==='node:fs'?fakeFs:name==='./generate-animal-registry.cjs'?(generated++,{}):requireHere(name),
  __dirname,process:{argv:['node',file,finalFile]},console:{log:()=>{}},
 });
 return {writes,generated};
}

test('June-only/pending Diana idle decisions write no runtime or registry',()=>{
 const final=approved();final.rows.forEach(row=>row.status='PENDING');
 const result=run(final);assert.equal(result.writes.size,0);assert.equal(result.generated,0);
});

test('a one-byte post-review change cannot inherit the idle final approval',()=>{
 const row=plan.rows[0],bytes=Buffer.concat([fs.readFileSync(row.source_absolute),Buffer.from(' ')]);
 assert.throws(()=>run(approved(),new Map([[path.resolve(row.source_absolute),bytes]])),/June snapshot differs from final/);
});

test('exact idle final decisions preserve old assets, fit, activity slots and lazy loader generation',()=>{
 const {writes,generated}=run(approved());assert.equal(generated,1);assert.equal(writes.size,11);
 const manifest=JSON.parse(writes.get(path.join(runtime,'manifest.json')));
 const original=JSON.parse(fs.readFileSync(path.join(runtime,'manifest.json'),'utf8'));
 assert.deepEqual(manifest.slice(0,5),original.slice(0,5));
 for(const row of plan.rows){
  assert(!writes.has(path.join(runtime,row.prior_runtime)));
  assert(writes.get(path.join(runtime,row.runtime)).equals(fs.readFileSync(row.source_absolute)));
  const current=manifest.find(item=>item.id===row.character),before=original.find(item=>item.id===row.character);
  assert.deepEqual(Object.keys(current.actions),Object.keys(before.actions));
  assert.equal(current.actions.A01.approved_source_sha256,row.sha256);
 }
 assert(!writes.has(path.join(runtime,'display-fit.json')));
});

test('approving one idle does not wait for other species or import unreviewed motions',()=>{
 const final=approved();final.rows=final.rows.slice(0,1);
 const {writes,generated}=run(final);assert.equal(generated,1);assert.equal(writes.size,4);
 const manifest=JSON.parse(writes.get(path.join(runtime,'manifest.json')));
 assert.equal(manifest.slice(5).reduce((n,c)=>n+Object.keys(c.actions).filter(slot=>slot!=='A01').length,0),6);
});
