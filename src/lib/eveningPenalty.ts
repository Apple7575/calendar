import {eveningDeadline,eveningRequiredDone} from './dailyPlan';
import {getDay,type RoutineData} from './routineModel';

export const EVENING_PENALTY_MINUTES=10;

export function finishedEveningByDeadline(data:RoutineData,key:string,now=Date.now()):boolean{
 const day=getDay(data,key),deadline=eveningDeadline(key);
 return now<deadline?eveningRequiredDone(data,key):typeof day.eveningDoneAt==='number'&&day.eveningDoneAt<=deadline;
}

export function eveningPenaltyOnDay(data:RoutineData,key:string):number{
 return data.eveningPenaltyByDay?.[key]===EVENING_PENALTY_MINUTES?EVENING_PENALTY_MINUTES:0;
}

export function reconcileEveningPenalties(data:RoutineData,deviceDay:string,device:Record<string,number>):RoutineData{
 const previous=data.eveningPenaltyByDay??{},next={...previous};
 // The current day's receipt can be corrected if a timely completion finished syncing after the cutoff.
 if(device[deviceDay]!==EVENING_PENALTY_MINUTES)delete next[deviceDay];
 for(const [day,minutes] of Object.entries(device))if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&day<=deviceDay&&minutes===EVENING_PENALTY_MINUTES)next[day]=minutes;
 return JSON.stringify(previous)===JSON.stringify(next)?data:{...data,eveningPenaltyByDay:next};
}
