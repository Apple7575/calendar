const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const output=path.resolve(__dirname,'../.expo/tab-response');fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'});
  await context.route('**/*',route=>['127.0.0.1','localhost'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
  await context.addInitScript(()=>{
   localStorage.setItem('strange.hint.v1','seen');
   const raf=requestAnimationFrame.bind(window),cancel=cancelAnimationFrame.bind(window),timers=new Map();let serial=1000000000;
   window.requestAnimationFrame=callback=>{if(!window.__slowTabFrames)return raf(callback);const id=++serial;timers.set(id,setTimeout(()=>{timers.delete(id);raf(callback)},300));return id};
   window.cancelAnimationFrame=id=>{if(timers.has(id)){clearTimeout(timers.get(id));timers.delete(id);}else cancel(id)};
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:8345/',{waitUntil:'domcontentloaded',timeout:120000});
  await page.getByTestId('entry-welcome-banner').waitFor({timeout:180000});
  await page.screenshot({path:path.join(output,'welcome-390.png')});
  await page.getByTestId('entry-welcome-banner').waitFor({state:'detached',timeout:5000});
  const tabs=['\ud559\uc2b5','\ubaa9\ud45c','\uae30\ub85d','\uc624\ub298'];
  for(let turn=0;turn<2;turn++)for(const tab of tabs)await page.getByRole('tab',{name:tab,exact:true}).click();
  assert.equal(await page.getByTestId('entry-welcome-banner').count(),0);
  await page.screenshot({path:path.join(output,'rapid-tabs-390.png')});
  await page.evaluate(()=>{window.__slowTabFrames=true});
  await page.getByRole('tab',{name:tabs[0],exact:true}).click();
  await page.getByTestId('tab-transition-feedback').waitFor({timeout:5000});
  await page.screenshot({path:path.join(output,'delayed-readiness-spinner-390.png')});
  await page.evaluate(()=>{window.__slowTabFrames=false});
  await page.getByTestId('tab-transition-feedback').waitFor({state:'detached',timeout:5000});
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify({environment:'actual app / Windows Chrome390x844 / external requests blocked',rapidTabSwitches:8,welcomeOnceAndDisappeared:true,welcomeReplayedOnTabs:false,delayedFeedbackShownAndCleared:true,delayedFeedbackFixture:'requestAnimationFrame delayed300ms in fresh browser only; not native speed or JS-blocked-paint evidence',errors,native_iphone_verified:false},null,2));
  console.log('PASS: actual app8 tab switches; welcome once; synthetic delayed-frame spinner shown/cleared; no page errors');
 }finally{await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1});
