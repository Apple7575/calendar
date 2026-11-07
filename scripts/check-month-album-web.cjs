// 한 달 앨범 카드(S2-07): 기록 > 달력에서 '이 달 카드 저장'을 누르면 1080x1350 PNG가 내려받아지는지 390x844에서 본다.
// 실천한 날이 없는 달(지난 달로 넘김)에는 버튼이 없는지도 본다. 사진첩 저장·추가 전용 권한 창은 iPhone 실기기에서만 확인된다.
// 사용: $env:PREVIEW_PORT='8094'; node scripts/check-month-album-web.cjs [저장할 PNG 경로]
const fs=require('fs'),path=require('path');
const {previewUrl}=require('./lib/preview-url.cjs');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const DEMO='routine.v1.web-priority-demo',errors=[],report={};
const check=(ok,m)=>{if(!ok)errors.push(m)};
const outFile=process.argv[2]||path.join(__dirname,'..','month-album-web.png');

(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',acceptDownloads:true});
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push('pageerror: '+e.message));
 if(process.env.DEBUG)page.on('console',m=>console.log('console',m.type(),m.text().slice(0,300)));
 const dialogs=[];page.on('dialog',d=>{dialogs.push(d.message());void d.dismiss();});
 await page.clock.install({time:new Date(2026,10,20,13,0)});
 await page.goto(previewUrl('/?priorityDemo=1'),{waitUntil:'networkidle',timeout:300000});
 await page.waitForFunction(k=>!!localStorage.getItem(k),DEMO,{timeout:30000});
 // 이번 달 실천한 날 3개를 만들어 둔다(아침 루틴 작게: 5분 지급 기록).
 await page.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));d.days=d.days||{};for(const key of ['2026-11-02','2026-11-03','2026-11-10']){const day=d.days[key]||{};d.days[key]={...day,paid:{morning:5,words:0,gym:0,...(day.paid||{}),morning:5},morning:day.morning||[true,true]};}localStorage.setItem(k,JSON.stringify(d));},DEMO);
 await page.reload({waitUntil:'networkidle'});await page.waitForTimeout(1200);
 const week=page.getByRole('heading',{name:'주간 점검',exact:true});
 if(await week.waitFor({timeout:3000}).then(()=>true,()=>false)){await page.getByRole('button',{name:'닫기',exact:true}).last().click();await page.waitForTimeout(400);}
 try{
  await page.getByRole('tab',{name:'기록',exact:true}).click();await page.waitForTimeout(600);
  const tab=page.getByRole('tab',{name:'달력',exact:true});if(await tab.count())await tab.click();
  const button=page.getByRole('button',{name:'이 달 카드 저장',exact:true});
  await button.waitFor({timeout:15000});
  await button.scrollIntoViewIfNeeded();
  await page.screenshot({path:outFile.replace(/\.png$/,'-screen.png')});
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:20000}),button.click()]);
  report.file=download.suggestedFilename();
  await download.saveAs(outFile);
  const buf=fs.readFileSync(outFile);
  report.size=[buf.readUInt32BE(16),buf.readUInt32BE(20)];
  check(report.file==='month-album-2026-11.png','파일 이름 '+report.file);
  check(report.size[0]===1080&&report.size[1]===1350,'크기 '+report.size);
  await page.waitForTimeout(400);
  check(await page.getByText('카드 그림을 내려받았어요.',{exact:true}).isVisible(),'내려받은 뒤 안내가 없음');
  check(dialogs.length===0,'웹에서 알림창이 뜸 '+JSON.stringify(dialogs));
  // 지난 달(실천 기록 없음 가정)로 가면 버튼이 사라진다.
  for(let i=0;i<3;i++){await page.getByRole('button',{name:'〈 이전',exact:true}).click();await page.waitForTimeout(500);}
  report.augustButton=await page.getByRole('button',{name:'이 달 카드 저장',exact:true}).count();
  check(report.augustButton===0,'실천 없는 달에 버튼이 보임');
 }catch(e){errors.push(String(e.message).split('\n')[0])}
 await browser.close();
 console.log(JSON.stringify(report));
 if(errors.length){console.error('FAIL\n'+errors.join('\n'));process.exit(1)}
 console.log('PASS check-month-album-web');
})();
