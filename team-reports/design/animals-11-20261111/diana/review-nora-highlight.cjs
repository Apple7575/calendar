// Independent local browser evidence; producer assets are read only.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root='C:/Users/SSAFY/orca/projects/routine/team-reports/assets/rey-inbox/animals-11';
const june='C:/Users/SSAFY/orca/projects/routine/team-reports/assets/rey-inbox/animals-11-june-review/nora-highlight-r2-pass.md';
const expected={alpaca:{idle:'e61e1d17cca74de6ccd3d645a33399e41d47a133e7fdd4d195577f93dec78e18',wave:'407b174c3c4d24bc7d8582923e90afcb9f236be8cddb60c406365f6599922176'},koala:{idle:'0ab826fd33c9c8ca00b5fffc6d77de6af80a515b4932f38b5edda784e8924020',wave:'ea22ea806f26317278f6cbdcef8d91653eff8ea3409bb67d743b431eeb6260c8'}};
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const dest=path.join(__dirname,'evidence','nora-highlight-r2');fs.mkdirSync(dest,{recursive:true});
const report={observed_at:new Date().toISOString(),renderer:'local preview / lottie-web SVG / isolated Chrome',native_iphone_verified:false,june:{path:june,sha256:digest(fs.readFileSync(june))},assets:[],errors:[],all_passed:false};
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{const ctx=await b.newContext({viewport:{width:800,height:900}});const p=await ctx.newPage();p.on('pageerror',e=>report.errors.push(e.message));await p.route(/^https?:\/\//,r=>r.abort());
 for(const animal of Object.keys(expected)){
  await p.goto(pathToFileURL(path.join(root,animal,'preview.html')).href);await p.waitForFunction(()=>window.ready===true);
  for(const action of ['idle','wave']){
   const file=path.join(root,animal,'base',`${animal}_${action}.json`),raw=fs.readFileSync(file),hash=digest(raw),data=JSON.parse(raw);assert.equal(hash,expected[animal][action]);assert.ok(fs.readFileSync(june,'utf8').includes(hash));
   assert.deepEqual(await p.evaluate(a=>DATA[a],action),data);fs.writeFileSync(path.join(dest,`${animal}_${action}.json`),raw);
   await p.evaluate(a=>loadAction(a),action);await p.waitForFunction(()=>ready);
   const stage=p.locator('#stage');const sample=[];
   for(const frame of [0,15,30,44,59]){
    await p.evaluate(f=>seek(f),frame);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    if(frame===0||frame===15||frame===44||frame===59)await stage.screenshot({path:path.join(dest,`${animal}-${action}-f${frame}.png`)});
    sample.push({frame,svg:digest(await stage.innerHTML())});
   }
   await p.evaluate(()=>{seek(0);anim.play()});const frames=[];for(let i=0;i<4;i++){await p.waitForTimeout(450);frames.push(await p.evaluate(()=>anim.currentFrame))}await p.evaluate(()=>anim.pause());assert.ok(new Set(frames.map(Math.floor)).size>1);
   const before=hash,after=digest(fs.readFileSync(file));assert.equal(before,after);
   const pngEqual=digest(fs.readFileSync(path.join(dest,`${animal}-${action}-f0.png`)))===digest(fs.readFileSync(path.join(dest,`${animal}-${action}-f59.png`)));
   report.assets.push({animal,action,file,sha256:hash,bytes:raw.length,width:data.w,height:data.h,fps:data.fr,frames:data.op-data.ip,sampled_frames:sample.map(x=>x.frame),start_end_svg_equal:sample[0].svg===sample[4].svg,start_end_png_equal:pngEqual,playback_frame_observations:frames,preview_data_matches_json:true,unchanged_during_review:true,pass:pngEqual});
  }
 }
 report.all_passed=!report.errors.length&&report.assets.every(a=>a.pass);assert.equal(report.all_passed,true);
}catch(e){report.errors.push(e.stack);report.all_passed=false}finally{await b.close();fs.writeFileSync(path.join(dest,'browser-evidence.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({all_passed:report.all_passed,assets:report.assets.map(a=>({animal:a.animal,action:a.action,bytes:a.bytes,start_end_svg_equal:a.start_end_svg_equal,start_end_png_equal:a.start_end_png_equal,frames:a.playback_frame_observations})),errors:report.errors},null,2));process.exitCode=report.all_passed?0:1}})();
