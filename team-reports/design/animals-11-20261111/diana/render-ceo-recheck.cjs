// Independent R1 diagnostic rendering in strict phase order; no creator-file writes.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'evidence',process.argv[3]==='nonturn'?'r5-cheer-review':process.argv[3]==='r4'?'r4-wave-review':process.argv[3]==='delivered'?'ceo-delivered-r1':'ceo-recheck-r1'),phase=process.argv[2]||'keyposes';
if(phase==='playback'&&process.env.DIANA_FFMPEG_PATH){
 process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(root,'local-playwright');
 const ff=path.join(process.env.PLAYWRIGHT_BROWSERS_PATH,'ffmpeg-1011','ffmpeg-win64.exe');fs.mkdirSync(path.dirname(ff),{recursive:true});if(!fs.existsSync(ff))fs.linkSync(process.env.DIANA_FFMPEG_PATH,ff);
}
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const intake=JSON.parse(fs.readFileSync(path.join(root,'intake.json'),'utf8'));
const playerFile='C:/Users/SSAFY/orca/projects/routine/calendar/node_modules/lottie-web/build/player/'+(phase.endsWith('-light')?'lottie_light.min.js':'lottie.min.js');
const player=fs.readFileSync(playerFile,'utf8');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const keys={wave:[0,6,15,25,44,59],lie_down:[0,8,12,24,35,47,59],look_back:[0,6,12,24,35,47,59]};
const html='<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box}html,body{margin:0;background:transparent}#stage{width:512px;height:512px}#hud{height:28px;font:14px monospace;background:#111;color:white}</style></head><body><div id="stage"></div><div id="hud"></div><script>'+player+'</script></body></html>';
const report={phase,player:playerFile,player_sha256:hash(Buffer.from(player)),started:new Date().toISOString(),native_iphone_verified:false,assets:[],errors:[],visual_pass:false};
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{
 for(const item of intake.files){
  const stem=item.animal+'-'+item.action,dir=path.join(root,phase,stem);fs.mkdirSync(dir,{recursive:true});const raw=fs.readFileSync(item.snapshot);if(hash(raw)!==item.sha256)throw Error('Pinned input hash changed');
  const context=await b.newContext({viewport:{width:512,height:540},deviceScaleFactor:1,...(phase==='playback'?{recordVideo:{dir:path.join(root,'playback','video'),size:{width:512,height:540}}}:{})});
  const p=await context.newPage();p.on('pageerror',e=>report.errors.push(stem+': '+e.message));await p.route(/^https?:\/\//,r=>r.abort());await p.setContent(html);
  await p.evaluate(data=>new Promise((resolve,reject)=>{window.anim=lottie.loadAnimation({container:document.querySelector('#stage'),renderer:'svg',loop:true,autoplay:false,animationData:data});anim.addEventListener('DOMLoaded',resolve);anim.addEventListener('data_failed',()=>reject(Error('lottie data_failed')))}),JSON.parse(raw));
  const row={animal:item.animal,action:item.action,sha256:item.sha256,frames:[]};
  if(phase==='playback'){
   const video=p.video();await p.evaluate(()=>{window.loops=0;window.startedAt=performance.now();anim.addEventListener('loopComplete',()=>loops++);anim.addEventListener('enterFrame',()=>document.querySelector('#hud').textContent='frame '+anim.currentFrame.toFixed(2)+' / '+((performance.now()-startedAt)/1000).toFixed(2)+'s');anim.goToAndPlay(0,true)});
   for(let i=0;i<12;i++){await p.waitForTimeout(420);row.frames.push(await p.evaluate(()=>({elapsed_ms:performance.now()-startedAt,frame:anim.currentFrame,loops})));if([1,3,5,7,9,11].includes(i))await p.locator('#stage').screenshot({path:path.join(dir,'live-'+String(i).padStart(2,'0')+'.png'),omitBackground:true})}
   await p.evaluate(()=>anim.pause());row.actual_loop_count=await p.evaluate(()=>loops);await context.close();row.video=await video.path();row.actual_playback=true;
  }else{
   for(const frame of phase.startsWith('keyposes')?keys[item.action]:Array.from({length:60},(_,i)=>i)){
    await p.evaluate(f=>anim.goToAndStop(f,true),frame);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const f=path.join(dir,'f-'+String(frame).padStart(3,'0')+'.png');await p.locator('#stage').screenshot({path:f,omitBackground:true});row.frames.push({frame,path:f,sha256:hash(fs.readFileSync(f))});
   }
   await context.close();
  }
  report.assets.push(row);console.log(stem+' '+phase+' captured '+row.frames.length);
 }
}catch(e){report.errors.push(e.stack)}finally{await b.close();report.render_completed=report.assets.length===intake.files.length&&!report.errors.length;fs.writeFileSync(path.join(root,phase+'-render.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({phase,render_completed:report.render_completed,errors:report.errors}));process.exitCode=report.render_completed?0:1}})();
