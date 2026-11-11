// Runs against local Expo with a fresh browser context and synthetic ledger only.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const out='.expo/home-earned-today';fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
 for(const minutes of [0,35]){
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='localhost'?r.continue():r.abort());
  await page.addInitScript(minutes=>{const d=new Date(Date.now()-4*36e5),key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
   localStorage.setItem('routine.v1.web-preview',JSON.stringify({version:1,decks:[],words:[],newLimit:10,days:{[key]:{paid:{morning:minutes,words:0,gym:0},morning:[],complete:[],responses:0,studySeconds:0}}}));
   localStorage.setItem('routine.experience.v1',JSON.stringify({motion:false,sound:false,haptics:false}));
  },minutes);
  await page.goto('http://localhost:8188',{waitUntil:'networkidle',timeout:240000});
  const intro=page.getByRole('button',{name:'알겠어요',exact:true});await intro.waitFor();await intro.click();
  await page.getByTestId('home-earned-today').waitFor();
  assert.equal(await page.getByTestId('home-earned-today').innerText(),`오늘 번 시간 +${minutes}분`);
  await page.screenshot({path:`${out}/earned-${minutes}-390.png`});
  await page.getByTestId('home-metrics').evaluate(root=>{
   for(const e of root.querySelectorAll('div,span'))if(Array.from(e.childNodes).some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim())){
    const s=getComputedStyle(e);e.style.fontSize=parseFloat(s.fontSize)*2+'px';if(s.lineHeight!=='normal')e.style.lineHeight=parseFloat(s.lineHeight)*2+'px';
   }
  });
  const metrics=await page.getByTestId('home-metrics').boundingBox(),earned=await page.getByTestId('home-earned-today').boundingBox();
  assert.ok(earned.x>=metrics.x&&earned.x+earned.width<=metrics.x+metrics.width+1,'earned label stays inside metrics');
  await page.screenshot({path:`${out}/earned-${minutes}-large-390.png`});
  await page.getByRole('button',{name:`쓸 수 있는 시간 0분. 오늘 번 시간 +${minutes}분`,exact:true}).click();
  await page.getByText('지금 사용 가능',{exact:true}).waitFor();assert.deepEqual(errors,[]);
  console.log('PASS',minutes,'earned shown beside available, summary opens');await context.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
