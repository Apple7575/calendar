const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {pathToFileURL}=require('url');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.join(__dirname,'evidence/r3-static-review');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});const out=[];
try{for(const r of JSON.parse(fs.readFileSync(path.join(root,'intake.json'))).records){
const sha=crypto.createHash('sha256').update(fs.readFileSync(r.snapshot)).digest('hex');if(sha!==r.sha256)throw Error('input changed');
const p=await b.newPage({viewport:{width:512,height:512}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(pathToFileURL(r.snapshot).href);const dir=path.join(root,r.animal,'diana-render');fs.mkdirSync(dir,{recursive:true});
for(const [name,bg] of [['light','#f5f1e8'],['dark','#17202b'],['transparent','transparent']]){await p.evaluate(bg=>{document.documentElement.style.background=bg;document.body&&(document.body.style.margin=0)},bg);await p.screenshot({path:path.join(dir,r.pose+'-'+name+'.png'),omitBackground:name==='transparent'});}
out.push({...r,errors});await p.close();}
fs.writeFileSync(path.join(root,'diana-independent-render.json'),JSON.stringify({poses:out,errors:out.flatMap(x=>x.errors),static_approval:false,native_iphone_verified:false},null,2));console.log(JSON.stringify({rendered:out.length,errors:out.flatMap(x=>x.errors)}));}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
