// Snapshot only CEO-approved bases and hash-matched June/Diana-approved motions.
// This importer never edits the artist's source folders or imports rejected turns.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const sourceRoot=process.argv[2],reviewFile=process.argv[3];
if(!sourceRoot||!reviewFile)throw Error('Pass the animal source root and Diana intake-status.json');
const root=path.resolve(__dirname,'../assets/animals/runtime');
const manifestPath=path.join(root,'manifest.json');
const legacy=JSON.parse(fs.readFileSync(manifestPath,'utf8')).filter(c=>['C01','C02','C03','C04','C05'].includes(c.id));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const {originalFive,verifyBlackCatSix}=require('./lib/black-cat-six.cjs');
if(sha(JSON.stringify(originalFive(legacy)))!=='7135ab0bffa1c9c6d8803707785227c21ab0bff2aee600ec4806c907d50286a1')throw Error('Legacy identities/actions changed; review before importing');
verifyBlackCatSix(legacy,root);
const review=JSON.parse(fs.readFileSync(reviewFile,'utf8'));
const baseAllowlist=require('../assets/animals/runtime/approved-base-allowlist.json');
const species=[['C06','dog','강아지'],['C07','fox','여우'],['C08','owl','부엉이'],['C09','alpaca','알파카'],['C10','ferret','페럿'],['C11','turtle','거북이'],['C12','deer','사슴'],['C13','wolf','늑대'],['C14','lion','사자'],['C15','koala','코알라'],['C16','raccoon','라쿤'],['C17','elephant','코끼리']];
const approvedActions={lie_down:{id:'A45',name:'\uc5ce\ub4dc\ub824 \uc26c\uae30'},wave:{id:'A02',name:'반가운 인사'},cheer:{id:'A23',name:'응원'},clap:{id:'A22',name:'손뼉 치기'},yawn:{id:'A05',name:'하품하고 쉬기'}};
const provenance=[];
function loadCopy(id,animal,relative,action,approval,expectedSha){
 const absolute=path.resolve(sourceRoot,animal,relative);
 if(!absolute.startsWith(path.resolve(sourceRoot,animal)+path.sep))throw Error('Source escaped species folder');
 const bytes=fs.readFileSync(absolute),hash=sha(bytes),json=JSON.parse(bytes.toString('utf8'));
 if(!/^[a-f0-9]{64}$/.test(expectedSha??''))throw Error(`${animal}/${action}: missing fixed approval SHA`);
 if(hash!==expectedSha)throw Error(`${animal}/${action}: changed since visual approval`);
 const walk=value=>{
  if(Array.isArray(value)){value.forEach(walk);return;}
  if(value&&typeof value==='object'){
   if(value.ty===2||typeof value.x==='string'||value.ef?.length||value.masksProperties?.length||value.tt)throw Error(`${animal}/${action}: unsupported external/expressive asset`);
   Object.values(value).forEach(walk);
  }else if(typeof value==='number'&&!Number.isFinite(value))throw Error('Nonfinite Lottie value');
 };
 if(json.w!==512||json.h!==512||json.fr!==30||json.op<=json.ip||(json.assets??[]).length)throw Error(`${animal}/${action}: invalid vector runtime shape`);
 walk(json);
 const file=`${id}/${animal}_${action}.json`;
 fs.mkdirSync(path.join(root,id),{recursive:true});
 fs.writeFileSync(path.join(root,file),bytes);
 provenance.push({character:id,animal,action,source:`${animal}/${relative.replaceAll('\\','/')}`,runtime:file,sha256:hash,bytes:bytes.length,approval,native_iphone_verified:false});
 return {slug:action,name:action==='idle'?'기본 대기':approvedActions[action].name,frames:json.op-json.ip,loop:false,duration_seconds:(json.op-json.ip)/json.fr,json:file,poster_frame:json.ip,bytes:bytes.length,bitmap_assets:0,...(action==='idle'?{hold_first_frame:true}:{})};
}
const additions=species.map(([id,animal,name])=>{
 const idle=animal==='elephant'?'revisions/mouth-face-r1/elephant_after.json':`base/${animal}_idle.json`;
 const base=baseAllowlist.bases.find(item=>item.character===id&&item.animal===animal);
 if(!base||base.source!==`${animal}/${idle}`)throw Error(`${animal}: missing fixed base approval`);
 const actions={A01:loadCopy(id,animal,idle,'idle','CEO_BASE_APPROVED',base.sha256)};
 for(const decision of review.motion_final_passes??[]){
  if(decision.animal!==animal||decision.june!=='PASS_VISUAL'||decision.diana!=='PASS_VISUAL'||decision.visual_pass!==true)continue;
  const action=approvedActions[decision.action];
  if(!action)continue; // look_back and unreviewed actions are intentionally not runtime candidates.
  const relative=decision.action==='lie_down'?`pilots/ceo-3-actions/revisions/r5-pilots/lie_down/${animal}_lie_down.json`:decision.action==='wave'?`pilots/ceo-3-actions/revisions/r4-pilots/${animal}_wave.json`:`non-turning/batch-01/${decision.action}/${animal}_${decision.action}.json`;
  actions[action.id]=loadCopy(id,animal,relative,decision.action,'JUNE_DIANA_PASS_VISUAL',decision.sha256);
 }
 return {id,name,actions};
});
fs.writeFileSync(manifestPath,JSON.stringify([...legacy,...additions])+'\n');
fs.writeFileSync(path.join(root,'approved-friends-provenance.json'),JSON.stringify({set:'friends-20261111',legacy_manifest_sha256:sha(JSON.stringify(legacy)),selection_ids:species.map(([id,animal])=>({id,animal})),files:provenance,native_iphone_verified:false},null,2)+'\n');
console.log(`Imported ${additions.length} companion bases and ${provenance.length-additions.length} visually approved motions; legacy5 unchanged`);
