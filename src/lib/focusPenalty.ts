import {recallBonus} from './recallReward';
import {gradeBonusMinutes} from './wordGrade';
import type {RoutineData} from './routineModel';
import {contentBonus,focusBreakBonus,japaneseRecitationBonus,promiseBonus,reservationBonus,routineDay,speakingBonus} from './routineModel';
import {pushupMinutes} from './pushupReward';
import {eveningPenaltyOnDay} from './eveningPenalty';
import {focusRampStatus,focusRunCredit,focusRunSeconds} from './focusRamp';
import {moneySummary} from './moneyRewards';
import type {BookTimer} from './bookStudy';
import {threeMoreKept} from './threeMore';
import {ruleOffAt} from './ruleSwitches';

export type FocusPenalty={id:string;timerId:string;at:string;day:string;minutes:number;won:number};
export const QUIT_PENALTY={minutes:10,won:1000,freeSeconds:60,debtMinutes:60,debtWon:6000} as const;
/** Saved values are never trusted: a broken row counts as nothing and never blocks loading. */
const validRow=(p:FocusPenalty|null|undefined):p is FocusPenalty=>!!p&&typeof p.id==='string'&&typeof p.day==='string'&&Number.isSafeInteger(p.minutes)&&p.minutes>=0&&p.minutes<=QUIT_PENALTY.minutes;
const quitMinutesOnDay=(data:RoutineData,key:string)=>(Array.isArray(data.focusPenalties)?data.focusPenalties:[]).filter(validRow).filter(p=>p.day===key).reduce((n,p)=>n+p.minutes,0);
const emergencyMinutesOnDay=(data:RoutineData,key:string)=>(Array.isArray(data.emergencyUnlocks)?data.emergencyUnlocks:[]).filter(u=>!!u&&u.day===key&&Number.isSafeInteger(u.minutes)&&u.minutes>=0).reduce((n,u)=>n+u.minutes,0);
/** Missed promises charged that day (commitments.ts). Read here directly so the two files do not import each other. */
export const promisePenalties=(data:RoutineData,key:string)=>Object.values(data.dayPromises&&typeof data.dayPromises==='object'?data.dayPromises:{}).map(p=>p&&typeof p==='object'?p.outcome:undefined).filter((o):o is NonNullable<typeof o>=>!!o&&typeof o==='object'&&o.status==='missed'&&o.day===key&&Number.isSafeInteger(o.minutes)&&o.minutes>=0&&o.minutes<=10&&Number.isSafeInteger(o.won)&&o.won>=0);
/** Everything charged that day. A quit's own daily cap counts quits only, so an emergency unlock cannot make quitting free. */
const basePenaltyMinutesOnDay=(data:RoutineData,key:string)=>quitMinutesOnDay(data,key)+emergencyMinutesOnDay(data,key)+promisePenalties(data,key).reduce((n,o)=>n+o.minutes,0);
export const penaltyMinutesOnDay=(data:RoutineData,key:string)=>basePenaltyMinutesOnDay(data,key)+eveningPenaltyOnDay(data,key);
/**
 * What ending this run would cost (user decision 2026-11-04). Free within a minute of real study since the
 * last payout, once the stage is met, after the two-hour reset, and for a timer already charged.
 */
export function focusQuitPenalty(data:RoutineData,now=Date.now()){
 // BL-21: '3분만 더'를 채운 타이머만 면제. 이 기록이 없으면 아래 계산은 예전과 똑같다.
 if(threeMoreKept(data,now))return null;
 // BL-25: 규칙이 꺼져 있으면 새 벌점이 없다. 켜져 있고 끈 기간이 없으면 아래 계산은 예전과 똑같다.
 if(ruleOffAt(data,'quitPenalty',now))return null;
 const t=data.bookTimer;if(!t||t.rewardMode!=='output'||t.awaitingChoice===true)return null;
 const required=focusRampStatus(data,now).required;
 if(!required||focusRunCredit(data,now)>=required)return null;
 const mark=typeof t.creditMark==='number'&&t.creditMark>0?t.creditMark:0;
 if(focusRunSeconds(data,now)-mark<=QUIT_PENALTY.freeSeconds)return null;
 const id='penalty:'+t.id;if((Array.isArray(data.focusPenalties)?data.focusPenalties:[]).some(p=>p?.id===id)||data.money?.entries.some(e=>e.id===id))return null;
 const minutes=Math.min(QUIT_PENALTY.minutes,Math.max(0,QUIT_PENALTY.debtMinutes-quitMinutesOnDay(data,routineDay(new Date(now)))));
 const won=data.money?Math.min(QUIT_PENALTY.won,Math.max(0,moneySummary(data).balance+QUIT_PENALTY.debtWon)):0;
 return minutes||won?{id,minutes,won}:null;
}
export function recordQuitPenalty(data:RoutineData,now=Date.now()):RoutineData{
 const due=focusQuitPenalty(data,now);if(!due)return data;
 const at=new Date(now).toISOString(),day=routineDay(new Date(now)),rows=Array.isArray(data.focusPenalties)?data.focusPenalties:[];
 const row:FocusPenalty={id:due.id,timerId:data.bookTimer!.id,at,day,minutes:due.minutes,won:due.won};
 return {...data,focusPenalties:[...rows,row],...(data.money&&due.won?{money:{...data.money,entries:[...data.money.entries,{id:due.id,kind:'adjustment' as const,amount:-due.won,at,day,note:'공부 중간에 마친 벌점'}]}}:{})};
}
export const penaltyLabel=(due:{minutes:number;won:number}|null)=>due?'벌점 '+[due.minutes?due.minutes+'분':'',due.won?due.won.toLocaleString('ko-KR')+'원':''].filter(Boolean).join('·'):'';
/**
 * Study keeps the apps locked until the run is ended in the app, or until the first 04:00 after it was last started, resumed or paused
 * (user decision 2026-11-04). A rest opens them, from its start until the next focus starts, including after it ran out (user decision
 * 2026-11-05). Waiting for the choice after a photo is not a rest and stays locked.
 */
export function focusLockUntil(t:BookTimer|undefined,now=Date.now()){
 if(!t||t.phase==='break'||t.phase==='idle'&&t.awaitingChoice!==true)return 0;
 const started=Date.parse(t.startedAt),touched=typeof t.focusResumedAt==='number'&&Number.isFinite(t.focusResumedAt)?t.focusResumedAt:0;
 if(!Number.isFinite(started))return 0;
 const start=new Date(Math.max(started,touched));
 const until=new Date(start);until.setHours(4,0,0,0);if(start.getHours()>=4)until.setDate(until.getDate()+1);
 return until.getTime()>now?until.getTime():0;
}
/** The fields only a matching build understands. An older build rejects minutes off the 5-minute step and would fail its whole sync. */
export function rewardSyncExtras(data:RoutineData,key:string,native:{supportsHandwritingRewards?:boolean;supportsMinuteHandwriting?:boolean;supportsSpeakingRewards?:boolean;supportsContentRewards?:boolean;supportsPromiseRewards?:boolean}|null|undefined):{handwriting?:number;penalty?:number;speaking?:number;content?:number;promise?:number}{
 if(!native?.supportsHandwritingRewards)return {};
 // A kept promise has its own key (0 or 10). An older build without it is never sent one, since an unknown value fails its whole sync.
 const spoken=speakingBonus(data.days[key]),speaking=native.supportsSpeakingRewards?{speaking:spoken-spoken%5}:{},promise=native.supportsPromiseRewards?{promise:promiseBonus(data.days[key])}:{},content=native.supportsContentRewards?{content:contentBonus(data.days[key])}:{};
 // Stage minutes a rest paid, and the 5 minutes for starting as reserved (S1-10), go with the photo minutes: the phone
 // counts them the same way, so no build needs a new key.
 // BL-26: button seconds, as whole minutes, go the same way.
 // BL-24 A: three-line minutes go with the photo minutes too (no new native key).
 const value=(data.days[key]?.bonus?.handwriting??0)+focusBreakBonus(data.days[key])+reservationBonus(data.days[key])+gradeBonusMinutes(data.days[key])+recallBonus(data.days[key])+japaneseRecitationBonus(data.days[key])+pushupMinutes(data.days[key]);
 return native.supportsMinuteHandwriting?{handwriting:value,penalty:basePenaltyMinutesOnDay(data,key),...speaking,...content,...promise}:{handwriting:value-value%5};
}
