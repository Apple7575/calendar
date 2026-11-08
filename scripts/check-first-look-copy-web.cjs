// 처음 쓰는 사람 설명(BL-08): 새 사용자 오늘 탭에서 칩 이름 3개, 개념 한 줄(두 줄 이하), 스크린타임 연결 전 줄(두 줄 이하),
// 첫 공부 준비 폼과 시작 전 카드의 필기 사진 안내를 390x844에서 본다. iOS 실기기 글자 크기·Dynamic Type은 따로 확인해야 한다.
// 사용: $env:PREVIEW_PORT='8094'; node scripts/check-first-look-copy-web.cjs [캡처 폴더]
const path=require('path');
const {previewUrl}=require('./lib/preview-url.cjs');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const out=process.argv[2]||path.join(__dirname,'..');
const errors=[],report={};const check=(ok,m)=>{if(!ok)errors.push(m)};
const lines=async loc=>loc.evaluate(e=>{const lh=parseFloat(getComputedStyle(e).lineHeight)||16;return Math.round(e.getBoundingClientRect().height/lh);});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const page=await context.newPage();page.on('pageerror',e=>errors.push('pageerror: '+e.message));
 await page.clock.install({time:new Date(2026,10,7,13,0)});
 try{
  await page.goto(previewUrl('/'),{waitUntil:'networkidle',timeout:300000});await page.waitForTimeout(2500);
  for(const name of ['연속 실천','쓸 수 있는 시간','쓸 수 있는 돈'])check(await page.getByText(name,{exact:true}).first().isVisible(),'칩 이름 없음: '+name);
  const concept=page.getByTestId('home-concept');
  check(await concept.isVisible(),'개념 한 줄 없음');
  report.concept=await concept.innerText();report.conceptLines=await lines(concept);
  check(report.conceptLines<=2,'개념 한 줄이 '+report.conceptLines+'줄');
  const st=page.getByText(/^스크린타임 연결 전 · /).first();
  report.screenTimeLines=await lines(st);check(report.screenTimeLines<=2,'스크린타임 줄이 '+report.screenTimeLines+'줄');
  await page.screenshot({path:path.join(out,'today.png')});
  await page.getByRole('button',{name:'오늘의 첫 행동 정하기',exact:true}).click();await page.waitForTimeout(1200);
  const note=page.getByText('끝나면 필기 사진 한 장으로 마쳐요. 공부한 증거예요.',{exact:true}).first();
  await note.scrollIntoViewIfNeeded();check(await note.isVisible(),'준비 폼에 사진 안내 없음');report.editorLines=await lines(note);
  await page.screenshot({path:path.join(out,'plan-editor.png')});
  // 준비해 두고 오늘 탭으로 돌아오면, 시작 전 카드에도 같은 안내가 보인다.
  await page.reload({waitUntil:'networkidle'});await page.waitForTimeout(2000);
  await page.getByRole('button',{name:'오늘의 첫 행동 정하기',exact:true}).click();await page.waitForTimeout(1200);
  await page.getByText('예시로 시작 · 저장 전 수정 가능',{exact:true}).click();await page.waitForTimeout(600);
  await page.getByText('이대로 준비해 두기',{exact:false}).last().click();await page.waitForTimeout(2000);
  const card=page.getByText('끝나면 필기 사진 한 장으로 마쳐요.',{exact:false}).last().first();
  await card.scrollIntoViewIfNeeded().catch(()=>{});
  check(await card.isVisible(),'시작 전 카드에 사진 안내 없음');report.cardLines=await lines(card).catch(()=>null);
  await page.screenshot({path:path.join(out,'mission-card.png')});
 }catch(e){errors.push(String(e.message).split('\n')[0])}
 await browser.close();console.log(JSON.stringify(report));
 if(errors.length){console.error('FAIL\n'+errors.join('\n'));process.exit(1)}
 console.log('PASS check-first-look-copy-web');
})();
