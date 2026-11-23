import {getDay,withDay,type Day,type RoutineData} from './routineModel';

export type PushupPolicy={repsPerSet:number;minutesPerSet:number;dailyMinutes:number};
export type PushupCredit={id:string;reps:number;minutes:number};

const creditsOf=(day:Day|undefined)=>Array.isArray(day?.pushupCredits)?day.pushupCredits.filter(row=>row&&typeof row.id==='string'&&Number.isSafeInteger(row.minutes)&&row.minutes>0):[];
export const pushupMinutes=(day:Day|undefined)=>creditsOf(day).reduce((total,receipt)=>total+receipt.minutes,0);

export function pushupAward(reps:number,earned:number,policy:PushupPolicy){
 return Math.max(0,Math.min(policy.dailyMinutes-earned,Math.floor(reps/policy.repsPerSet)*policy.minutesPerSet));
}

/** A camera session can be redeemed once, including after a storage retry. */
export function creditPushups(data:RoutineData,key:string,id:string,reps:number,policy:PushupPolicy):RoutineData{
 const day=getDay(data,key),receipts=creditsOf(day);
 if(!id||!Number.isSafeInteger(reps)||reps<1||receipts.some(receipt=>receipt.id===id))return data;
 const minutes=pushupAward(reps,pushupMinutes(day),policy);
 if(!minutes)return data;
 return withDay(data,key,current=>({...current,pushupCredits:[...receipts,{id,reps,minutes}]}));
}
