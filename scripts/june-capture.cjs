// BL-62 빌드 전후 화면 모음. 쓰는 법: node gallery.cjs shoot b56 / node gallery.cjs page b55 b56
// 8300 /design-files는 한 단계만 열어서 그림은 build-56/ 안에 납작하게 둔다: b56-light-01.png
// 리뷰 사본에 App.web.tsx 훅(__juneNav) 필요. 웹 화면 비교이고 실기기 사진이 아니다.
const fs=require('fs');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const OUT=require('./june-gallery.cjs').OUT+'/';fs.mkdirSync(OUT,{recursive:true});
const NAMES={'01':'홈 위쪽 · 08:00 처음 쓰는 날','02':'홈 위쪽 · 22:30 예시 기록(다 끝난 날 근사)','03':'아침 루틴 시작 전 · 08:00','04':'아침 루틴 단계 · 08:00 1번째','05':'아침 루틴 완료 · 작게 완료','06':'저녁 루틴 단계 · 22:30 밤 테마','07':'학습 > 단어 · 14:00','08':'학습 > 집중 · 14:00','09':'큰 집중 타이머 · 시작 30초 뒤','10':'학습 > 말하기 · 20:00','11':'목표 탭 · 14:00','12':'시간 보관함 · 14:00'};
const [mode,a,b2]=process.argv.slice(2);
async function shoot(build){
 const b=await chromium.launch({channel:'chrome',headless:true});const log=[];
 const ONLY=process.env.ONLY;let seq=0;const run=async(theme,tn,time,query,steps)=>{const idx=seq++%8;if(ONLY&&!ONLY.split(',').includes(String(idx)))return;
  const ctx=await b.newContext({viewport:{width:process.env.LANDSCAPE?844:390,height:process.env.LANDSCAPE?390:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>/^https?:\/\/(localhost|127\.0\.0\.1):8097\//.test(r.request().url())?r.continue():r.abort());
  await ctx.addInitScript(t=>{try{if(!sessionStorage.getItem('g')){sessionStorage.setItem('g','1');localStorage.setItem('theme.id.v2',t);localStorage.setItem('strange.hint.v1','seen');}}catch(e){}},theme);
  const p=await ctx.newPage();await p.clock.install({time:new Date(`2026-11-11T${time}:00+09:00`)});
  await p.goto('http://localhost:8097/'+query,{waitUntil:'networkidle',timeout:300000});await p.waitForTimeout(5000);
  const shot=async n=>{await p.waitForTimeout(800);if(process.env.SCALE)await require('./june-audit-tools.cjs').scale(p,Number(process.env.SCALE));await p.screenshot({path:`${OUT}${build}-${tn}-${n}.png`});log.push(`${build} ${tn} ${n} ok`);if(process.env.SCALE)await require('./june-audit-tools.cjs').restore(p);};
  const nav=async(r,q)=>require('./june-gallery.cjs').navigate(p,r,q);
  const text=async(t,o={})=>{await p.getByText(t,o).first().click({timeout:6000});await p.waitForTimeout(1500);};
  const btn=async t=>{await p.getByRole('button',{name:t}).last().click({timeout:8000});await p.waitForTimeout(1800);};
  try{await steps({p,shot,nav,text,btn});}catch(e){log.push(`${build} ${tn} 실패: ${e.message.split('\n')[0].slice(0,120)}`);}
  await ctx.close();};
 for(const [theme,tn] of [['routine','light'],['dark','dark']]){
  await run(theme,tn,'08:00','',async({shot})=>{await shot('01');});
  await run(theme,tn,'22:30','?showcase=1',async({shot})=>{await shot('02');});
  await run(theme,tn,'08:00','',async({p,shot,nav,btn})=>{await nav('GuidedRoutine',{slot:'morning'});await shot('03');const small=p.getByText('오늘은 작게',{exact:true}).last();if(await small.count()){await small.click({timeout:6000}).catch(()=>{});await p.waitForTimeout(1200);}await btn(/루틴 시작/);await shot('04');
   for(let i=0;i<6;i++){const l=p.getByText('이 행동 마쳤어요',{exact:true});if(!(await l.count()))break;await l.first().click({timeout:6000});await p.waitForTimeout(2200);await p.clock.runFor(3000);}
   await p.waitForTimeout(2000);await shot('05');});
  await run(theme,tn,'22:30','',async({shot,nav,btn})=>{await nav('GuidedRoutine',{slot:'evening'});await btn(/루틴 시작/);await shot('06');});
  await run(theme,tn,'14:00','',async({p,shot,text,btn})=>{await text('학습',{exact:true});await p.waitForTimeout(1500);await shot('07');await text('집중',{exact:true});await p.waitForTimeout(1500);await shot('08');
   await btn('전기공사기사 실기');await p.getByLabel('오늘 공부 계획',{exact:true}).first().click({timeout:6000});await p.keyboard.type('회로 문제 풀이 세 개를 먼저 끝내고 오답을 정리한다');await p.waitForTimeout(600);await btn('계획 저장');await p.waitForTimeout(4000);await btn(/분까지 집중 시작/);await p.waitForTimeout(3000);await p.clock.runFor(30000);await shot('09');});
  await run(theme,tn,'20:00','',async({p,shot,text})=>{await text('학습',{exact:true});await p.waitForTimeout(1500);await text('말하기',{exact:true});await p.waitForTimeout(2500);await shot('10');});
  await run(theme,tn,'14:00','',async({shot,nav})=>{await nav('Main',{screen:'GoalTab'});await shot('11');});
  await run(theme,tn,'14:00','',async({shot,nav})=>{await nav('TimeWallet');await shot('12');});
 }
 fs.appendFileSync(OUT+build+'-shoot.log',log.join('\n')+'\n');console.log(log.filter(l=>!l.endsWith('ok')).join('\n')||'all ok',log.length);await b.close();
}
async function page(oldB,newB){
 const b=await chromium.launch({channel:'chrome',headless:true});const p=await b.newPage();const files=new Set(fs.readdirSync(OUT));
 const uri=f=>'data:image/png;base64,'+fs.readFileSync(OUT+f).toString('base64');
 const diff=(x,y)=>p.evaluate(async([x,y])=>{const load=s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=s});const [a,b]=await Promise.all([load(x),load(y)]);const W=195,H=422;const g=i=>{const c=document.createElement('canvas');c.width=W;c.height=H;const k=c.getContext('2d');k.drawImage(i,0,0,W,H);return k.getImageData(0,0,W,H).data};const A=g(a),B=g(b);let n=0;for(let i=0;i<A.length;i+=4)if(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2])>48)n++;return n/(W*H)*100;},[x,y]);
 const rows=[];
 for(const id of Object.keys(NAMES)){let max=null;const cell={};
  for(const t of ['light','dark']){const o=`${oldB}-${t}-${id}.png`,n=`${newB}-${t}-${id}.png`;cell[t]={o:files.has(o)?o:null,n:files.has(n)?n:null};if(cell[t].o&&cell[t].n){const d=await diff(uri(o),uri(n));max=Math.max(max??0,d);}}
  rows.push({id,name:NAMES[id],cell,max});}
 await b.close();
 const badge=m=>m===null?'<span class="bd none">비교 못 함</span>':m<0.5?'':m<5?`<span class="bd s">조금 ${m.toFixed(1)}%</span>`:`<span class="bd l">많이 ${m.toFixed(1)}%</span>`;
 const im=(f,al)=>f?`<a href="${f}" target="_blank" rel="noopener"><img loading="lazy" src="${f}" alt="${al}" width="195"></a>`:'<div class="no">못 찍음</div>';
 const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>빌드 전후 화면</title><style>
body{margin:0;background:#F8F5EE;color:#29261D;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;word-break:keep-all;padding:20px}h1{font-size:22px;margin:0 0 6px}.sub{font-size:14px;color:#6A6658;margin:0 0 14px;line-height:1.5;max-width:900px}
label{font-size:14px;font-weight:700;display:inline-flex;gap:6px;align-items:center;min-height:44px}.row{background:#FFFDF9;border:1px solid #E9E4D8;border-radius:16px;padding:14px;margin:12px 0;width:fit-content;max-width:100%;box-sizing:border-box}.tt{font-size:15px;font-weight:800;margin-bottom:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.grid{display:grid;grid-template-columns:repeat(4,195px);gap:10px;overflow-x:auto}.grid b{font-size:12px;color:#6A6658;font-weight:600}.grid img{display:block;border-radius:12px;border:1px solid #E9E4D8}.no{width:195px;height:422px;border-radius:12px;background:#F2EEE4;display:flex;align-items:center;justify-content:center;font-size:13px;color:#6A6658}
.bd{font-size:12px;font-weight:700;padding:3px 8px;border-radius:999px}.bd.s{background:#E9F0D9;color:#3E6A2A}.bd.l{background:#FFF4DF;color:#85570F}.bd.none{background:#F2EEE4;color:#6A6658}
body.only .same{display:none}</style></head><body><h1>빌드 55 → 56 화면 모음</h1><p class="sub">웹 미리보기로 두 커밋(빌드 55 817a0583, 빌드 56 6dc7ab66)을 같은 시각에 찍은 비교예요. 실기기 사진이 아니에요. 배지는 바뀐 픽셀 비율(라이트·다크 중 큰 값)이고 0.5% 미만이면 숨겨요. 그림을 누르면 원래 크기로 열려요.</p><label><input type="checkbox" onchange="document.body.classList.toggle('only',this.checked)">바뀐 화면만 보기</label>
${rows.map(r=>`<section class="row ${r.max!==null&&r.max<0.5?'same':''}"><div class="tt">${r.id} ${r.name} ${badge(r.max)}</div><div class="grid"><b>지난 빌드 · 라이트</b><b>이번 빌드 · 라이트</b><b>지난 빌드 · 다크</b><b>이번 빌드 · 다크</b>${im(r.cell.light.o,r.name+' 지난 라이트')}${im(r.cell.light.n,r.name+' 이번 라이트')}${im(r.cell.dark.o,r.name+' 지난 다크')}${im(r.cell.dark.n,r.name+' 이번 다크')}</div></section>`).join('')}
</body></html>`;
 fs.writeFileSync(OUT+'index.html',html);console.log(rows.map(r=>r.id+':'+(r.max===null?'none':r.max.toFixed(1))).join(' '));
}
(mode==='shoot'?shoot(a):page(a,b2)).catch(e=>{console.error(e);process.exit(1)});
