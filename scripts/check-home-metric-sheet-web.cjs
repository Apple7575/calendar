// BL-20·BL-18: 홈 숫자 3개(이름 보임) → 요약 시트 → 자세히(공통 틀, ← 하나)를 390×844 라이트·다크로 본다.
// 사용: $env:PREVIEW_PORT='8094'; node scripts/check-home-metric-sheet-web.cjs [캡처 폴더]
const path=require('path'),fs=require('fs');
const {previewUrl}=require('./lib/preview-url.cjs');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const out=process.argv[2]||path.join(__dirname,'..');fs.mkdirSync(out,{recursive:true});
const errors=[];const check=(ok,m)=>{if(!ok)errors.push(m)};
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});
 for(const [theme,hour,id] of [['light',13,'routine'],['dark',22,'dark']]){
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
  await ctx.addInitScript(t=>{try{localStorage.setItem('theme.id.v2',t)}catch(e){}},id);
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(theme+' pageerror: '+e.message));
  await page.clock.install({time:new Date(2026,10,9,hour,0)});
  const home=async()=>{await page.goto(previewUrl('/'),{waitUntil:'networkidle',timeout:300000});await page.waitForTimeout(2000)};
  await home();
  for(const name of ['연속 실천','쓸 수 있는 시간','쓸 수 있는 돈'])check(await page.getByText(name,{exact:true}).first().isVisible(),theme+' 칩 이름 없음: '+name);
  await page.screenshot({path:path.join(out,`home-${theme}.png`),clip:{x:0,y:0,width:390,height:300}});
  for(const [i,[chip,detail]] of [['연속 실천','연속 실천'],['쓸 수 있는 시간','시간 보관함'],['쓸 수 있는 돈','돈 보상 지갑']].entries()){
   if(i)await home();
   await page.getByRole('button',{name:new RegExp('^'+chip)}).first().click();await page.waitForTimeout(800);
   const sheet=page.getByTestId('metric-sheet');check(await sheet.isVisible(),theme+' 시트 안 열림: '+chip);
   const box=await sheet.boundingBox();check(box&&box.y>80&&box.y+box.height<=845,theme+' 시트 위치 '+JSON.stringify(box));
   await page.screenshot({path:path.join(out,`sheet-${i}-${theme}.png`)});
   await page.getByText('자세히 보기',{exact:true}).last().click();await page.waitForTimeout(1200);
   check(await page.getByText(detail,{exact:true}).last().isVisible(),theme+' 자세히 화면 제목 없음: '+detail);
   check(await page.getByRole('button',{name:'뒤로'}).count()>0,theme+' ← 없음: '+detail);
   check(await page.getByRole('button',{name:'닫기',exact:true}).count()===0,theme+' 닫기가 남음: '+detail);
   const sw=await page.evaluate(()=>document.documentElement.scrollWidth);check(sw<=390,theme+' 가로 넘침 '+sw);
   await page.screenshot({path:path.join(out,`detail-${i}-${theme}.png`)});
  }
  await ctx.close();}
 await b.close();
 console.log(errors.length?'FAIL\n'+errors.join('\n'):'OK 칩 이름 3개 · 시트 3개 · 자세히 3개(← 하나, 닫기 없음, 가로 넘침 없음) · 라이트·다크 · 페이지 오류 0');
 process.exitCode=errors.length?1:0;})();
