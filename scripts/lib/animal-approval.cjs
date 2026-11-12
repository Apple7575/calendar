const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const bases=require('../../assets/animals/runtime/approved-base-allowlist.json').bases;
const motions=require('../../assets/animals/runtime/approved-motion-allowlist.json').motions;

/** A producer's rewritten manifest/provenance is never a new visual approval. */
function verifyApprovedClip(character,clip,root,slot){
 const approved=clip.slug==='idle'
  ?bases.find(row=>row.character===character)
  :motions.find(row=>row.character===character&&row.action===clip.slug);
 assert(approved,'Missing fixed motion/base approval');
 if(clip.slug!=='idle'){
  assert.equal(approved.june,'PASS_VISUAL');assert.equal(approved.diana,'PASS_VISUAL');
  assert.equal(slot,approved.slot,'Motion assigned to an unreviewed activity slot');
  assert.equal(clip.json,approved.runtime,'Motion runtime differs from reviewed source');
 }else assert.equal(slot,'A01','Base assigned to a motion activity slot');
 assert.equal(clip.approved_source_sha256,approved.sha256,'Missing or changed approved source SHA');
 assert.equal(clip.approved_source,approved.source,'Wrong approved source path');
 assert.equal(clip.approval_scope,clip.slug==='idle'?'CEO_BASE_APPROVED':'JUNE_DIANA_PASS_VISUAL');
 assert(clip.json.startsWith(character+'/')&&!clip.json.includes('..'),'Invalid source path');
 const bytes=fs.readFileSync(path.join(root,clip.json));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),approved.sha256,'Runtime differs from fixed visual approval');
 assert.equal(bytes.length,approved.bytes);
}
module.exports={verifyApprovedClip};
