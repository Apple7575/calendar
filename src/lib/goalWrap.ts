import {addDays,weekStartOf} from './dateUtils';
import {goalSecondsOn} from './goalTime';
import {activeGoals,goalEndedOn,isGoalLinkedStudyDay,readGoals,saveGoal,setGoalLinks,type Goal} from './routineGoals';
import type {PrimaryGoalInput} from './primaryGoal';
import {routineDay,type RoutineData} from './routineModel';

/**
 * 목표 끝맺음 한 장 (BL-36, 3차 회의 Grace 제안). 목표를 정한 날부터 끝낸 날(진행 중이면 오늘)까지를 한 장으로 돌아본다.
 * 읽기만 한다: 저장 모양·보상·잠금·돈은 그대로다. 공부한 날은 goalTotals와, 시간은 목표 진행의 시간 막대(goalTime)와 같은 기준이다.
 */
export type GoalWrapUp={startedOn:string;endedOn:string;days:number;studiedDays:number;totalSeconds:number;bestWeek:{weekKey:string;seconds:number}|null;why:string;finished:boolean};

const DAY_KEY=/^\d{4}-\d{2}-\d{2}$/;
const created=(goal:Goal)=>{const at=Date.parse(goal.createdAt);return Number.isFinite(at)?routineDay(new Date(at)):null;};

export function goalWrapUp(data:RoutineData,goal:Goal,today:string):GoalWrapUp{
 const ended=goalEndedOn(goal),start=created(goal),endedOn=ended&&ended<today?ended:today;
 const startedOn=start&&DAY_KEY.test(start)&&start<=endedOn?start:endedOn;
 let days=0,studiedDays=0,totalSeconds=0;const weeks=new Map<string,number>();
 for(let key=startedOn;key<=endedOn;key=addDays(key,1)){
  days++;
  if(isGoalLinkedStudyDay(data,goal,key))studiedDays++;
  const seconds=goalSecondsOn(data,goal,key);
  if(seconds>0){totalSeconds+=seconds;const week=weekStartOf(key);weeks.set(week,(weeks.get(week)??0)+seconds);}
 }
 let bestWeek:GoalWrapUp['bestWeek']=null;
 for(const [weekKey,seconds] of weeks)if(!bestWeek||seconds>bestWeek.seconds)bestWeek={weekKey,seconds};
 return {startedOn,endedOn,days,studiedDays,totalSeconds,bestWeek,why:typeof goal.why==='string'?goal.why.trim():'',finished:!!ended};
}

/**
 * 끝맺은 목표에서 다음 목표로 이어 가기: 새 목표를 저장하고, 끝낸 목표에 연결했던 과목·단어장을 그대로 잇는다.
 * 저장은 saveGoal·setGoalLinks만 거친다(진행 중 3개, 한 공부는 진행 중 목표 하나 규칙 그대로).
 * 진행 중인 다른 목표가 이미 가진 공부는 빼고 잇는다. 저장을 막지 않기 위해서다.
 */
export function startNextGoal(data:RoutineData,input:PrimaryGoalInput,fromId:string,now=new Date()):RoutineData{
 const before=new Set(readGoals(data).goals.map(g=>g.id)),saved=saveGoal(data,input,undefined,now);
 const goals=readGoals(saved).goals,made=goals.find(g=>!before.has(g.id)),from=goals.find(g=>g.id===fromId);
 if(!made||!from)return saved;
 const others=activeGoals(goals).filter(g=>g.id!==made.id);
 const links={subjects:from.links.subjects.filter(s=>!others.some(g=>g.links.subjects.includes(s))),deckIds:from.links.deckIds.filter(d=>!others.some(g=>g.links.deckIds.includes(d)))};
 return links.subjects.length+links.deckIds.length?setGoalLinks(saved,made.id,links,now):saved;
}
