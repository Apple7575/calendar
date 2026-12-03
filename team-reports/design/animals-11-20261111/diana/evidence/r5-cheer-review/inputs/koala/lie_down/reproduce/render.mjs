import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {spawn} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';
const out=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const profile=fs.mkdtempSync(path.join(os.tmpdir(),`nora-${path.basename(out)}-`));
const browser=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-extensions','--remote-debugging-port=0','--remote-allow-origins=*','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));let ws;let call;
try{
 let port;for(let i=0;i<100;i++){await delay(100);const file=path.join(profile,'DevToolsActivePort');if(fs.existsSync(file)){try{port=+fs.readFileSync(file,'utf8').split('\n')[0];if(port)break;}catch(error){if(!['EBUSY','EACCES','ENOENT'].includes(error.code))throw error;}}}if(!port)throw Error('Chrome start timeout');
 const tab=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));
 let sequence=0;const pending=new Map();ws.addEventListener('message',e=>{const data=JSON.parse(e.data);if(data.id){const value=pending.get(data.id);pending.delete(data.id);data.error?value.reject(data.error):value.resolve(data.result);}});
 call=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const value=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(value.exceptionDetails)throw Error(JSON.stringify(value.exceptionDetails));return value.result.value;};
 await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:800,height:650,deviceScaleFactor:1,mobile:false});await call('Page.navigate',{url:pathToFileURL(out+'/preview.html').href});
 for(let i=0;i<150;i++){await delay(50);if(await evaluate('window.ready===true'))break;}
 fs.mkdirSync(out+'/frames',{recursive:true});const reports=[];
 for(const action of ['lie_down']){
  await evaluate(`loadAction('${action}')`);for(let i=0;i<100;i++){await delay(50);if(await evaluate('window.ready===true'))break;}if(!await evaluate('window.ready'))throw Error('Lottie load timeout');
  const bounds=[];
  for(let frame=0;frame<60;frame++){
   await evaluate(`seek(${frame})`);
   bounds.push(await evaluate(`(()=>{const stage=document.querySelector('#stage').getBoundingClientRect();const paths=[...document.querySelectorAll('#stage svg path')].map(p=>p.getBoundingClientRect()).filter(r=>r.width&&r.height);return {frame:${frame},left:Math.min(...paths.map(r=>r.left-stage.left)),top:Math.min(...paths.map(r=>r.top-stage.top)),right:Math.max(...paths.map(r=>r.right-stage.left)),bottom:Math.max(...paths.map(r=>r.bottom-stage.top))};})()`));
  }
  await evaluate('seek(0)');const start=await evaluate("document.querySelector('#stage svg').outerHTML");await evaluate('seek(59)');const end=await evaluate("document.querySelector('#stage svg').outerHTML");
  if(action==='wave')fs.writeFileSync(out+'/base.svg',start);
  const rect=await evaluate("(()=>{const r=document.querySelector('#stage').getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})()");
  for(const bg of ['light','dark','transparent']){
   await evaluate(`document.body.style.background='${bg==='light'?'#f5f1e8':bg==='dark'?'#17202b':'transparent'}'`);
   if(bg==='transparent')await call('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
   for(const frame of Array.from({length:60},(_,i)=>i)){
    await evaluate(`seek(${frame});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
    const shot=await call('Page.captureScreenshot',{format:'png',clip:{...rect,scale:1}});fs.writeFileSync(`${out}/frames/${action}-${bg}-${frame}.png`,Buffer.from(shot.data,'base64'));
    if(bg==='transparent'){
     await evaluate("document.querySelector('#source-ground').style.visibility='hidden'");
     const char=await call('Page.captureScreenshot',{format:'png',clip:{...rect,scale:1}});fs.writeFileSync(`${out}/frames/${action}-character-${frame}.png`,Buffer.from(char.data,'base64'));
     await evaluate("document.querySelector('#source-ground').style.visibility=''");
    }

   }
   if(bg==='transparent')await call('Emulation.setDefaultBackgroundColorOverride',{});
  }
  await evaluate('anim.play();new Promise(r=>setTimeout(r,2200))');const afterPlayback=await evaluate('({frame:anim.currentFrame,paused:anim.isPaused,errors:window.errors})');await evaluate('anim.pause()');
  reports.push({action,all_60_frame_bounds:bounds,inside_canvas:bounds.every(b=>b.left>=0&&b.top>=0&&b.right<=512&&b.bottom<=512),endpoint_svg_equal:start===end,playback:afterPlayback,errors:await evaluate('errors')});
 }
 const result={renderer:'lottie-web '+await evaluate('lottie.version'),native_iphone_verified:false,reports};fs.writeFileSync(out+'/render-validation.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result.reports.map(({all_60_frame_bounds,...r})=>r)));
 await call('Browser.close');
}finally{if(ws)ws.close();browser.kill();}
