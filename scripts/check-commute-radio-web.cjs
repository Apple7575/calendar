const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const out=path.resolve(__dirname,'../.expo/commute-radio');
(async()=>{
 fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Seoul'});
  await context.route('**/*',r=>['localhost','127.0.0.1'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  await context.addInitScript(()=>{
   localStorage.setItem('strange.hint.v1','seen');
   window.__radioAudio=[];
   const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(!window.__radioAudio.includes(this))window.__radioAudio.push(this);return play.call(this)};
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8351/?studyDemo=1',{timeout:180000});
  await page.getByText('정답 보기',{exact:true}).waitFor({timeout:180000});
  await page.evaluate(()=>{
   const key='routine.v1.web-study-demo',data=JSON.parse(localStorage.getItem(key));
   const words=data.words.filter(w=>w.kind!=='sentence').slice(0,2),ids=words.map(w=>w.id);
   for(const w of words){w.card.state=2;w.card.reps=3;w.card.due=new Date(Date.now()-86400000).toISOString()}
   for(const day of Object.values(data.days)){if(day.plan){day.plan.reviewIds=ids;day.plan.newIds=(day.plan.newIds||[]).filter(id=>!ids.includes(id))}}
   localStorage.setItem(key,JSON.stringify(data));
  });
  await page.reload();await page.getByText('正解',{exact:true}).count();
  await page.getByText('닫기',{exact:true}).first().click();
  await page.getByText('학습',{exact:true}).last().click();
  await page.getByText('듣기 · 오늘 복습 2장',{exact:true}).click();
  await page.getByRole('radio',{name:'단어 + 예문',exact:true}).waitFor();
  assert.equal(await page.getByRole('radio').count(),7);
  await page.getByRole('radio',{name:'1.2배속',exact:true}).click();
  assert.equal(await page.getByRole('radio',{name:'1.2배속',exact:true}).getAttribute('aria-checked'),'true');
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('routine.v1.web-study-demo')));
  await page.screenshot({path:path.join(out,'controls-390.png')});
  await page.getByRole('button',{name:'듣기 시작 · 2장',exact:true}).click();
  const playing=()=>page.waitForFunction(()=>window.__radioAudio.some(a=>!a.paused&&!a.muted&&a.volume>0&&a.currentTime>0),{},{timeout:30000});
  await playing();
  assert.match(await page.locator('body').innerText(),/단어 뜻 · /);
  const sample=await page.evaluate(()=>window.__radioAudio.filter(a=>!a.paused&&a.volume>0).map(a=>({rate:a.playbackRate,position:a.currentTime,paused:a.paused,muted:a.muted,volume:a.volume})));
  assert.ok(sample.some(a=>Math.abs(a.rate-1.2)<.01));
  await page.getByRole('switch',{name:'한국어 뜻과 예문 해석 보기',exact:true}).click();
  assert.doesNotMatch(await page.locator('body').innerText(),/단어 뜻 · /);
  await page.getByRole('switch',{name:'한국어 뜻과 예문 해석 보기',exact:true}).click();
  for(let i=0;i<3;i++){
   await page.getByRole('button',{name:'일시정지',exact:true}).click();
   await page.getByRole('button',{name:'이어 듣기',exact:true}).click();
   await playing();
  }
  await page.screenshot({path:path.join(out,'playing-390.png')});
  await page.getByText('그만 듣기',{exact:true}).click();
  await page.waitForFunction(()=>window.__radioAudio.every(a=>a.paused));
  await page.getByRole('radio',{name:'예문만',exact:true}).click();
  await page.getByRole('button',{name:'듣기 시작 · 2장',exact:true}).click();await playing();
  assert.match(await page.locator('body').innerText(),/예문 해석 · /);
  await page.getByText('그만 듣기',{exact:true}).click();await page.waitForFunction(()=>window.__radioAudio.every(a=>a.paused));
  const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('routine.v1.web-study-demo')));
  assert.deepEqual(after.words,before.words);assert.deepEqual(after.days,before.days);assert.equal(after.wallet,before.wallet);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({fakeFixtureOnly:true,blockedExternalNetwork:true,pauseResumeCycles:3,realMediaClockAdvanced:true,rate:sample,koreanToggle:true,sentenceOnly:true,learningDataUnchanged:true,errors,native_iphone_verified:false,physicalAudibilityVerified:false},null,2));
  console.log('PASS: real web media clock, 3 pause/resume cycles, rate, sentence-only, Korean toggle, unchanged study fixture');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
