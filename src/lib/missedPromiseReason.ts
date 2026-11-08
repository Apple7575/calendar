// BL-82 (idea #65, round 4 ⭐, Grace): why a promise was missed — one chip, chosen once in the night reflection, never required.
// Only a record: no reward, no penalty. Like all RoutineData it is included in the account's cloud backup. The promise rules stay in commitments.ts (Felix); this file
// only reads whether a day's promise was missed through dayPromise().
import type {RoutineData} from './routineModel';
import {dayPromise,weekKeyOf} from './commitments';
import {addDays,weekDays} from './dateUtils';
import {PICK_HOURS,startTimeSuggestion,type StartSuggestion} from './startTimeMap';

export const PROMISE_REASONS=[
 {id:'oversleep',label:'늦잠'},
 {id:'tired',label:'피곤'},
 {id:'forgot',label:'잊음'},
 {id:'schedule',label:'다른 일정'},
 {id:'none',label:'그냥'},
] as const;
export type PromiseReasonId=typeof PROMISE_REASONS[number]['id'];
export type PromiseReasonRow={reason:PromiseReasonId;at:string};
/** Two oversleeps in one week are enough to ask about moving the promise later (round 4 slide). */
export const LATER_AFTER_OVERSLEEPS=2;
/** Reasons are kept this many days before the day being saved: long enough for last week's check, then gone. */
export const REASON_KEEP_DAYS=14;
export const LATER_MINUTES=30;
export type PromiseLaterChoice='later'|'keep';
export type PromiseLaterRow={choice:PromiseLaterChoice;at:string};

const DAY_KEY=/^\d{4}-\d{2}-\d{2}$/;
const isReason=(v:unknown):v is PromiseReasonId=>PROMISE_REASONS.some(r=>r.id===v);
const labelOf=(id:PromiseReasonId)=>PROMISE_REASONS.find(r=>r.id===id)!.label;

function rows(data:RoutineData):Record<string,PromiseReasonRow>{
 const out:Record<string,PromiseReasonRow>={},raw=data.promiseReasons;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(const [k,v] of Object.entries(raw as Record<string,unknown>)){
  if(!DAY_KEY.test(k)||!v||typeof v!=='object')continue;
  const r=v as Record<string,unknown>;
  if(isReason(r.reason)&&typeof r.at==='string')out[k]={reason:r.reason,at:r.at};
 }
 return out;
}

/** The chosen reason for that day's missed promise, or null. */
export function promiseReason(data:RoutineData,dayKey:string):PromiseReasonId|null{
 return rows(data)[dayKey]?.reason??null;
}

/** Saves one reason for a missed promise; null clears it (tapping the chosen chip again). */
export function setPromiseReason(data:RoutineData,dayKey:string,reason:PromiseReasonId|null,now=Date.now()):RoutineData{
 if(dayPromise(data,dayKey).status!=='missed')throw new Error('놓친 약속에만 이유를 고를 수 있어요.');
 if(reason!==null&&!isReason(reason))throw new Error('고를 수 있는 이유가 아니에요.');
 const oldest=addDays(dayKey,-REASON_KEEP_DAYS);
 const {[dayKey]:_old,...others}=rows(data),rest=Object.fromEntries(Object.entries(others).filter(([k])=>k>=oldest));
 if(reason===null){
  const {promiseReasons:_gone,...base}=data;
  return Object.keys(rest).length?{...base,promiseReasons:rest}:base;
 }
 return {...data,promiseReasons:{...rest,[dayKey]:{reason,at:new Date(now).toISOString()}}};
}

export type WeeklyMissedReasons={missed:number;counts:Record<PromiseReasonId,number>;value:string|null;suggestLater:boolean};
/** The weekly check's row value: promises missed that week and the most common reason (ties: the one chosen most recently). */
export function weeklyMissedReasons(data:RoutineData,weekKey:string):WeeklyMissedReasons{
 const all=rows(data),counts=Object.fromEntries(PROMISE_REASONS.map(r=>[r.id,0])) as Record<PromiseReasonId,number>,latest:Partial<Record<PromiseReasonId,string>>={};
 let missed=0;
 for(const day of weekDays(weekKey)){
  if(dayPromise(data,day).status!=='missed')continue;
  missed++;
  const row=all[day];if(!row)continue;
  counts[row.reason]++;
  if(row.at>(latest[row.reason]??''))latest[row.reason]=row.at;
 }
 const top=PROMISE_REASONS.reduce<PromiseReasonId|null>((best,r)=>{
  if(!counts[r.id])return best;
  if(!best||counts[r.id]>counts[best])return r.id;
  return counts[r.id]===counts[best]&&latest[r.id]!>latest[best]!?r.id:best;
 },null);
 const value=!missed?null:top?`${missed}번 · ${labelOf(top)} ${counts[top]}번`:`${missed}번`;
 return {missed,counts,value,suggestLater:counts.oversleep>=LATER_AFTER_OVERSLEEPS};
}

function laterRows(data:RoutineData):Record<string,PromiseLaterRow>{
 const out:Record<string,PromiseLaterRow>={},raw=data.promiseLater;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(const [k,v] of Object.entries(raw as Record<string,unknown>)){
  if(!DAY_KEY.test(k)||!v||typeof v!=='object')continue;
  const r=v as Record<string,unknown>;
  if((r.choice==='later'||r.choice==='keep')&&typeof r.at==='string')out[k]={choice:r.choice,at:r.at};
 }
 return out;
}

/** What was answered on that week's card, or null if it was not answered. */
export function promiseLaterChoice(data:RoutineData,weekKey:string):PromiseLaterChoice|null{
 return laterRows(data)[weekKey]?.choice??null;
}

/** Saves the answer for the week that was reviewed. Only the following week reads it; older rows are dropped. */
export function setPromiseLater(data:RoutineData,weekKey:string,choice:PromiseLaterChoice,now=Date.now()):RoutineData{
 if(choice!=='later'&&choice!=='keep')throw new Error('고를 수 있는 답이 아니에요.');
 if(!weeklyMissedReasons(data,weekKey).suggestLater)throw new Error('늦잠이 두 번 이상인 주에만 고를 수 있어요.');
 const oldest=addDays(weekKey,-7),kept=Object.fromEntries(Object.entries(laterRows(data)).filter(([k])=>k>=oldest));
 return {...data,promiseLater:{...kept,[weekKey]:{choice,at:new Date(now).toISOString()}}};
}

/**
 * Felix's decision A: 'later' moves only the time prefilled in the following week's night reflection. Promises already set
 * and their rules stay as they are, and a time the lead picks wins. If the later time is past the picker's last hour, the usual time stays.
 */
export function promiseStartSuggestion(data:RoutineData,day:string):StartSuggestion|null{
 const usual=startTimeSuggestion(data,day);
 if(!usual||promiseLaterChoice(data,addDays(weekKeyOf(day),-7))!=='later')return usual;
 const total=usual.hour*60+Number(usual.minute)+LATER_MINUTES,hour=Math.floor(total/60);
 if(hour>PICK_HOURS.last)return usual;
 const minute=String(total%60).padStart(2,'0') as StartSuggestion['minute'],clock=`${hour}:${minute}`;
 return {hour,minute,clock,line:`지난주에 고른 대로 ${LATER_MINUTES}분 늦춰 ${clock}로 골라 뒀어요. 바꿔도 돼요.`};
}
