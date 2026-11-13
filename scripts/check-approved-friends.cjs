const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../assets/animals/runtime');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
const provenance=JSON.parse(fs.readFileSync(path.join(root,'approved-friends-provenance.json'),'utf8'));
const baseAllowlist=require('../assets/animals/runtime/approved-base-allowlist.json');
const {verifyApprovedClip}=require('./lib/animal-approval.cjs');
const {originalFive,verifyBlackCatSix}=require('./lib/black-cat-six.cjs');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
assert.equal(manifest.length,17);
assert.equal(sha(JSON.stringify(originalFive(manifest))),'7135ab0bffa1c9c6d8803707785227c21ab0bff2aee600ec4806c907d50286a1','Legacy identities or action metadata changed');
verifyBlackCatSix(manifest,root);
const additions=manifest.slice(5),allFiles=new Map();
for(const character of manifest)for(const [action,clip]of Object.entries(character.actions)){
 assert.match(clip.json,/^C\d{2}\/[A-Za-z0-9_]+\.json$/);
 assert(clip.json.startsWith(character.id+'/'));
 const bytes=fs.readFileSync(path.join(root,clip.json)),json=JSON.parse(bytes);
 assert.equal(bytes.length,clip.bytes);assert.equal(json.op-json.ip,clip.frames);
 assert(Math.abs((json.op-json.ip)/json.fr-clip.duration_seconds)<.0011);
 if(additions.includes(character)){
  assert(['idle','wave','cheer','clap','yawn','lie_down'].includes(clip.slug),'Rejected or pending motion registered');
  assert.equal(json.w,512);assert.equal(json.h,512);assert.equal(json.fr,30);
  assert.equal((json.assets??[]).length,0);
  const check=node=>{if(!node||typeof node!=='object')return;if(Array.isArray(node)){node.forEach(check);return;}assert.notEqual(node.ty,2);assert.notEqual(typeof node.x,'string');assert(!(node.masksProperties??[]).length);assert(!(node.ef??[]).length);Object.values(node).forEach(check);};check(json);
  const record=provenance.files.find(file=>file.runtime===clip.json);assert(record,'Missing approval/source snapshot');
  assert.equal(record.sha256,sha(bytes));assert.equal(record.bytes,bytes.length);
  assert.equal(record.approval,action==='A01'?'CEO_BASE_APPROVED':'JUNE_DIANA_PASS_VISUAL');
  if(action==='A01'){
   assert.equal(clip.hold_first_frame,true);
   const approved=baseAllowlist.bases.find(item=>item.character===character.id);
   assert(approved,'Missing fixed base approval');
   assert.equal(record.animal,approved.animal);assert.equal(record.source,approved.source);
   assert.equal(sha(bytes),approved.sha256,'Base differs from fixed visual approval');
   assert.equal(bytes.length,approved.bytes);
  }
  verifyApprovedClip(character.id,clip,root,action);
  allFiles.set(clip.json,record.sha256);
 }
}
assert.equal(additions.length,12);assert.equal(allFiles.size,provenance.files.length);
assert(!provenance.files.some(file=>/look_back/.test(file.runtime)));
console.log(JSON.stringify({characters:17,newBases:12,newApprovedMotions:provenance.files.length-12,legacyCharactersUnchanged:5,importedUniqueFiles:allFiles.size,sizeTargetBytes:40000,overTarget:provenance.files.filter(file=>file.bytes>40000).map(file=>({file:file.runtime,bytes:file.bytes})),rejectedTurnsImported:0,native_iphone_verified:false},null,2));
