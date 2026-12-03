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
 fs.mkdirSync(out+'/png',{recursive:true});const reports=[];
 for(const pose of ['front','raised_arm','support','prone','quarter','side']){
  await evaluate(`showPose('${pose}')`);const rect=await evaluate("(()=>{const r=document.querySelector('#stage').getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})()");
  async function capture(name){await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');const shot=await call('Page.captureScreenshot',{format:'png',clip:{...rect,scale:1}});fs.writeFileSync(`${out}/png/${path.basename(out.replaceAll('\\','/').split('/pilots/')[0])}_${pose}-${name}.png`,Buffer.from(shot.data,'base64'));}
  for(const bg of ['light','dark','transparent']){
   await evaluate(`document.body.style.background='${bg==='light'?'#f5f1e8':bg==='dark'?'#17202b':'transparent'}'`);
   if(bg==='transparent')await call('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
   await capture(bg);if(bg==='transparent')await call('Emulation.setDefaultBackgroundColorOverride',{});
  }
  await evaluate("document.body.style.background='transparent';document.querySelector('#ground').style.visibility='hidden'");await call('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});await capture('character');
  const selectors={head:'[data-part="alpaca scalloped face and wool crown"],[data-part="head face occlusion silhouette"]',torso:'[data-part="continuous neck chest torso core"],[data-part="cream pear shaped body"],[data-part="koala soft face belly"]'};
  for(const [name,selector] of Object.entries(selectors)){
   await evaluate(`document.querySelectorAll('#character > *').forEach(e=>e.style.visibility='hidden');document.querySelectorAll(${JSON.stringify(selector)}).forEach(e=>e.style.visibility='visible')`);await capture(name);
   await evaluate("document.querySelectorAll('#character *').forEach(e=>e.style.visibility='')");
  }
  await call('Emulation.setDefaultBackgroundColorOverride',{});await evaluate("document.querySelector('#ground').style.visibility=''");
  reports.push({pose,static_only:true,svg_paths:await evaluate("document.querySelectorAll('#stage svg path').length"),bitmap_images:await evaluate("document.querySelectorAll('#stage svg image').length")});
 }
 fs.writeFileSync(out+'/render-validation.json',JSON.stringify({renderer:'Chrome SVG static render',reports,animation_files_created:0,native_iphone_verified:false},null,2));console.log(JSON.stringify(reports));await call('Browser.close');
}finally{if(ws)ws.close();browser.kill();}
