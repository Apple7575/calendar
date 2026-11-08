// BL-70 (Felix): before the "kept on time" window check is pulled out to share with the keep-rate card,
// pin settleReservationReward exactly. LEGACY below is a verbatim copy of the function as of develop 7c9ae01e;
// the live function must give byte-identical data over many generated cases, before and after the refactor.
import {emptyData,getDay,reservationBonus,routineDay,withDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {RESERVATION_POLICY,settleReservationReward,studyReservations,type StudyReservation} from '../lib/studyReservation';
import {ruleOffAt} from '../lib/ruleSwitches';

jest.mock('../lib/supabase',()=>({supabase:{}}));

const timed=(c:string|undefined)=>c==='10m'||c==='30m'||c==='evening';
function startTimes(data:RoutineData){
 const t=data.bookTimer;
 return [...(Array.isArray(data.bookSessions)?data.bookSessions:[]).map(s=>Date.parse(s?.startedAt)),t?Date.parse(t.startedAt):NaN].filter(Number.isFinite).sort((a,b)=>a-b);
}
const save=(data:RoutineData,rows:StudyReservation[]):RoutineData=>({...data,studyReservations:rows.slice(-RESERVATION_POLICY.keep)});
function LEGACY(data:RoutineData,now=Date.now()):RoutineData{
 const {minutes,beforeMs,afterMs}=RESERVATION_POLICY.reward,rows=studyReservations(data),starts=startTimes(data);
 let next=data,changed=false;
 const out=rows.map(r=>{
  if(!timed(r.choice)||r.rewardedAt!==undefined)return r;
  const first=starts.find(s=>s>=r.answeredAt!);
  if(first===undefined||first>now||first<r.at!-beforeMs||first>r.at!+afterMs)return r;
  if(ruleOffAt(data,'reservation',first))return r;
  const day=routineDay(new Date(first));
  if(reservationBonus(getDay(next,day))===minutes)return r;
  next=withDay(next,day,d=>({...d,bonus:{...d.bonus,reservation:minutes}}));changed=true;
  return {...r,rewardedAt:first};
 });
 return changed?save(next,out):data;
}

/** Small seeded random so every run makes the same cases. */
function rng(seed:number){return ()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};}
const MIN=60000,BASE=new Date(2026,10,8,9,0).getTime();
const CHOICES=['10m','30m','evening','none',undefined] as const;

function makeCase(seed:number):{data:RoutineData;now:number}{
 const r=rng(seed),pick=<T,>(a:readonly T[])=>a[Math.floor(r()*a.length)];
 const rows:StudyReservation[]=[],sessions:{id:string;startedAt:string}[]=[];
 let t=BASE+Math.floor(r()*120)*MIN;
 const n=1+Math.floor(r()*5);
 for(let i=0;i<n;i++){
  const choice=pick(CHOICES),asked=t,answered=asked+Math.floor(r()*5)*MIN;
  const at=choice==='10m'?answered+10*MIN:choice==='30m'?answered+30*MIN:choice==='evening'?new Date(new Date(answered).setHours(20,0,0,0)).getTime():undefined;
  const row:StudyReservation={id:`r${i}`,subject:'전기기사',askedAt:asked,...(choice?{choice,answeredAt:answered}:{}),...(at!==undefined?{at}:{})};
  if(r()<0.15)row.rewardedAt=answered+5*MIN;
  if(!choice&&r()<0.5)row.closedAt=asked+MIN;
  rows.push(row);
  // a start somewhere from 20 minutes before to 60 minutes after the reserved time (or soon after asking)
  const anchor=at??answered;
  if(r()<0.85)sessions.push({id:`s${i}`,startedAt:new Date(anchor+Math.floor(r()*80-20)*MIN).toISOString()});
  t=anchor+Math.floor(30+r()*600)*MIN;
 }
 let data:RoutineData={...emptyData(),studyReservations:rows,bookSessions:sessions as never} as RoutineData;
 if(r()<0.2){const day=routineDay(new Date(BASE));data=withDay(data,day,d=>({...d,bonus:{...d.bonus,reservation:5}}));}
 if(r()<0.3)(data as {bookTimer?:unknown}).bookTimer={phase:'running',startedAt:new Date(t).toISOString(),subject:'전기기사'};
 const now=t+Math.floor(r()*120-60)*MIN;
 return {data,now};
}

describe('settleReservationReward is pinned to the legacy copy',()=>{
 it('gives identical data over 400 generated cases (and some actually pay)',()=>{
  let paid=0;
  for(let seed=1;seed<=400;seed++){
   const {data,now}=makeCase(seed);
   const live=settleReservationReward(data,now),old=LEGACY(data,now);
   expect(JSON.stringify(live)).toBe(JSON.stringify(old));
   if(live!==data)paid++;
  }
  expect(paid).toBeGreaterThan(20);
 });
});
