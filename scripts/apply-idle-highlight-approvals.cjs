// Applies only exact Diana decisions for the eight preflighted June idle candidates.
// Usage: node scripts/apply-idle-highlight-approvals.cjs <Diana-final.json>
// Uses Diana's APP-IDLE-HIGHLIGHT-ALLOWLIST.json exact final contract.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),runtime=path.join(root,'assets/animals/runtime');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const finalFile=process.argv[2];if(!finalFile)throw Error('Exact Diana final decisions required');
const plan=read(path.join(root,'docs/animal-intake-20261112/pending-idle-highlights.json'));
const final=read(finalFile),manifest=read(path.join(runtime,'manifest.json'));
assert.equal(final.reviewed_by,'diana');
assert.equal(final.approval,'PASS_BASE_HIGHLIGHT_IDLE_EXACT_SHA');
const bases=read(path.join(runtime,'approved-base-allowlist.json'));
const provenance=read(path.join(runtime,'approved-friends-provenance.json'));
const writes=[];
for(const row of plan.rows){
 const matches=(final.rows??[]).filter(item=>item.animal===row.animal&&item.action==='idle'&&item.sha256===row.sha256);
 assert(matches.length<=1,'Ambiguous final decision');
 const decision=matches[0];
 if(decision?.status!=='PASS_BASE_HIGHLIGHT_IDLE_EXACT_SHA')continue;
 assert.equal(decision.june,'PASS_BASE_HIGHLIGHT');
 assert.equal(decision.allow_exact_idle_registration,true);
 assert.equal(decision.source_geometry_unchanged,true);assert.equal(decision.source_scale_added,false);
 assert.equal(sha(fs.readFileSync(decision.json_path)),row.sha256,'June snapshot differs from final');
 assert.equal(sha(fs.readFileSync(decision.maker_json_path)),row.sha256,'Artist path differs from final');
 const bytes=fs.readFileSync(row.source_absolute);assert.equal(sha(bytes),row.sha256,'Source changed after June');
 assert.equal(sha(fs.readFileSync(row.june_document)),row.june_document_sha256,'June decision changed; refresh intake');
 assert.equal(sha(fs.readFileSync(path.join(runtime,'display-fit.json'))),row.fit_file_sha256,'Fit changed since preflight');
 assert.equal(sha(fs.readFileSync(path.join(runtime,row.prior_runtime))),row.prior_sha256,'Original runtime changed');
 const base=bases.bases.find(item=>item.character===row.character),record=provenance.files.find(item=>item.character===row.character&&item.action==='idle');
 const character=manifest.find(item=>item.id===row.character);assert(base&&record&&character);
 if(base.sha256===row.sha256){assert.equal(character.actions.A01.json,row.runtime);continue;}
 assert.equal(base.sha256,row.prior_sha256);assert.equal(record.sha256,row.prior_sha256);
 assert.equal(character.actions.A01.json,row.prior_runtime);
 const previous={...base};delete previous.previous_approvals;
 Object.assign(base,{source:row.source,runtime:row.runtime,sha256:row.sha256,bytes:row.bytes,previous_approvals:[...(base.previous_approvals??[]),previous],highlight_review:{june:row.june,diana:decision.status,june_document_sha256:row.june_document_sha256,diana_document_sha256:sha(fs.readFileSync(finalFile))}});
 Object.assign(record,{source:row.source,runtime:row.runtime,sha256:row.sha256,bytes:row.bytes,highlight_review:base.highlight_review});
 Object.assign(character.actions.A01,{json:row.runtime,bytes:row.bytes,approved_source_sha256:row.sha256,approved_source:row.source});
 const target=path.join(runtime,row.runtime);
 if(fs.existsSync(target))assert.equal(sha(fs.readFileSync(target)),row.sha256,'Refuse to overwrite a different snapshot');
 writes.push({target,bytes});
}
// No eager Lottie imports. Old source/fit references remain byte-for-byte intact.
if(writes.length){
 for(const {target,bytes}of writes)fs.writeFileSync(target,bytes);
 for(const [name,value]of [['manifest.json',manifest],['approved-base-allowlist.json',bases],['approved-friends-provenance.json',provenance]])fs.writeFileSync(path.join(runtime,name),JSON.stringify(value,null,name==='manifest.json'?undefined:2)+'\n');
 require('./generate-animal-registry.cjs');
}
console.log(JSON.stringify({idleReplacements:writes.length,newMotions:0,oldRuntimePreserved:true,fitUnchanged:true}));
