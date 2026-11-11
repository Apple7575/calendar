/* Local draft QA only. Starts its own headless profile and never connects to app/accounts. */
const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const output=process.argv[2];if(!output)throw Error('usage: node check-preview.cjs <evidence-folder>');fs.mkdirSync(output,{recursive:true});
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const child=spawn(chrome,['--headless','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+path.join(output,'cdp-profile'),'about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
const endpoint=new Promise((resolve,reject)=>{let logs='';child.stderr.on('data',x=>{logs+=x;const found=logs.match(/DevTools listening on (ws:\/\/\S+)/);if(found)resolve(found[1]);});child.on('error',reject);setTimeout(()=>reject(Error('own browser startup timeout')),12000).unref();});
(async()=>{const socket=new WebSocket(await endpoint);await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej;});let id=0;const pending=new Map();socket.onmessage=msg=>{const v=JSON.parse(msg.data);if(v.id){const p=pending.get(v.id);if(p){pending.delete(v.id);v.error?p.reject(Error(v.error.message)):p.resolve(v.result);}}};
 const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params,...(sessionId?{sessionId}:{})}));});
 try{const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});const call=(method,params)=>send(method,params,sessionId);
 await call('Page.enable');await call('Network.enable');await call('Network.setBlockedURLs',{urls:['http://*','https://*']});await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 const results=[];for(const scene of ['focus','rest','review'])for(const large of [false,true]){
 const url=pathToFileURL(path.join(__dirname,'preview.html')).href+`?capture&scene=${scene}`+(large?'&dark&large':'');await call('Page.navigate',{url});
 let probe;for(let n=0;n<25;n++){await new Promise(r=>setTimeout(r,100));const x=await call('Runtime.evaluate',{expression:'document.body?.dataset.qa',returnByValue:true});if(x.result.value){probe=JSON.parse(x.result.value);break;}}
 if(!probe||probe.width!==390||probe.overflow||probe.animations!==1||!probe.paused)throw Error('draft QA failed '+JSON.stringify(probe));
 const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});const name=scene+(large?'-dark-large':'-light')+'-390.png';fs.writeFileSync(path.join(output,name),Buffer.from(shot.data,'base64'));
 const closed=await call('Runtime.evaluate',{expression:"document.getElementById('close').click();JSON.stringify({hidden:document.getElementById('phone').classList.contains('closed'),paused:anim.isPaused})",returnByValue:true});if(!JSON.parse(closed.result.value).hidden||!JSON.parse(closed.result.value).paused)throw Error('close did not stop draft');results.push({...probe,large,screenshot:name,close:true});
 }
 fs.writeFileSync(path.join(output,'preview-qa.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({draftCases:results.length,pass:true,scope:'static HTML draft only'}));
 }finally{await send('Browser.close').catch(()=>{});socket.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
