import {addDays} from './dateUtils';
import {isActivityComplete,routineActivities,routineStreak} from './routineActivity';
import type {RoutineData} from './routineModel';

export type FriendTraceDay={key:string;label:string;isToday:boolean;titles:string[]};
const weekdays=['일','월','화','수','목','금','토'];
const weekdayOf=(key:string)=>{const [y,m,d]=key.split('-').map(Number);return weekdays[new Date(y,m-1,d,12).getDay()]};
export const friendTraceDate=(key:string)=>{const [,m,d]=key.split('-').map(Number);return `${m}월 ${d}일`};

/** 친구들 탭에 보여줄 흔적만 읽어 온다. 저장 데이터는 바꾸지 않는다. */
export function friendTraces(data:RoutineData,today:string){
 const recent:FriendTraceDay[]=Array.from({length:7},(_,i)=>addDays(today,i-6)).map(key=>({key,label:key===today?'오늘':weekdayOf(key),isToday:key===today,titles:routineActivities(data,key).filter(isActivityComplete).map(a=>a.title)}));
 const totalDays=routineStreak(data,today).completedDays.length;
 const latest=[...recent].reverse().find(day=>day.titles.length>0);
 return {recent,totalDays,latest,state:totalDays===0?'none' as const:latest?'recent' as const:'quiet' as const};
}
