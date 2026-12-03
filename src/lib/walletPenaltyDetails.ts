import type {RoutineData} from './routineModel';
import type {ScreenTimeStatus} from './screenTime';
import {addDays,carryBreakdown,promiseOutcomesOn} from './commitments';
import {emergencyUnlocksOn} from './emergencyUnlock';
import {QUIT_PENALTY} from './focusPenalty';
import {eveningPenaltyOnDay} from './eveningPenalty';

type PenaltyRow={id:string;kind:'공부 중단'|'긴급 해제'|'놓친 약속'|'저녁 루틴';minutes:number;won:number|null;at?:string;why:string};
const whole=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const when=(at:unknown)=>{if(typeof at!=='string')return undefined;const d=new Date(at);return Number.isFinite(d.getTime())?`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`:undefined};
/** Committed rows of one day, oldest first. Device aggregate differences are not invented causes. */
export function penaltyRowsOn(data:RoutineData,key:string):PenaltyRow[]{
 const rows:PenaltyRow[]=[];
 for(const p of Array.isArray(data.focusPenalties)?data.focusPenalties:[]){
  if(p&&typeof p.id==='string'&&p.day===key&&whole(p.minutes)&&p.minutes<=QUIT_PENALTY.minutes)rows.push({id:p.id,kind:'공부 중단',minutes:p.minutes,won:whole(p.won)?p.won:null,at:when(p.at),why:'집중 공부를 정한 단계 전에 그만뒀어요'});
 }
 for(const p of emergencyUnlocksOn(data,key))rows.push({id:p.id,kind:'긴급 해제',minutes:p.minutes,won:whole(p.won)?p.won:null,at:when(p.at),why:p.reason?.trim()?`잠금 중 긴급 해제 · "${p.reason.trim()}"`:'잠금 중 긴급 해제'});
 const evening=eveningPenaltyOnDay(data,key);
 if(evening)rows.push({id:`evening:${key}`,kind:'저녁 루틴',minutes:evening,won:0,at:'23:00',why:'저녁 루틴을 밤 11시까지 마치지 못했어요'});
 for(const p of promiseOutcomesOn(data,key))if(p.status==='missed'){
  rows.push({id:'promise:'+p.promiseDay,kind:'놓친 약속',minutes:p.minutes,won:p.won,at:when(data.dayPromises?.[p.promiseDay]?.outcome?.at),why:`${p.startAt}에 시작하기로 한 약속을 놓쳤어요`});
 }
 return rows.sort((a,b)=>(a.at??'99').localeCompare(b.at??'99'));
}
/** Reads committed rows only. This is a historical view, not a settlement or a new penalty receipt. */
export function walletPenaltyDetails(data:RoutineData,key:string,native:ScreenTimeStatus|null){
 const rows=penaltyRowsOn(data,key);
 const previousEmergencyMinutes=emergencyUnlocksOn(data,addDays(key,-1)).reduce((sum,row)=>sum+row.minutes,0);
 const current=native?.day===key;
 const nativeMinutes=current&&whole(native?.penaltyMinutes)?native.penaltyMinutes:undefined;
 const carriedMinutes=current&&whole(native?.debtMinutes)?native.debtMinutes:undefined;
 const recordedMinutes=rows.reduce((n,row)=>n+row.minutes,0);
 // Why minutes moved in from yesterday: the phone keeps only the total, so the parts are worked out again from the app record.
 // A phone on an older build may still have carried with the old rule (use counted) on the change day; when its total
 // matches that, the old sum is what was charged, so it is shown instead of a mismatch.
 const fresh=carryBreakdown(data,key),other=fresh&&carriedMinutes!==undefined&&carriedMinutes!==fresh.carried?carryBreakdown(data,key,fresh.rule==='new'?'old':'new'):undefined;
 const carry=other&&other.carried===carriedMinutes?other:fresh;
 return {rows,recordedMinutes,nativeMinutes,carriedMinutes,carry,previousEmergencyMinutes,unexplainedMinutes:nativeMinutes===undefined?0:Math.max(0,nativeMinutes-recordedMinutes),mismatch:nativeMinutes!==undefined&&nativeMinutes!==recordedMinutes};
}
/** Earlier days with a penalty or a carried shortfall, newest first. Today is shown by walletPenaltyDetails. */
export function pastPenaltyDays(data:RoutineData,key:string,days=14){
 const out:{day:string;rows:PenaltyRow[];minutes:number;won:number;carry?:NonNullable<ReturnType<typeof carryBreakdown>>}[]=[];
 for(let i=1;i<=days;i++){
  const day=addDays(key,-i),rows=penaltyRowsOn(data,day),carry=carryBreakdown(data,day);
  if(!rows.length&&!(carry&&carry.carried>0))continue;
  out.push({day,rows,minutes:rows.reduce((n,r)=>n+r.minutes,0),won:rows.reduce((n,r)=>n+(r.won??0),0),...(carry&&carry.carried>0?{carry}:{})});
 }
 return out;
}
export const dayLabel=(key:string,today:string)=>{if(key===today)return '오늘';if(key===addDays(today,-1))return '어제';const [,m,d]=key.split('-').map(Number);return `${m}월 ${d}일`};
