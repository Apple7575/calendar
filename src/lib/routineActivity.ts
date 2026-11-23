import {getDay,morningRewardLevel,morningWords,morningWordTarget,routineDay,RoutineData,studyProgress} from './routineModel';
import {addDays} from './dateUtils';
import {eveningSteps} from './dailyPlan';
import {streakWithRescue} from './streaks';
import {outputUnitsOnDay,OUTPUT_POLICY} from './handwriting';
export type ActivityStatus='none'|'progress'|'min'|'full';
export type RoutineActivity={id:string;title:string;status:ActivityStatus};
export const activityStatusLabel:Record<ActivityStatus,string>={none:'기록 없음',progress:'진행 중',min:'간단하게 완료',full:'완료'};
const paidStatus=(paid:number,full:number,partial=false):ActivityStatus=>paid>=full?'full':paid>0?'min':partial?'progress':'none';
/** Extend this catalog when adding a routine; calendar and streak UI consume the same entries. */
export function routineActivities(data:RoutineData,key:string):RoutineActivity[]{
 const day=getDay(data,key),evening=eveningSteps(data,key),checks=day.evening??[];
 const minimum=evening.map((s,i)=>s.minimum?i:-1).filter(i=>i>=0);
 const eveningStatus:ActivityStatus=checks.some(Boolean)?evening.length>0&&evening.every((_,i)=>checks[i])?'full':minimum.length>0&&minimum.every(i=>checks[i])?'min':'progress':'none';
 const sessions=(data.bookSessions??[]).filter(s=>routineDay(new Date(s.completedAt))===key);
 return [
  {id:'morning',title:'아침 루틴',status:morningRewardLevel(day)??(day.morning.some(Boolean)?'progress':'none')},
  {id:'words',title:'단어 학습',status:day.wordRewards?(studyProgress(day).full?'full':studyProgress(day).min?'min':day.responses>0?'progress':'none'):paidStatus(day.paid.words,20,day.responses>0)},
  {id:'gym',title:'운동',status:paidStatus(day.paid.gym,30)},
  {id:'evening',title:'저녁 루틴',status:eveningStatus},
  {id:'book',title:'집중 공부',status:outputUnitsOnDay(data,key)>=OUTPUT_POLICY.goalUnits||sessions.some(s=>s.rewardMode!=='output'&&!!s.note.trim())?'full':sessions.length||outputUnitsOnDay(data,key)>0?'progress':'none'},
 ];
}
/**
 * Whether any study happened on the day: a finished focus set, a focus or rest still running that started that day, or
 * handwriting. Looser than a complete routine (S2-22): the Today friend uses it so it never says "not yet" after a session.
 */
export function studiedToday(data:RoutineData,key:string):boolean{
 if((data.bookSessions??[]).some(s=>s&&s.seconds>0&&routineDay(new Date(s.completedAt))===key))return true;
 const t=data.bookTimer;if(t&&t.phase!=='idle'&&Number.isFinite(Date.parse(t.startedAt))&&routineDay(new Date(t.startedAt))===key)return true;
 return outputUnitsOnDay(data,key)>0;
}
export const isActivityComplete=(activity:RoutineActivity)=>activity.status==='min'||activity.status==='full';
export function activityDays(data:RoutineData):string[]{return [...new Set([...Object.keys(data.days),...(data.bookSessions??[]).map(s=>routineDay(new Date(s.completedAt)))])].sort();}
/** Seconds of finished focus sessions on a day, by the 04:00 day of when each ended, in any study mode. */
export function focusSecondsOnDay(data:RoutineData,dayKey:string){
 return (Array.isArray(data.bookSessions)?data.bookSessions:[]).filter(s=>s&&Number.isSafeInteger(s.seconds)&&s.seconds>=0&&Number.isFinite(Date.parse(s.completedAt))&&routineDay(new Date(s.completedAt))===dayKey).reduce((n,s)=>n+s.seconds,0);
}
/** BL-126, decision #75: what "twice the day" means. The only place these numbers live. */
export const STREAK_RESCUE={morningWordsTimes:2,focusMinutes:50} as const;
/** Full morning, twice its words (or every word left, as the morning itself allows), and the doubled focus time. Nothing is saved: it is read from the day's records. */
export function streakRescueNeeds(data:RoutineData,key:string){
 const {done,available}=morningWords(data,key,'full'),words=Math.min(morningWordTarget(data,key,'full')*STREAK_RESCUE.morningWordsTimes,done+available);
 const morning=morningRewardLevel(getDay(data,key))==='full',minutes=Math.floor(focusSecondsOnDay(data,key)/60);
 return [
  {id:'morning' as const,done:morning?1:0,target:1,met:morning},
  {id:'words' as const,done,target:words,met:done>=words},
  {id:'focus' as const,done:minutes,target:STREAK_RESCUE.focusMinutes,met:minutes>=STREAK_RESCUE.focusMinutes},
 ];
}
export const isStreakRescueDay=(data:RoutineData,key:string)=>streakRescueNeeds(data,key).every(need=>need.met);
export function routineStreak(data:RoutineData,today:string){
 const completedDays=activityDays(data).filter(key=>key<=today&&routineActivities(data,key).some(isActivityComplete));
 const done=new Set(completedDays),rescueDays=completedDays.filter(key=>!done.has(addDays(key,-1))&&isStreakRescueDay(data,key));
 // Days a double brought back. They count and show as lit, but completedDays stays the days really done.
 const bridgedDays=rescueDays.filter(key=>done.has(addDays(key,-2))).map(key=>addDays(key,-1));
 return {...streakWithRescue(completedDays,rescueDays,today),todayDone:done.has(today),completedDays,bridgedDays};
}
