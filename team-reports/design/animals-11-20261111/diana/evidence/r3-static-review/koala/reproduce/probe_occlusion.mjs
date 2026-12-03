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

 await evaluate("showPose('quarter');document.body.style.background='#f5f1e8'");
 const rect=await evaluate("(()=>{const r=document.querySelector('#stage').getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})()");
 for(const mode of ['visible-behind-torso','removed-from-scene']){
  if(mode==='removed-from-scene')await evaluate("document.querySelector('[data-part=\"far arm fully occluded by torso\"]').style.display='none'");
  await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const shot=await call('Page.captureScreenshot',{format:'png',clip:{...rect,scale:1}});
  fs.writeFileSync(out+'/occlusion-'+mode+'.png',Buffer.from(shot.data,'base64'));
 }
 await call('Browser.close');console.log('Static far-arm removal probe rendered');
}finally{if(ws)ws.close();browser.kill();}
