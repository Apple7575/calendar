import type {RoutineData} from './routineModel';
import type {ScreenTimeStatus} from './screenTime';
import {promiseOutcomesOn} from './commitments';
import {emergencyUnlocksOn} from './emergencyUnlock';
import {QUIT_PENALTY} from './focusPenalty';

type PenaltyRow={id:string;kind:'공부 중단'|'긴급 해제'|'놓친 약속';minutes:number;won:number|null};
const whole=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
/** Reads committed rows only; device aggregate differences are not invented causes.
 * This is a historical view, not a settlement or a new penalty receipt. */
export function walletPenaltyDetails(data:RoutineData,key:string,native:ScreenTimeStatus|null){
 const rows:PenaltyRow[]=[];
 for(const p of Array.isArray(data.focusPenalties)?data.focusPenalties:[]){
  if(p&&typeof p.id==='string'&&p.day===key&&whole(p.minutes)&&p.minutes<=QUIT_PENALTY.minutes)rows.push({id:p.id,kind:'공부 중단',minutes:p.minutes,won:whole(p.won)?p.won:null});
 }
 for(const p of emergencyUnlocksOn(data,key))rows.push({id:p.id,kind:'긴급 해제',minutes:p.minutes,won:whole(p.won)?p.won:null});
 for(const p of promiseOutcomesOn(data,key))if(p.status==='missed')rows.push({id:'promise:'+p.promiseDay,kind:'놓친 약속',minutes:p.minutes,won:p.won});
 const current=native?.day===key;
 const nativeMinutes=current&&whole(native?.penaltyMinutes)?native.penaltyMinutes:undefined;
 const carriedMinutes=current&&whole(native?.debtMinutes)?native.debtMinutes:undefined;
 const recordedMinutes=rows.reduce((n,row)=>n+row.minutes,0);
 return {rows,recordedMinutes,nativeMinutes,carriedMinutes,unexplainedMinutes:nativeMinutes===undefined?0:Math.max(0,nativeMinutes-recordedMinutes),mismatch:nativeMinutes!==undefined&&nativeMinutes!==recordedMinutes};
}
