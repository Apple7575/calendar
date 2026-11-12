const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const output=path.resolve(__dirname,'../.expo/tab-response/followup');fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await context.route('**/*',route=>['127.0.0.1','localhost'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
  await context.addInitScript(()=>{
   localStorage.setItem('strange.hint.v1','seen');const raf=requestAnimationFrame.bind(window),cancel=cancelAnimationFrame.bind(window),timers=new Map();let serial=1000000000;
   window.requestAnimationFrame=callback=>{if(!window.__slowTabFrames)return raf(callback);const id=++serial;timers.set(id,setTimeout(()=>{timers.delete(id);raf(callback)},4000));return id};
   window.cancelAnimationFrame=id=>{if(timers.has(id)){clearTimeout(timers.get(id));timers.delete(id)}else cancel(id)};
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:8345/',{timeout:120000});
  await page.getByRole('tab',{name:'학습',exact:true}).waitFor({timeout:180000});
  await page.evaluate(()=>{window.__slowTabFrames=true});
  await page.getByRole('tab',{name:'학습',exact:true}).click();
  const feedback=page.getByTestId('tab-transition-feedback');await feedback.waitFor({timeout:5000});
  assert.equal(await feedback.getAttribute('aria-label'),'학습 불러오는 중');
  assert.equal(await page.getByTestId('entry-welcome-banner').count(),0,'greeting must not overlap loading');
  await page.screenshot({path:path.join(output,'loading-explicit-390.png')});
  assert.equal(await feedback.count(),1,'the tab must still be pending when stack navigation begins');
  await page.getByRole('button',{name:'프로필·설정',exact:true}).click();
  await feedback.waitFor({state:'detached',timeout:3000});
  await page.waitForTimeout(1100);assert.equal(await feedback.count(),0);
  await page.screenshot({path:path.join(output,'stack-blur-no-loading-390.png')});
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify({environment:'actual app Windows Chrome390x844; external requests blocked',delayedFrameFixtureMs:4000,explicitLoadingLabel:true,greetingOverlapsLoading:false,pendingConfirmedBeforeStackNavigation:true,mountedStackBlurClearsFeedback:true,noFeedbackFor1100msAfterBlur:true,errors,native_iphone_verified:false},null,2));
  console.log('PASS actual delayed tab loading -> mounted stack blur clears loading, no late revival');
 }finally{await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1});
