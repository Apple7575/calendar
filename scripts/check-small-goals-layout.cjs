// Synthetic records only. Web text enlargement is a stress check, not iOS Dynamic Type verification.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const out='.expo/small-goals-layout';fs.mkdirSync(out,{recursive:true});
const STORE='routine.v1.web-preview',now=Date.now(),iso=ms=>new Date(ms).toISOString();
const title='일본어 책 한 권 읽기',rowTitle='일본어 책 첫 장을 읽고 기억에 남는 문장 세 개 적기';
const data={version:1,decks:[],words:[],newLimit:10,days:{},goals:[{id:'g1',title,why:'',weeklyTargetDays:3,createdAt:iso(now-864e5),updatedAt:iso(now),links:{subjects:[],deckIds:[]}}],smallGoals:[{id:'s1',goalId:'g1',title:rowTitle,dueAt:iso(now+36e5),createdAt:iso(now-864e5)}]};
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
 for(const viewport of [{width:390,height:844},{width:844,height:390}])for(const scale of [1,1.5,2]){
  const context=await browser.newContext({viewport,reducedMotion:'reduce',timezoneId:'Asia/Seoul'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='localhost'?r.continue():r.abort());
  await page.addInitScript(({STORE,data})=>{localStorage.setItem(STORE,JSON.stringify(data));localStorage.setItem('routine.experience.v1',JSON.stringify({motion:false,sound:false,haptics:false}));},{STORE,data});
  await page.goto('http://localhost:8187',{waitUntil:'networkidle',timeout:240000});
  const intro=page.getByRole('button',{name:'알겠어요',exact:true});await intro.waitFor();await intro.click();
  await page.getByRole('tab',{name:'목표',exact:true}).click();
  await page.getByRole('button',{name:title+' 목표 자세히 보기',exact:true}).click();
  const row=page.getByRole('button',{name:new RegExp('^'+rowTitle+',')});await row.click();
  await page.getByRole('button',{name:'한 번 고치기',exact:true}).click();
  await page.getByRole('textbox',{name:'작은 목표 고치기',exact:true}).waitFor();
  if(scale!==1)await page.evaluate(scale=>{
   for(const e of document.querySelectorAll('div,input,span'))if(e.tagName==='INPUT'||Array.from(e.childNodes).some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim())){
    const s=getComputedStyle(e);e.style.fontSize=parseFloat(s.fontSize)*scale+'px';if(s.lineHeight!=='normal')e.style.lineHeight=parseFloat(s.lineHeight)*scale+'px';
   }
  },scale);
  for(const name of ['마감 날짜','마감 시각']){
   const input=page.getByRole('textbox',{name,exact:true});await input.scrollIntoViewIfNeeded();
   const b=await input.boundingBox();assert.ok(b&&b.x>=0&&b.x+b.width<=viewport.width+1,name+' fits width');
  }
  const save=page.getByRole('button',{name:'고치기',exact:true});await save.scrollIntoViewIfNeeded();
  const box=await save.boundingBox();assert.ok(box&&box.height>=44&&box.x>=0&&box.x+box.width<=viewport.width+1,'save reachable');
  await page.screenshot({path:`${out}/${viewport.width}x${viewport.height}-${scale}.png`});
  const saved=await page.evaluate(STORE=>JSON.parse(localStorage.getItem(STORE)),STORE);
  assert.deepEqual(saved.smallGoals,data.smallGoals,'opening edit must not change ledger or small goals');
  assert.deepEqual(errors,[]);
  console.log('PASS',viewport,`web text ${scale}x`, 'edit, date/time, save reachable; no save/complete');await context.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
