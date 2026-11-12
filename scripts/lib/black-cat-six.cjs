const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
/** Keep the original five identities/60 slots unchanged when appending approved C05 slots. */
function originalFive(manifest){
 return manifest.filter(c=>Number(c.id.slice(1))<=5).map(c=>c.id==='C05'?{...c,actions:Object.fromEntries(Object.entries(c.actions).filter(([slot])=>Number(slot.slice(1))<=60))}:c);
}
function verifyBlackCatSix(manifest,runtime){
 const approved=JSON.parse(fs.readFileSync(path.join(runtime,'approved-black-cat-six.json'),'utf8'));
 const cat=manifest.find(c=>c.id==='C05');
 assert.deepEqual(approved.rows.map(row=>row.action),['run','running_leap','land','tiptoe','rub_eye','prepare_to_pounce']);
 assert.deepEqual(Object.keys(cat.actions).filter(slot=>Number(slot.slice(1))>60),approved.rows.map(row=>row.slot));
 for(const row of approved.rows){
  const clip=cat.actions[row.slot];assert.equal(clip.json,row.runtime);assert.equal(clip.slug,row.action);
  assert.equal(clip.approved_source_sha256,row.sha256);assert.equal(row.june_technical,'PASS');
  assert.equal(clip.approval_basis,'CEO_DECISION3_JUNE_TECHNICAL_PASS');
  const bytes=fs.readFileSync(path.join(runtime,row.runtime));
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),row.sha256);
 }
 return approved.rows.length;
}
module.exports={originalFive,verifyBlackCatSix};
