const fs=require('fs');
const path=require('path');
const {OUT,launch,navigate}=require('./june-gallery.cjs');
const DIR=path.join(OUT,process.env.AUDIT_DIR||'accessibility'); fs.mkdirSync(DIR,{recursive:true});
// Parameters are synthetic, created here. Never load personal backups or signed-in data.
const screens=[
 ['Today','Main',{screen:'Today'}],['Study','Main',{screen:'Study'}],['Goals','Main',{screen:'GoalTab'}],['Records','Main',{screen:'Records'}],
 ...['RoutineBackup','SettingsHub','ExperienceSettings','TimeWallet','MoneyWallet','StreakDetail','RoutineSetup','HabitOrderSettings','StudySettings','StudyPreferences','StudyHistory','StudyLog','StudyForecast','DailyTimeline','FriendAlbum','SavedStudy','CommuteRadio','LongRadio','JapaneseQuiz','SpeakingPack','SpeakingImport','SpeakingSession','BookStudy','FocusTimer','PriorityPlan','PriorityPause','WeekCheck','NightReflection','NextStudy','BuildCheck','SpeechBench','UseGate','AiUsage','EmergencyUnlock','StrangeList','RoutineHistory','RoutineMorning','RoutineWorkout','JapaneseSample','ConceptLab'].map(x=>[x,x]),
 ['GuidedMorning','GuidedRoutine',{slot:'morning'}],['GuidedEvening','GuidedRoutine',{slot:'evening'}],
 ['WordSession','RoutineStudySession',{level:'full'}],['DiaryDetail','DiaryDetail',{date:'2026-11-11'}],['DayDetail','DayDetail',{date:'2026-11-11'}],['DiaryEdit','DiaryEdit',{date:'2026-11-11'}],['DiaryListen','DiaryListen',{text:'오늘은 차분히 한 걸음 걸었어요.'}],['PhotoViewer','PhotoViewer',{photos:[],index:0}],
 ['GoalDetail','GoalDetail',{goalId:'june-synthetic-no-goal'}],['StrangeDetail','StrangeDetail',{id:'june-synthetic-no-issue'}],['DeckCards','DeckCards',{deckId:'june-synthetic-no-deck'}],['EarnedReward','EarnedReward',{id:'june-visual-only',kind:'plan',minutes:0,cash:0,cashEnabled:false,quantity:0}],
];
async function restore(p){await p.evaluate(()=>{for(const e of document.querySelectorAll('[data-june-font]')) {e.style.fontSize=e.dataset.juneOldSize;e.style.lineHeight=e.dataset.juneOldLine;delete e.dataset.juneFont;}})}
async function scale(p,factor){
 await p.evaluate(factor=>{
  // Remove only the web preview width cap; native screens use the full landscape width.
  for(const el of document.querySelectorAll('div'))if(getComputedStyle(el).maxWidth==='460px')el.style.maxWidth='none';
  const targets=[...document.querySelectorAll('div,span,input,textarea')].filter(e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!e.closest('[aria-hidden="true"],[inert]')&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&!/ionicons|phosphor/i.test(getComputedStyle(e).fontFamily));
  const sizes=targets.map(e=>{const c=getComputedStyle(e);return [e,parseFloat(c.fontSize),c.lineHeight]});
  for(const [e,size,line] of sizes){e.dataset.juneFont='1';e.dataset.juneOldSize=e.style.fontSize;e.dataset.juneOldLine=e.style.lineHeight;e.style.fontSize=size*factor+'px';if(line!=='normal')e.style.lineHeight=parseFloat(line)*factor+'px';}
 },factor);await p.waitForTimeout(300);
}
async function measure(p){return p.evaluate(()=>{
 const leaves=[...document.querySelectorAll('div,span,input,textarea')].filter(e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!e.closest('[aria-hidden="true"],[inert]')&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&!/ionicons|phosphor/i.test(getComputedStyle(e).fontFamily));
 const issues=[];
 for(const e of leaves){const r=e.getBoundingClientRect(); if(r.width<1||r.height<1)continue;
  const text=(e.innerText||e.value||'').replace(/\s+/g,' ').slice(0,110);
  if(e.scrollWidth>e.clientWidth+3)issues.push({kind:'horizontal',text,extra:e.scrollWidth-e.clientWidth,visible:r.top<innerHeight&&r.bottom>0});
  if(e.scrollHeight>e.clientHeight+3&&['hidden','clip'].includes(getComputedStyle(e).overflowY))issues.push({kind:'vertical',text,extra:e.scrollHeight-e.clientHeight,visible:r.top<innerHeight&&r.bottom>0});
  const range=document.createRange();range.selectNodeContents(e);const tr=range.getBoundingClientRect();
  let a=e.parentElement;
  while(a&&a!==document.body){const c=getComputedStyle(a),ar=a.getBoundingClientRect();
   if(['hidden','clip'].includes(c.overflowX)&&tr.width>ar.width+3&&(tr.left<ar.left-3||tr.right>ar.right+3)){issues.push({kind:'ancestor-x',text,extra:Math.round(tr.width-ar.width),visible:r.top<innerHeight&&r.bottom>0});break;}
   a=a.parentElement;
  }
 }
 const controls=[...document.querySelectorAll('[role="button"],button,input,textarea')].filter(e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!e.closest('[aria-hidden="true"],[inert]')).map(e=>({name:(e.getAttribute('aria-label')||e.innerText||'').replace(/\s+/g,' ').slice(0,70),r:e.getBoundingClientRect()})).filter(x=>x.r.width&&x.r.height);
 const overlaps=[];
 for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){const a=controls[i],b=controls[j],w=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left),h=Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top);if(w>8&&h>8&&w*h<.95*Math.min(a.r.width*a.r.height,b.r.width*b.r.height)&&a.r.top<innerHeight&&b.r.top<innerHeight&&a.r.bottom>0&&b.r.bottom>0)overlaps.push([a.name,b.name,Math.round(w*h)]);}
 return {issues,overlaps,bodyWidth:document.documentElement.scrollWidth,text:document.body.innerText.slice(0,180),controls:controls.length};
 });}
async function main(){
 const modes=[['portrait-13',390,844,1.3],['portrait-16',390,844,1.6],['landscape',844,390,1],['landscape-16',844,390,1.6]];
 const results=[];
 for(const [mode,w,h,f] of modes){
 const {b,p}=await launch('routine','14:00');await p.setViewportSize({width:w,height:h});
 for(const [name,route,params] of screens){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(name))continue;
  const row={mode,name,route,params,factor:f,viewport:[w,h]};
  try{await restore(p);row.actual=await navigate(p,route,params);if(row.actual!==(route==='Main'?params.screen:route))throw Error('Route did not open: '+row.actual);await scale(p,f);Object.assign(row,await measure(p));
   await p.screenshot({path:path.join(DIR,`${mode}-${name}.png`)});
   await p.evaluate(()=>{for(const e of document.querySelectorAll('div'))if(e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!e.closest('[aria-hidden="true"],[inert]')&&e.scrollHeight>e.clientHeight+4&&['scroll','auto'].includes(getComputedStyle(e).overflowY))e.scrollTop=e.scrollHeight;});
   await p.waitForTimeout(100);row.bottom=await measure(p);
   await p.screenshot({path:path.join(DIR,`${mode}-${name}-bottom.png`)});
  }catch(e){row.error=e.message.split('\n')[0]}
  results.push(row);fs.writeFileSync(path.join(DIR,'measurements.json'),JSON.stringify(results,null,2));
  console.log(mode,name,row.error||`${row.issues.length} candidates, ${row.overlaps.length} overlaps`);
 }
 await b.close();
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
