// Explicit preparation step: freezes reviewed source bytes; never discovers approvals by filename.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),runtime=path.join(root,'assets/animals/runtime');
const reviewFile=process.argv[2];
const sourceRoot=process.argv[3];
if(!reviewFile||!sourceRoot)throw Error('Pass the exact Diana APP-MOTION-ALLOWLIST.json and artist source root');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const review=read(reviewFile),provenance=read(path.join(runtime,'approved-friends-provenance.json'));
const manifest=read(path.join(runtime,'manifest.json'));
const motions=review.assets.map(row=>{
 assert.equal(row.june,'PASS_VISUAL');assert.equal(row.diana,'PASS_VISUAL');assert.equal(row.app_inclusion_authorized,true);
 const record=provenance.files.find(item=>item.animal===row.animal&&item.action===row.action&&item.sha256===row.sha256);
 assert(record,'No identical approved runtime snapshot');
 const character=manifest.find(item=>item.id===record.character);
 const slot=Object.keys(character.actions).find(id=>character.actions[id].json===record.runtime);
 assert.equal(sha(fs.readFileSync(path.join(runtime,record.runtime))),row.sha256);
 assert.equal(sha(fs.readFileSync(path.resolve(sourceRoot,record.source))),row.sha256,'Artist source changed since review');
 return {character:record.character,animal:row.animal,action:row.action,slot,source:record.source,runtime:record.runtime,sha256:row.sha256,bytes:record.bytes,june:row.june,diana:row.diana,review_document:'APP-MOTION-ALLOWLIST.json',review_document_sha256:sha(fs.readFileSync(reviewFile)),native_iphone_verified:false};
});
assert.equal(motions.length,6,'New approvals require an explicitly reviewed intake update');
const result={purpose:'Exact June and Diana motion approval hashes. Base/highlight approval does not grant motion approval.',motions};
fs.writeFileSync(path.join(runtime,'approved-motion-allowlist.json'),JSON.stringify(result,null,2)+'\n');
for(const character of manifest.slice(5))for(const clip of Object.values(character.actions)){
 const record=provenance.files.find(item=>item.runtime===clip.json);assert(record);
 clip.approved_source_sha256=record.sha256;clip.approved_source=record.source;clip.approval_scope=record.approval;
}
fs.writeFileSync(path.join(runtime,'manifest.json'),JSON.stringify(manifest)+'\n');
console.log(JSON.stringify({fixedMotionApprovals:motions.length,manifestSources:provenance.files.length,runtimeBytesChanged:0}));
