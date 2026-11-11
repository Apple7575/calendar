// Local visual fixture only. Starts an isolated headless browser and closes only that browser via CDP.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process');
const evidence=path.resolve('.expo/scene-feedback-evidence');fs.mkdirSync(evidence,{recursive:true});
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe',port=Number(process.env.FEEDBACK_CDP_PORT??8898),baseURL=process.env.FEEDBACK_PREVIEW_URL??'http://localhost:8897';
if(!fs.existsSync(chrome))throw new Error('Chrome executable is unavailable');
// Keep Chrome's changing profile outside Metro's watched workspace.
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'felix-scene-feedback-'));
spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking',`--remote-debugging-port=${port}`,`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function poll(fn,ms=20000){const end=Date.now()+ms;while(Date.now()<end){try{const result=await fn();if(result)return result}catch{}await pause(200)}throw new Error('Timed out waiting for local UI')}
async function connect(url){const ws=new WebSocket(url);await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})});let id=0;const pending=new Map();ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const {resolve,reject}=pending.get(m.id);pending.delete(m.id);m.error?reject(new Error(m.error.message)):resolve(m.result)}});return {call:(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}))}),close:()=>ws.close()}}
(async()=>{
 const version=await poll(async()=>{const r=await fetch(`http://127.0.0.1:${port}/json/version`);return r.ok?r.json():null});
 const browser=await connect(version.webSocketDebuggerUrl);let page;
 try{
  const tabs=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();page=await connect(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await page.call('Page.enable');await page.call('Runtime.enable');await page.call('Network.enable');await page.call('Network.setBlockedURLs',{urls:['https://*']});
  await page.call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await page.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const evaluate=async expression=>(await page.call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;
  const results=[];
  for(const mode of ['light','dark','dark-large']){
   await page.call('Page.navigate',{url:baseURL+'/?feedbackPreview=1'+(mode==='light'?'':'&dark=1')});
   await poll(()=>evaluate("document.body?.innerText.includes('전체화면 개발 미리보기')"),240000);
   for(const kind of ['focus-start','focus-rest','review-complete','penalty']){
    await evaluate(`(()=>{const b=[...document.querySelectorAll('[role="button"]')].find(e=>e.textContent.trim()===${JSON.stringify(kind)});if(!b)throw Error('missing button');b.click()})()`);
    await poll(()=>evaluate("document.querySelector('[data-testid=experience-overlay]')?.querySelector('[data-testid^=animal-] svg')"));
    if(mode==='dark-large')await evaluate("(()=>{for(const e of document.querySelectorAll('[data-testid=experience-overlay] [dir=auto]')){const s=getComputedStyle(e);e.style.fontSize=parseFloat(s.fontSize)*1.6+'px';const h=parseFloat(s.lineHeight);if(Number.isFinite(h))e.style.lineHeight=h*1.6+'px'}})()");
    await pause(150);
    const result=await evaluate("(()=>{const m=document.querySelector('[data-testid=experience-overlay]'),buttons=[...m.querySelectorAll('[role=button]')].map(e=>{const r=e.getBoundingClientRect();return {label:e.textContent.trim(),left:r.left,right:r.right,top:r.top,bottom:r.bottom}});return {overlays:document.querySelectorAll('[data-testid=experience-overlay]').length,svg:m.querySelectorAll('svg').length,animals:m.querySelectorAll('[data-testid^=animal-]').length,animalSvg:m.querySelectorAll('[data-testid^=animal-] svg').length,textOverflow:[...m.querySelectorAll('[dir=auto]')].some(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+1}),overflow:document.documentElement.scrollWidth>innerWidth,width:innerWidth,height:innerHeight,text:m.innerText,buttons,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches}})()");
    if(result.overlays!==1||result.animals!==1||result.animalSvg!==1||result.overflow||result.textOverflow||result.buttons.some(b=>b.left<0||b.right>390||b.top<0||b.bottom>844))throw new Error('Invalid overlay layout: '+JSON.stringify(result));
    const shot=await page.call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(evidence,`${kind}-${mode}-390.png`),Buffer.from(shot.data,'base64'));
    await evaluate("[...document.querySelector('[data-testid=experience-overlay]').querySelectorAll('[role=button]')].find(e=>e.textContent.trim()==='닫기').click()");
    await poll(()=>evaluate("!document.querySelector('[data-testid=experience-overlay]')"));
    results.push({kind,mode,...result,closed:true});process.stdout.write(`PASS ${kind} ${mode} 390x844\n`);
   }
  }
  fs.writeFileSync(path.join(evidence,'web-qa.json'),JSON.stringify({fixture:true,realLedger:false,largeText:'web text-only 160% simulation',results},null,2));
 }finally{page?.close();await browser.call('Browser.close').catch(()=>{});browser.close()}
})().catch(e=>{process.stderr.write(e.message+'\n');process.exitCode=1});
