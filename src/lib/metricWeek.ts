// 홈 숫자 3개(연속·시간·돈)의 '이번 주' 칸(BL-20). 기존 기록을 읽어 날짜별로 모으기만 한다. 보상 계산·저장은 하지 않는다.
import type {RoutineData} from './routineModel';
import {earned,getDay,routineDay} from './routineModel';
import {routineStreak} from './routineActivity';
import {addDays,parseDateKey} from './dateUtils';

export type WeekDay={key:string;label:string;today:boolean;future:boolean};
export const WEEK_LABELS=['월','화','수','목','금','토','일'];

/** dayKey가 든 주의 월요일~일요일. */
export function weekDays(dayKey:string):WeekDay[]{
 const monday=addDays(dayKey,-((parseDateKey(dayKey).getDay()+6)%7));
 return WEEK_LABELS.map((label,i)=>{const key=addDays(monday,i);return {key,label,today:key===dayKey,future:key>dayKey}});
}
/** 이번 주 실천한 날(연속 실천과 같은 기준: 최소 목표 포함). */
export function streakWeek(data:RoutineData,dayKey:string){
 const streak=routineStreak(data,dayKey),done=new Set([...streak.completedDays,...streak.bridgedDays]);
 return weekDays(dayKey).map(d=>({...d,done:done.has(d.key)}));
}
/** 이번 주 날마다 실천으로 모은 시간(분). 시간 보관함의 '실천으로 모은 합계'와 같은 계산(earned)이다. */
export function timeWeek(data:RoutineData,dayKey:string){
 return weekDays(dayKey).map(d=>({...d,value:d.future?0:earned(getDay(data,d.key))}));
}
/** 이번 주 날마다 적립한 돈(원). 누적 보상과 같은 항목(보상·조정)만 날짜별로 더한다. */
export function moneyWeek(data:RoutineData,dayKey:string){
 const sums=new Map<string,number>();
 for(const e of data.money?.entries??[]){if(e.kind!=='reward'&&e.kind!=='adjustment')continue;const key=e.day??routineDay(new Date(e.at));sums.set(key,(sums.get(key)??0)+e.amount);}
 return weekDays(dayKey).map(d=>({...d,value:d.future?0:sums.get(d.key)??0}));
}
