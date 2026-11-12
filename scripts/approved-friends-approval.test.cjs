const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {createRequire}=require('node:module');
const root=path.resolve(__dirname,'../assets/animals/runtime');
const provenance=JSON.parse(fs.readFileSync(path.join(root,'approved-friends-provenance.json'),'utf8'));
const sourceRoot=path.resolve(__dirname,'../.expo/virtual-approval-fixtures');
const reviewFile=path.join(sourceRoot,'review.json');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');

// All fake artist reads and importer writes stay in memory. No real source is changed.
function run(script,overrides=new Map()){
 const filename=path.join(__dirname,script),writes=new Map(),requireFromScript=createRequire(filename);
 const virtual=new Map(provenance.files.map(record=>[
  path.resolve(sourceRoot,record.source),fs.readFileSync(path.join(root,record.runtime))
 ]));
 virtual.set(reviewFile,Buffer.from(JSON.stringify({motion_final_passes:provenance.files.filter(file=>file.action!=='idle').map(file=>({animal:file.animal,action:file.action,sha256:file.sha256,june:'PASS_VISUAL',diana:'PASS_VISUAL',visual_pass:true}))})));
 for(const [name,bytes]of overrides)virtual.set(path.resolve(name),bytes);
 const fakeFs={...fs,readFileSync:(name,encoding)=>{
  const data=virtual.get(path.resolve(name));
  return data===undefined?fs.readFileSync(name,encoding):encoding?data.toString(encoding):data;
 },writeFileSync:(name,bytes)=>writes.set(path.resolve(name),Buffer.from(bytes)),mkdirSync:()=>{}};
 vm.runInNewContext(fs.readFileSync(filename,'utf8'),{
  require:name=>name==='fs'?fakeFs:requireFromScript(name),__dirname,process:{argv:['node',filename,sourceRoot,reviewFile]},console:{log:()=>{}}
 },{filename});
 return writes;
}

test('the fixed approved fixture set imports all 12 bases and six approved motions',()=>{
 const writes=run('import-approved-friends.cjs');
 const result=JSON.parse(writes.get(path.join(root,'approved-friends-provenance.json')));
 assert.equal(result.files.length,18);
 assert.equal(result.files.filter(file=>file.action==='idle').length,12);
});

test('a changed artist base is refused instead of receiving CEO approval',()=>{
 const base=provenance.files.find(file=>file.animal==='dog'&&file.action==='idle');
 const altered=Buffer.concat([fs.readFileSync(path.join(root,base.runtime)),Buffer.from(' ')]);
 assert.throws(()=>run('import-approved-friends.cjs',new Map([[path.resolve(sourceRoot,base.source),altered]])),/dog\/idle: changed since visual approval/);
});

test('checker refuses a changed base even when its self-reported provenance is rewritten',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 const records=JSON.parse(JSON.stringify(provenance));
 const record=records.files.find(file=>file.animal==='dog'&&file.action==='idle');
 const altered=Buffer.concat([fs.readFileSync(path.join(root,record.runtime)),Buffer.from(' ')]);
 record.sha256=sha(altered);record.bytes=altered.length;
 manifest.find(character=>character.id==='C06').actions.A01.bytes=altered.length;
 assert.throws(()=>run('check-approved-friends.cjs',new Map([
  [path.join(root,record.runtime),altered],
  [path.join(root,'manifest.json'),Buffer.from(JSON.stringify(manifest))],
  [path.join(root,'approved-friends-provenance.json'),Buffer.from(JSON.stringify(records))]
 ])),/Base differs from fixed visual approval/);
});

test('a changed motion cannot gain approval by rewriting the intake hash',()=>{
 const record=provenance.files.find(file=>file.animal==='alpaca'&&file.action==='wave');
 const altered=Buffer.concat([fs.readFileSync(path.join(root,record.runtime)),Buffer.from(' ')]);
 const decisions=provenance.files.filter(file=>file.action!=='idle').map(file=>({animal:file.animal,action:file.action,sha256:file===record?sha(altered):file.sha256,june:'PASS_VISUAL',diana:'PASS_VISUAL',visual_pass:true}));
 assert.throws(()=>run('import-approved-friends.cjs',new Map([
  [path.resolve(sourceRoot,record.source),altered],
  [reviewFile,Buffer.from(JSON.stringify({motion_final_passes:decisions}))],
 ])),/missing fixed motion approval/);
});

test('a late missing approval leaves all existing runtime bytes untouched',()=>{
 const filename=path.join(__dirname,'import-approved-friends.cjs'),requireFromScript=createRequire(filename);
 let writes=0;
 const fakeFs={...fs,readFileSync:(name,encoding)=>{
  const full=path.resolve(name);
  if(full===reviewFile)return JSON.stringify({motion_final_passes:[]});
  const record=provenance.files.find(file=>path.resolve(sourceRoot,file.source)===full);
  return fs.readFileSync(record?path.join(root,record.runtime):name,encoding);
 },writeFileSync:()=>writes++,mkdirSync:()=>{}};
 assert.throws(()=>vm.runInNewContext(fs.readFileSync(filename,'utf8'),{
  require:name=>name==='fs'?fakeFs:requireFromScript(name),__dirname,process:{argv:['node',filename,sourceRoot,reviewFile]},console:{log:()=>{}}
 }),/remove an existing runtime action/);
 assert.equal(writes,0);
});

test('loader generation refuses pending or missing approved source SHA metadata',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 const clip=manifest.find(row=>row.id==='C09').actions.A02;
 delete clip.approved_source_sha256;
 assert.throws(()=>run('generate-animal-registry.cjs',new Map([
  [path.join(root,'manifest.json'),Buffer.from(JSON.stringify(manifest))],
 ])),/approved source SHA/);
});

test('a changed registered motion is refused despite rewritten self-reported metadata',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 const clip=manifest.find(row=>row.id==='C09').actions.A02;
 const altered=Buffer.concat([fs.readFileSync(path.join(root,clip.json)),Buffer.from(' ')]);
 clip.approved_source_sha256=sha(altered);clip.bytes=altered.length;
 assert.throws(()=>run('generate-animal-registry.cjs',new Map([
  [path.join(root,'manifest.json'),Buffer.from(JSON.stringify(manifest))],
  [path.join(root,clip.json),altered],
 ])),/approved source SHA/);
});

test('an approved motion cannot be silently assigned to a different activity',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 const actions=manifest.find(row=>row.id==='C09').actions;
 actions.A08=actions.A02;
 assert.throws(()=>run('generate-animal-registry.cjs',new Map([
  [path.join(root,'manifest.json'),Buffer.from(JSON.stringify(manifest))],
 ])),/unreviewed activity slot/);
});
