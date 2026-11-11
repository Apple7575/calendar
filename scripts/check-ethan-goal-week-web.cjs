// Actual RN-web leaf screens, isolated browser + memory fixture. No real account or persistence.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const origin='http://127.0.0.1:8131';
const out='C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/review/ethan-loading-accent/screen-followup';
fs.mkdirSync(out,{recursive:true});
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const results={viewport:{width:390,height:844},native_iphone_verified:false,fixture:'actual screen components; memory-only data and explicitly settled update Promise',screenshots:[],checks:[],errors:[],blocked:[],sourceSha256:{}};
 try{
  const context=await browser.newContext({viewport:results.viewport,deviceScaleFactor:1,reducedMotion:'reduce'});
  await context.route('**/*',route=>{const url=route.request().url();if(url.startsWith(origin+'/')||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();results.blocked.push(url.split('?')[0]);return route.abort();});
  const page=await context.newPage();page.on('pageerror',e=>results.errors.push(e.message));
  const url=(screen,theme)=>`${origin}/ethan-goal-week-review.html?screen=${screen}&theme=${theme}`;
  async function capture(name){await page.screenshot({path:path.join(out,name),fullPage:false});results.screenshots.push({file:name,sha256:sha(path.join(out,name))});}
  async function open(screen,theme){await page.goto(url(screen,theme),{waitUntil:'domcontentloaded',timeout:180000});await page.getByTestId(screen==='week'?'week-record-accent':'goal-learning-accent').waitFor({timeout:180000});await page.evaluate(()=>document.fonts.ready);}
  for(const theme of ['light','dark']){
   await open('goals',theme);
   const chip=page.getByTestId('goal-learning-accent');
   const goalColor=await chip.evaluate(el=>({background:getComputedStyle(el).backgroundColor,box:el.getBoundingClientRect().toJSON()}));
   assert.equal(goalColor.background,theme==='dark'?'rgb(27, 41, 55)':'rgb(235, 241, 247)');
   assert(goalColor.box.x>=0&&goalColor.box.right<=390);
   assert.equal(await page.getByRole('progressbar').count(),0,'synchronous goal read has no added loader');
   await capture(`${theme}-390-goals.png`);
   await open('week',theme);
   const recordColor=await page.getByTestId('week-record-accent').evaluate(el=>getComputedStyle(el).backgroundColor);
   assert.equal(recordColor,theme==='dark'?'rgb(48, 34, 43)':'rgb(245, 237, 242)');
   await capture(`${theme}-390-week.png`);
   const later=page.getByRole('button',{name:'30분 늦추기',exact:true});
   await later.scrollIntoViewIfNeeded();await later.click();
   const notice=page.getByRole('progressbar',{name:'다음 주 약속 시각을 저장하고 있어요',exact:true});
   await notice.waitFor();await notice.scrollIntoViewIfNeeded();
   assert.equal(await notice.getAttribute('aria-busy'),'true');
   assert(!/\d+%/.test(await notice.innerText()));
   await capture(`${theme}-390-week-saving.png`);
   await page.evaluate(()=>window.__ethanReview.reject());
   await notice.waitFor({state:'detached'});await page.getByText('검수 예시: 저장하지 못했어요.',{exact:true}).waitFor();
   await capture(`${theme}-390-week-error.png`);
   await page.getByRole('button',{name:'30분 늦추기',exact:true}).click();await notice.waitFor();
   await page.evaluate(()=>window.__ethanReview.resolve());
   await notice.waitFor({state:'detached'});
   await page.getByText('다음 주 밤 돌아보기에 미리 골라 둘 시각을 30분 늦췄어요.',{exact:true}).waitFor();
   results.checks.push(`${theme}: actual role chips, real Promise pending/error/retry/success cleanup`);
   await open('week',theme);
   await page.getByRole('button',{name:'이번 주 시작하기',exact:true}).click();
   const save=page.getByRole('button',{name:'주간 점검을 저장하고 있어요',exact:true});
   await save.waitFor();assert.equal(await save.getAttribute('aria-busy'),'true');
   await capture(`${theme}-390-week-submit.png`);
   await page.evaluate(()=>window.__ethanReview.resolve());
   await page.getByTestId('goal-learning-accent').waitFor();
   results.checks.push(`${theme}: existing Action loading/task label and completed navigation`);
   await open('week',theme);await page.getByRole('button',{name:'그대로 두기',exact:true}).click();await notice.waitFor();
   await page.getByRole('button',{name:'닫기',exact:true}).click();await page.getByTestId('goal-learning-accent').waitFor();
   await page.getByTestId('loading-notice').waitFor({state:'detached'});
   assert.equal(await page.getByRole('progressbar',{name:'다음 주 약속 시각을 저장하고 있어요'}).count(),0);
   results.checks.push(`${theme}: leave during pending update removes visible busy notice`);
  }
  assert.equal(results.errors.length,0,results.errors.join('\n'));
  for(const file of ['src/features/routine/GoalHomeScreen.tsx','src/features/routine/WeekCheckScreen.tsx','src/features/routine/LoadingNotice.tsx','src/theme/accentRoles.ts','docs/ethan-loading-accent/GoalWeekPreview.web.tsx'])results.sourceSha256[file]=sha(file);
  results.status='PASS';
 }catch(error){results.status='FAIL';results.failure=error.stack;process.exitCode=1;}
 finally{fs.writeFileSync(path.join(out,'web-result.json'),JSON.stringify(results,null,2));await browser.close();}
 console.log(JSON.stringify({status:results.status,screenshots:results.screenshots.length,checks:results.checks,errors:results.errors,blocked:results.blocked,failure:results.failure},null,2));
})();
