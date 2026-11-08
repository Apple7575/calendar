// BL-41: "이상해요" 여는 길이 스크롤·확대와 겹치지 않는지 웹에서 본다(결정 #40, 실기기 전에).
// 두 손가락 0.8초 → 시트 / 두 손가락 벌리기(확대) → 시트 없음 / 한 손가락 끌기(스크롤) → 스크롤되고 시트 없음 /
// 짧게 두 손가락 톡(0.3초) → 시트 없음 / 화면 제목 길게 → 시트. 390×844, 터치 기기(CDP Input.dispatchTouchEvent).
// 스크롤: headless Chrome은 RN-web 스크롤을 터치로 움직이지 못한다(이상해요 손잡이를 뺀 대조 실행에서도 0→0, 11/8).
// 그래서 "터치를 가져가지 않는다"를 직접 본다: 모든 touchstart/touchmove가 defaultPrevented=false인지(Sophie 낮음3).
// 사용: $env:PREVIEW_PORT='8131'; node scripts/check-strange-web.cjs [캡처 폴더]
const path=require('path'),fs=require('fs');
const {previewUrl}=require('./lib/preview-url.cjs');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const out=process.argv[2]||path.join(__dirname,'..');fs.mkdirSync(out,{recursive:true});
const errors=[],notes=[];const check=(ok,m)=>{if(!ok)errors.push(m)};
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});
 const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 await ctx.addInitScript(()=>{try{localStorage.setItem('strange.hint.v1','seen')}catch(e){}
  window.__blocked=0;window.__seen=0;for(const t of ['touchstart','touchmove'])window.addEventListener(t,e=>{window.__seen++;if(e.defaultPrevented)window.__blocked++;});});
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push('pageerror: '+e.message));
 const cdp=await ctx.newCDPSession(page);
 const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],i)=>({x,y,id:i}))});
 const sheetOpen=async()=>(await page.getByTestId('strange-sheet').count())>0&&await page.getByTestId('strange-sheet').first().isVisible();
 const closeSheet=async()=>{if(await sheetOpen()){await page.getByText('닫기',{exact:true}).last().click();await page.waitForTimeout(500);}};
 await page.goto(previewUrl('/'),{waitUntil:'networkidle',timeout:300000});await page.waitForTimeout(2500);

 // 5) 화면 제목 길게 → 시트 (학습 탭: Page 제목이 있는 화면)
 await page.getByRole('tab',{name:/학습/}).first().tap();await page.waitForTimeout(1500);
 const title=page.getByTestId('page-title').first();
 if(await title.count()){const box=await title.boundingBox();
  // RN-web Pressable 길게 누르기는 포인터 이벤트로 온다. CDP 날 터치는 포인터를 만들지 않아(대조: 마우스 열림, 날 터치 안 열림) 마우스로 누른다. 손가락 길게는 실기기 확인표에서 본다.
  await page.mouse.move(box.x+20,box.y+box.height/2);await page.mouse.down();await page.waitForTimeout(900);await page.mouse.up();await page.waitForTimeout(700);
  const ok=await sheetOpen();notes.push('제목 길게: '+(ok?'열림':'안 열림'));check(ok,'제목 길게 누르기에 시트가 안 열림(웹)');
  await page.screenshot({path:path.join(out,'strange-title.png')});await closeSheet();
 }else check(false,'제목(heading)을 찾지 못함');

 await page.goto(previewUrl('/'),{waitUntil:'networkidle',timeout:300000});await page.waitForTimeout(2500);
 // 1) 두 손가락 0.8초 → 시트
 await touch('touchStart',[[120,400],[260,400]]);await page.waitForTimeout(1000);await touch('touchEnd',[]);await page.waitForTimeout(600);
 check(await sheetOpen(),'두 손가락 0.8초에 시트가 안 열림');
 check(await page.getByText('알 수 없는 화면').count()===0,'시트의 지금 화면이 비어 있음(첫 화면 기록 안 됨)');
 await page.screenshot({path:path.join(out,'strange-twofinger.png')});
 await closeSheet();

 // 2) 짧은 두 손가락 톡(0.3초) → 없음
 await touch('touchStart',[[120,400],[260,400]]);await page.waitForTimeout(300);await touch('touchEnd',[]);await page.waitForTimeout(900);
 check(!(await sheetOpen()),'짧은 두 손가락 톡에도 시트가 열림');await closeSheet();

 // 3) 두 손가락 벌리기(확대 동작) → 없음
 await touch('touchStart',[[150,400],[240,400]]);
 for(let i=1;i<=8;i++){await touch('touchMove',[[150-i*8,400],[240+i*8,400]]);await page.waitForTimeout(100);}
 await page.waitForTimeout(300);await touch('touchEnd',[]);await page.waitForTimeout(600);
 check(!(await sheetOpen()),'두 손가락 벌리기(확대)에 시트가 열림');await closeSheet();

 // 4) 한 손가락 끌기(스크롤 동작) → 시트 없음, 그리고 지금까지 모든 터치가 막히지 않았는지
 await touch('touchStart',[[200,650]]);for(let i=1;i<=10;i++){await touch('touchMove',[[200,650-i*35]]);await page.waitForTimeout(40);}
 await touch('touchEnd',[]);await page.waitForTimeout(900);
 check(!(await sheetOpen()),'한 손가락 끌기에 시트가 열림');await closeSheet();
 const {seen,blocked}=await page.evaluate(()=>({seen:window.__seen,blocked:window.__blocked}));notes.push(`터치 ${seen}개 중 막힌 것 ${blocked}`);
 check(seen>10&&blocked===0,`터치를 가져감(preventDefault) ${blocked}/${seen}`);

 // 6) 시트 안: 캡처 스위치는 웹에서 잠김(찍을 수 없음), 보내기 버튼 없음
 await touch('touchStart',[[120,400],[260,400]]);await page.waitForTimeout(1000);await touch('touchEnd',[]);await page.waitForTimeout(600);
 if(await sheetOpen()){check(await page.getByText('이 화면은 찍을 수 없어요').count()>0,'웹 캡처 안내 없음');check(await page.getByText('보내기',{exact:true}).count()===0,'보내기 버튼이 있음');}
 const sw=await page.evaluate(()=>document.documentElement.scrollWidth);check(sw<=390,'가로 넘침 '+sw);
 await ctx.close();await b.close();
 console.log((errors.length?'FAIL\n'+errors.join('\n'):'OK 두 손가락 0.8초 열림 · 짧은 톡/벌리기/한 손가락 끌기는 안 열림 · 터치 막음 0 · 제목 길게 열림 · 보내기 없음 · 페이지 오류 0')+'\n'+notes.join(' · '));
 process.exitCode=errors.length?1:0;})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
