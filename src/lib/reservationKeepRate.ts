import {addDays} from './dateUtils';
import {routineDay,type RoutineData} from './routineModel';
import {RESERVATION_POLICY,startTimes,startedOnTime,studyReservations,type NextStudyOption} from './studyReservation';

/**
 * BL-70 (3rd meeting idea #36, Felix): how often the lead reserves the next study and keeps it, read only from saved rows.
 * Pure: no screen, no storage, no reward. "Kept" uses the same window as the reservation reward (startedOnTime):
 * the first study started after answering falls from 10 minutes before to 30 minutes after the reserved time.
 * Ada's weekly number card (BL-72) reads the same function with its own date range.
 * Days are routine days (04:00 start, routineDay), counted by when the question was asked, from..to inclusive.
 */
export type KeepSlotId='morning'|'day'|'evening'|'night';
export type KeepSlot={id:KeepSlotId;label:string;reserved:number;kept:number;rate:number|null};
export type ReservationKeep={
 from:string;to:string;
 /** the "next study?" question was shown (a question still waiting for its answer right now is left out) */
 asked:number;
 /** a time was picked (10 min, 30 min, 8 pm) */
 reserved:number;
 /** reserved and started on time */
 keptOnTime:number;
 /** reserved, but the window has not closed yet and it was not kept yet: left out of keptRate */
 pending:number;
 /** reserved / asked, null when nothing was asked */
 reservedRate:number|null;
 /** keptOnTime / (reserved - pending), null when nothing is decided yet */
 keptRate:number|null;
 slots:KeepSlot[];
 /** the slot kept best, among slots with at least MIN_SLOT decided reservations; null when none (or all 0%) */
 best:KeepSlot|null;
};

/** A slot needs this many decided reservations before it can be "kept best" (Felix: fewer than 2 shows and picks nothing). */
export const MIN_SLOT=2;
const SLOTS:{id:KeepSlotId;label:string}[]=[{id:'morning',label:'아침(4~12시)'},{id:'day',label:'낮(12~18시)'},{id:'evening',label:'저녁(18~21시)'},{id:'night',label:'밤(21~4시)'}];
export function keepSlotOf(at:number):KeepSlotId{
 const h=new Date(at).getHours();
 return h>=4&&h<12?'morning':h>=12&&h<18?'day':h>=18&&h<21?'evening':'night';
}
const timed=(c:string|undefined)=>c==='10m'||c==='30m'||c==='evening';

export function reservationKeepRate(data:RoutineData,fromDay:string,toDay:string,now=Date.now()):ReservationKeep{
 const waiting=(r:{choice?:unknown;closedAt?:unknown;askedAt:number})=>r.choice===undefined&&r.closedAt===undefined&&now-r.askedAt<=RESERVATION_POLICY.askWindowMs;
 const rows=studyReservations(data).filter(r=>{const d=routineDay(new Date(r.askedAt));return d>=fromDay&&d<=toDay&&!waiting(r);});
 const starts=startTimes(data),afterMs=RESERVATION_POLICY.reward.afterMs;
 const tally=new Map<KeepSlotId,{reserved:number;kept:number}>(SLOTS.map(s=>[s.id,{reserved:0,kept:0}]));
 let reserved=0,kept=0,pending=0;
 for(const r of rows){
  if(!timed(r.choice))continue;
  reserved++;
  const on=startedOnTime(r,starts),keptNow=on!==undefined&&on<=now;
  if(!keptNow&&now<=r.at!+afterMs){pending++;continue;}
  const slot=tally.get(keepSlotOf(r.at!))!;
  slot.reserved++;
  if(keptNow){kept++;slot.kept++;}
 }
 const slots=SLOTS.map(s=>{const t=tally.get(s.id)!;return {...s,...t,rate:t.reserved?t.kept/t.reserved:null};});
 const ranked=slots.filter(s=>s.reserved>=MIN_SLOT&&(s.rate??0)>0).sort((a,b)=>b.rate!-a.rate!||b.reserved-a.reserved);
 const decided=reserved-pending;
 return {from:fromDay,to:toDay,asked:rows.length,reserved,keptOnTime:kept,pending,
  reservedRate:rows.length?reserved/rows.length:null,keptRate:decided?kept/decided:null,slots,best:ranked[0]??null};
}

/** The card's range: the last 4 weeks ending today (28 routine days). */
export function lastFourWeeks(data:RoutineData,now=Date.now()):ReservationKeep{
 const to=routineDay(new Date(now));
 return reservationKeepRate(data,addDays(to,-27),to,now);
}

/**
 * Option A (Felix): among today's choices, the first one whose time falls in the best-kept slot gets the "잘 지키는 시간" mark
 * and is shown first as the main button. Only a suggestion: the lead can press any other choice. No best slot, no mark.
 */
export function recommendedChoice(options:NextStudyOption[],keep:ReservationKeep):NextStudyOption['choice']|null{
 if(!keep.best)return null;
 return options.find(o=>o.at!==undefined&&keepSlotOf(o.at)===keep.best!.id)?.choice??null;
}
