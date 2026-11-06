/**
 * Weekly measurement table for docs/data-metrics-plan-2026-11-06.md (M1–M9).
 * Local analysis only: numbers come from the app's own functions so they match the screens,
 * and no free text (study notes, speaking answers, emergency reasons) ever leaves this module.
 */
import {addDays} from '../../src/lib/dateUtils';
import {emergencyUnlocks} from '../../src/lib/emergencyUnlock';
import {OUTPUT_POLICY,outputUnitsOnDay} from '../../src/lib/handwriting';
import {getDay,routineDay,type RoutineData} from '../../src/lib/routineModel';
import {reconcileCommitments,studyDayKeys,weekKeyOf,weeklyInterest,type WeeklyRule} from '../../src/lib/weeklyCommitments';
import {ruleLabel,weeklySummary} from '../../src/lib/weeklyReview';

export type WeekRow={
 weekKey:string;complete:boolean;
 /** M1: the app's own studyDayKeys. From build 50 that is the old rule OR 25+ focus minutes (Felix); never redefined here. */ studyDays:number;
 /** M1 under the rule up to build 49 (frozen copy, for the before/after table only). */ studyDaysOld:number;
 /** M1b, 30분 이상 집중한 날: days with 30+ minutes of focus sessions (routineDay of completedAt). */ focus30Days:number;
 /** M2 */ studyHours:number;
 /** M3: minutes after 04:00 (so 01:00 sorts after 23:00), median over days with a start. */ firstStartMedian:number|null;startDays:number;
 /** M4 */ promiseSet:number;promiseKept:number;promiseMissed:number;
 /** M5 */ stake:{amount:number;targetDays:number;status:'open'|'won'|'lost'}|null;
 /** M6: only days whose used play time is known. */ leftoverMinutes:number;leftoverDays10:number;leftoverKnownDays:number;
 /** M7 */ emergencies:number;
 /** M8 */ penaltyMinutes:number;penaltyWon:number;earnedWon:number;interestWon:number;stakeNetWon:number;promiseNetWon:number;
 /** M9 */ morningDays:number;
 /** The rule chosen in this week's Monday review (applies from next week). */ rule:string|null;
};

const MIN=60000;
const weekOf=(weekKey:string)=>Array.from({length:7},(_,i)=>addDays(weekKey,i));
const noonOf=(key:string)=>{const [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d,12).getTime();};
const fourAm=(key:string)=>{const [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d,4).getTime();};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

export function median(values:number[]):number|null{
 if(!values.length)return null;
 const s=[...values].sort((a,b)=>a-b),mid=Math.floor(s.length/2);
 return s.length%2?s[mid]:(s[mid-1]+s[mid])/2;
}
/** Minutes after 04:00 back to a clock label, e.g. 400 → "10:40". */
export function clockLabel(minutesAfter4:number|null){
 if(minutesAfter4===null)return '—';
 const total=(Math.round(minutesAfter4)+240)%1440;
 return `${String(Math.floor(total/60)).padStart(2,'0')}:${String(total%60).padStart(2,'0')}`;
}

/**
 * The study-day rule up to build 49, frozen here on purpose: handwriting output of 500+ units, or a
 * non-output focus session with a note. Kept only so weeks before and after the rule change can be
 * shown side by side; it is not the app's rule any more.
 */
export function studyDayOld(data:RoutineData,key:string){
 const sessions=(Array.isArray(data.bookSessions)?data.bookSessions:[]).filter(s=>routineDay(new Date(s.completedAt))===key);
 return outputUnitsOnDay(data,key)>=OUTPUT_POLICY.goalUnits||sessions.some(s=>s.rewardMode!=='output'&&typeof s.note==='string'&&!!s.note.trim());
}

/** Focus seconds per routine day, by when each session ended (the same day rule as studyDayKeys). */
function focusSecondsByDay(data:RoutineData){
 const out=new Map<string,number>();
 for(const s of Array.isArray(data.bookSessions)?data.bookSessions:[]){
  const t=Date.parse(s?.completedAt);if(!Number.isFinite(t)||!(s.seconds>0))continue;
  const key=routineDay(new Date(t));out.set(key,(out.get(key)??0)+s.seconds);
 }
 return out;
}

/** Earliest focus start of each routine day, as minutes after that day's 04:00. */
function firstStarts(data:RoutineData){
 const out=new Map<string,number>();
 for(const s of Array.isArray(data.bookSessions)?data.bookSessions:[]){
  const t=Date.parse(s?.startedAt);if(!Number.isFinite(t))continue;
  const key=routineDay(new Date(t)),m=(t-fourAm(key))/MIN,prev=out.get(key);
  if(prev===undefined||m<prev)out.set(key,m);
 }
 return out;
}

/**
 * Left-over minutes per closed day. Days the app already settled keep their saved value. Earlier days
 * (before the interest feature) are filled by replaying Felix's own settlement on a copy without the wallet,
 * so the formula is never duplicated here. Days with unknown used time stay absent, never zero.
 */
export function leftoverByDay(data:RoutineData,fromKey:string,now=Date.now()){
 const today=routineDay(new Date(now));
 let sim:RoutineData={...data,money:undefined,interestSince:fromKey};
 // Each settlement looks back 14 days, so step 14 days at a time and stop at today.
 for(let t=fromKey;t<today;){
  t=addDays(t,14)<today?addDays(t,14):today;
  sim=reconcileCommitments(sim,Math.min(noonOf(t),now));
 }
 const out=new Map<string,number>();
 for(const src of [sim.interestDays,data.interestDays])if(obj(src))for(const [k,v] of Object.entries(src))
  if(obj(v)&&typeof v.unusedMinutes==='number'&&Number.isSafeInteger(v.unusedMinutes)&&v.unusedMinutes>=0)out.set(k,v.unusedMinutes);
 return out;
}

export function weekRows(data:RoutineData,fromKey:string,now=Date.now()):WeekRow[]{
 const today=routineDay(new Date(now)),starts=firstStarts(data),focus=focusSecondsByDay(data),leftover=leftoverByDay(data,weekKeyOf(fromKey),now);
 const promises=obj(data.dayPromises)?data.dayPromises:{},stakes=obj(data.weeklyStakes)?data.weeklyStakes:{},reviews=obj(data.weeklyReviews)?data.weeklyReviews:{};
 const entries=Array.isArray(data.money?.entries)?data.money!.entries:[];
 const rows:WeekRow[]=[];
 for(let week=weekKeyOf(fromKey);week<=today;week=addDays(week,7)){
  const days=weekOf(week),inWeek=new Set(days),closed=days.filter(k=>k<today);
  const s=weeklySummary(data,week,now);
  const startMins=days.map(k=>starts.get(k)).filter((m):m is number=>m!==undefined);
  const outcomes=days.map(k=>(promises[k] as {outcome?:{status?:string}}|undefined)).filter(Boolean);
  const left=closed.map(k=>leftover.get(k)).filter((m):m is number=>m!==undefined);
  const stake=stakes[week] as {amount?:number;targetDays?:number;status?:string}|undefined;
  const rule=(reviews[week] as {rule?:WeeklyRule}|undefined)?.rule;
  const sumIds=(prefix:string[])=>entries.filter(e=>prefix.some(p=>e.id.startsWith(p))&&inWeek.has(e.day??routineDay(new Date(e.at)))).reduce((n,e)=>n+(Number.isFinite(e.amount)?e.amount:0),0);
  rows.push({
   weekKey:week,complete:days[6]<today,
   studyDays:studyDayKeys(data,week).length,
   studyDaysOld:days.filter(k=>studyDayOld(data,k)).length,
   focus30Days:days.filter(k=>(focus.get(k)??0)>=1800).length,
   studyHours:Math.round(s.studySeconds/360)/10,
   firstStartMedian:median(startMins),startDays:startMins.length,
   promiseSet:outcomes.length,
   promiseKept:outcomes.filter(o=>o!.outcome?.status==='kept').length,
   promiseMissed:outcomes.filter(o=>o!.outcome?.status==='missed').length,
   stake:stake&&typeof stake.amount==='number'&&(stake.status==='open'||stake.status==='won'||stake.status==='lost')?{amount:stake.amount,targetDays:Number(stake.targetDays)||0,status:stake.status}:null,
   leftoverMinutes:left.reduce((n,m)=>n+m,0),leftoverDays10:left.filter(m=>m>=10).length,leftoverKnownDays:left.length,
   emergencies:emergencyUnlocks(data).filter(u=>inWeek.has(u.day)).length,
   penaltyMinutes:s.penaltyMinutes,penaltyWon:s.penaltyWon,earnedWon:s.earnedWon,
   interestWon:weeklyInterest(data,week).won,
   stakeNetWon:sumIds(['stake:','stake-payout:']),promiseNetWon:sumIds(['promise:']),
   morningDays:days.filter(k=>getDay(data,k).paid.morning>0).length,
   rule:rule?ruleLabel(rule)||null:null,
  });
 }
 return rows;
}

export type Comparison={
 installWeek:string;baselineWeeks:string[];afterWeeks:string[];
 baseline:{studyDays:number|null;focus30Days:number|null;studyHours:number|null;firstStart:number|null;leftoverDays10:number|null;emergencies:number;morningDays:number|null};
 after:{studyDays:number|null;focus30Days:number|null;studyHours:number|null;firstStart:number|null;leftoverDays10:number|null;emergencies:number;morningDays:number|null};
 /** M1 rule: of the first 4 weeks after install, how many beat the baseline median by 1 day or more. Met at 3 of 4. */
 m1:{weeksBeating:number;weeksSeen:number;met:boolean|null};
 /** M3 rule: the after median is at least 30 minutes earlier. */
 m3:{earlierMinutes:number|null;met:boolean|null};
};

/** Baseline = the 4 complete weeks before the install week. The install week itself belongs to neither side. */
export function compare(rows:WeekRow[],installDay:string,afterLimit=8):Comparison{
 const installWeek=weekKeyOf(installDay),done=rows.filter(r=>r.complete);
 const base=done.filter(r=>r.weekKey<installWeek).slice(-4),after=done.filter(r=>r.weekKey>installWeek).slice(0,afterLimit);
 const side=(rs:WeekRow[])=>({
  studyDays:median(rs.map(r=>r.studyDays)),focus30Days:median(rs.map(r=>r.focus30Days)),studyHours:median(rs.map(r=>r.studyHours)),
  firstStart:median(rs.flatMap(r=>r.firstStartMedian===null?[]:[r.firstStartMedian])),
  leftoverDays10:median(rs.filter(r=>r.leftoverKnownDays>0).map(r=>r.leftoverDays10)),
  emergencies:rs.reduce((n,r)=>n+r.emergencies,0),morningDays:median(rs.map(r=>r.morningDays)),
 });
 const b=side(base),a=side(after),first4=after.slice(0,4);
 const weeksBeating=b.studyDays===null?0:first4.filter(r=>r.studyDays>=b.studyDays!+1).length;
 const earlier=b.firstStart!==null&&a.firstStart!==null?Math.round(b.firstStart-a.firstStart):null;
 return {installWeek,baselineWeeks:base.map(r=>r.weekKey),afterWeeks:after.map(r=>r.weekKey),baseline:b,after:a,
  m1:{weeksBeating,weeksSeen:first4.length,met:b.studyDays===null||first4.length<4?null:weeksBeating>=3},
  m3:{earlierMinutes:earlier,met:earlier===null||after.length<4?null:earlier>=30}};
}

const n=(v:number|null,digits=1)=>v===null?'—':String(Math.round(v*10**digits)/10**digits);
const won=(v:number)=>`${v<0?'−':''}${Math.abs(v).toLocaleString('ko-KR')}`;

/** A plain-text table: numbers and fixed labels only. */
export function formatReport(rows:WeekRow[],cmp?:Comparison){
 const head='| 주(월) | M1 공부한 날 | M1 옛 기준(빌드 49까지) | 30분 이상 집중한 날 | M2 공부 시간 | M3 첫 시작 중앙값(날) | M4 약속 지킴/놓침/정함 | M5 예치금 | M6 남긴 분 · 10분+ 날/아는 날 | M7 긴급 | M8 벌점 분·원 | M8 받은 원 · 이자 · 예치금 · 약속 | M9 아침 | 고른 규칙 |';
 const lines=[head,'|'+'---|'.repeat(14)];
 for(const r of rows)lines.push(`| ${r.weekKey}${r.complete?'':' (진행 중)'} | ${r.studyDays} | ${r.studyDaysOld} | ${r.focus30Days} | ${r.studyHours}h | ${clockLabel(r.firstStartMedian)} (${r.startDays}) | ${r.promiseKept}/${r.promiseMissed}/${r.promiseSet} | ${r.stake?`${won(r.stake.amount)} ${r.stake.targetDays}일 ${r.stake.status}`:'—'} | ${r.leftoverKnownDays?`${r.leftoverMinutes} · ${r.leftoverDays10}/${r.leftoverKnownDays}`:'—'} | ${r.emergencies} | ${r.penaltyMinutes} · ${won(r.penaltyWon)} | ${won(r.earnedWon)} · ${won(r.interestWon)} · ${won(r.stakeNetWon)} · ${won(r.promiseNetWon)} | ${r.morningDays} | ${r.rule??'—'} |`);
 if(cmp){
  const verdict=(m:boolean|null)=>m===null?'아직 판단 전':m?'기준 충족':'기준 미달';
  lines.push('',`설치 주 ${cmp.installWeek} (비교에서 뺌) · 기준 ${cmp.baselineWeeks.length}주 · 설치 뒤 ${cmp.afterWeeks.length}주`,
   ...(cmp.baselineWeeks.length<4?[`⚠ 약한 근거: 기준 주가 ${cmp.baselineWeeks.length}주뿐이에요(계획은 4주). 판단보다 설치 뒤 주별 추세를 보세요.`]:[]),
   '| 지표 | 기준(중앙값) | 설치 뒤(중앙값) |','|---|---|---|',
   `| M1 공부한 날 | ${n(cmp.baseline.studyDays)} | ${n(cmp.after.studyDays)} |`,
   `| 30분 이상 집중한 날 | ${n(cmp.baseline.focus30Days)} | ${n(cmp.after.focus30Days)} |`,
   `| M2 공부 시간(h) | ${n(cmp.baseline.studyHours)} | ${n(cmp.after.studyHours)} |`,
   `| M3 첫 시작 | ${clockLabel(cmp.baseline.firstStart)} | ${clockLabel(cmp.after.firstStart)} |`,
   `| M6 10분+ 남긴 날 | ${n(cmp.baseline.leftoverDays10)} | ${n(cmp.after.leftoverDays10)} |`,
   `| M7 긴급 해제(합계) | ${cmp.baseline.emergencies} | ${cmp.after.emergencies} |`,
   `| M9 아침 마친 날 | ${n(cmp.baseline.morningDays)} | ${n(cmp.after.morningDays)} |`,
   '',`M1 판단: 설치 뒤 첫 ${cmp.m1.weeksSeen}주 중 ${cmp.m1.weeksBeating}주가 기준보다 1일 이상 많음 → ${verdict(cmp.m1.met)} (4주 중 3주 이상이면 충족)`,
   `M3 판단: ${cmp.m3.earlierMinutes===null?'—':cmp.m3.earlierMinutes+'분 앞당겨짐'} → ${verdict(cmp.m3.met)} (30분 이상이면 충족)`);
 }
 return lines.join('\n');
}
