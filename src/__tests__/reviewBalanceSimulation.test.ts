// Offline, invented cards only. Run with BL127_SIM_OUTPUT to keep the 120 daily rows.
import {writeFileSync} from 'fs';
import {createEmptyCard, Rating, State} from 'ts-fsrs';
import {addDays} from '../lib/dateUtils';
import {balanceAnswer, balanceWindow, deferredIdsOf} from '../lib/reviewBalance';
import {decodeCard, emptyData, encodeCard, getDay, planStudy, routineDay, scheduler, type RoutineData, type Word} from '../lib/routineModel';

const switches={reviewBalance:false};
jest.mock('../lib/featureSwitches',()=>({...jest.requireActual('../lib/featureSwitches'),featureSwitches:()=>switches}));
const START='2026-11-11';
const at=(key:string)=>{const [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d,12);};
const scenarios=[
 {name:'매일 새 카드 10장',batch:0,pause:false},
 {name:'첫날 복습 120장 + 새 카드 10장',batch:120,pause:false},
 {name:'첫날 복습 300장 + 14일 휴식',batch:300,pause:true},
];
function simulate(scenario:typeof scenarios[number],enabled:boolean){
 switches.reviewBalance=enabled;
 const words:Word[]=Array.from({length:1200+scenario.batch},(_,i)=>{
  const mature=i<scenario.batch,card=createEmptyCard(at(START));
  return {id:`sim:${i}`,deckId:'sim',front:'가짜 단어',back:'가짜 뜻',card:encodeCard(mature?{...card,state:State.Review,scheduled_days:30,stability:30,difficulty:5,reps:3,last_review:at(addDays(START,-30))}:card)};
 });
 let data:RoutineData={...emptyData(),decks:[{id:'sim',name:'가짜 덱',active:true}],words};
 let hard=0,hardLater=0;
 const rows=[];
 for(let day=0;day<120;day++){
  const key=addDays(START,day),skip=scenario.pause&&day>=40&&day<54;
  if(skip){rows.push({day:key,studied:0,responses:0,deferred:0,skipped:true});continue;}
  data=planStudy(data,key);
  const plan=getDay(data,key).plan!,ids=new Set(plan.ids);
  let responses=0;
  // Real scheduler and balancing, same deterministic per-card/per-repetition grades in each arm.
  // Finish each selected card through its same-day learning steps; no reward functions are called.
  for(const id of ids){
   for(let step=0;step<30;step++){
    const word=data.words.find(w=>w.id===id)!;
    const now=new Date(Math.max(at(key).getTime(),Date.parse(word.card.due)));
    const n=Number(id.split(':')[1]),bucket=(n*31+word.card.reps*17)%100;
    const grade=bucket<10?Rating.Again:bucket<30?Rating.Hard:bucket<90?Rating.Good:Rating.Easy;
    const raw=scheduler.next(decodeCard(word.card),now,grade).card;
    const after=balanceAnswer(data,word,raw);
    if(grade===Rating.Hard&&word.card.state===State.Review&&raw.state===State.Review&&raw.scheduled_days<=word.card.scheduled_days){hard++;if(after.due>raw.due)hardLater++;}
    data={...data,words:data.words.map(w=>w.id===id?{...w,card:encodeCard(after)}:w)};
    responses++;
    if(routineDay(after.due)>key)break;
    if(step===29)throw new Error(`same-day loop: ${id}`);
   }
  }
  rows.push({day:key,studied:ids.size,responses,deferred:deferredIdsOf(getDay(data,key)).length,skipped:false});
 }
 const counts=rows.map(r=>r.studied),mean=counts.reduce((a,b)=>a+b,0)/120;
 const sorted=[...counts].sort((a,b)=>a-b);
 return {scenario:scenario.name,enabled,mean:Number(mean.toFixed(2)),peak:Math.max(...counts),p95:sorted[Math.ceil(120*.95)-1],sd:Number(Math.sqrt(counts.reduce((s,n)=>s+(n-mean)**2,0)/120).toFixed(2)),responses:rows.reduce((s,r)=>s+r.responses,0),deferred:rows.reduce((s,r)=>s+r.deferred,0),hard,hardLater,rows};
}

test('120-day synthetic comparison uses current scheduler, including shortened Hard intervals',()=>{
 expect(balanceWindow(10,12).upper).toBe(10);
 const results=scenarios.flatMap(s=>[simulate(s,false),simulate(s,true)]);
 for(const r of results){expect(r.rows).toHaveLength(120);expect(r.hardLater).toBe(0);}
 // This response sequence need not produce a shortened Hard interval in every scenario.
 // The explicit 12 -> 10 regression lives in reviewBalance.test.ts; report observed counts honestly.
 expect(results.every(r=>r.mean>0)).toBe(true);
 if(process.env.BL127_SIM_OUTPUT)writeFileSync(process.env.BL127_SIM_OUTPUT,JSON.stringify({start:START,days:120,results},null,2)+'\n');
 console.log(JSON.stringify(results.map(({rows,...summary})=>summary),null,2));
},180000);
