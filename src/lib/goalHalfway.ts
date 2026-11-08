import {addDays,parseDateKey,weekStartOf} from './dateUtils';
import {hasGoalLinks,isGoalLinkedStudyDay,readGoals,type Goal} from './routineGoals';
import {routineDay,type RoutineData} from './routineModel';

/**
 * BL-83 (idea #66, round 4 ⭐, Grace): one card once a goal's period is half over, comparing the pace so far with the weekly target.
 * It reads saved records only; the one thing it saves is which of the three answers was chosen, so the card shows once per goal.
 * Pace counts finished Monday–Sunday weeks only: a first week cut short by the start date and the current week are left out.
 */
export type GoalHalfwayChoice='keep'|'week'|'date';
export type GoalHalfwayRow={choice:GoalHalfwayChoice;at:string};
export type GoalHalfway={startedOn:string;dueOn:string;days:number;remainingLabel:string;pace:number|null;projected:number|null;targetDays:number;targetProjected:number;weeks:{n:number;days:number}[]};

/** The bars the card has room for. The pace still uses every finished week. */
export const HALFWAY_BARS=6;
const CHOICES:readonly GoalHalfwayChoice[]=['keep','week','date'];
const DAY_KEY=/^\d{4}-\d{2}-\d{2}$/;
const DAY_MS=86400000;
const daysBetween=(from:string,to:string)=>Math.round((parseDateKey(to).getTime()-parseDateKey(from).getTime())/DAY_MS)+1;

function rows(data:RoutineData):Record<string,GoalHalfwayRow>{
 const out:Record<string,GoalHalfwayRow>={},raw=data.goalHalfway;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(const [k,v] of Object.entries(raw as Record<string,unknown>)){
  if(!v||typeof v!=='object')continue;
  const r=v as Record<string,unknown>;
  if(CHOICES.includes(r.choice as GoalHalfwayChoice)&&typeof r.at==='string')out[k]={choice:r.choice as GoalHalfwayChoice,at:r.at};
 }
 return out;
}

/** The card's numbers, or null when it should not show (no date or links, not half over, past the date, answered, or no finished week yet). */
export function goalHalfway(data:RoutineData,goal:Goal,today:string):GoalHalfway|null{
 if(goal.completedAt||!goal.dueDate||!DAY_KEY.test(goal.dueDate)||!hasGoalLinks(goal)||rows(data)[goal.id])return null;
 const created=Date.parse(goal.createdAt);if(!Number.isFinite(created))return null;
 const startedOn=routineDay(new Date(created)),dueOn=goal.dueDate;
 if(dueOn<=startedOn||today>dueOn)return null;
 const days=daysBetween(startedOn,dueOn);
 if(today<addDays(startedOn,Math.floor(days/2)))return null;
 const startMonday=weekStartOf(startedOn),firstWeek=startMonday===startedOn?startMonday:addDays(startMonday,7),thisWeek=weekStartOf(today),weeks:{n:number;days:number}[]=[];
 for(let monday=firstWeek,n=1;monday<thisWeek;monday=addDays(monday,7),n++){
  let studied=0;
  for(let i=0;i<7;i++)if(isGoalLinkedStudyDay(data,goal,addDays(monday,i)))studied++;
  weeks.push({n,days:studied});
 }
 if(!weeks.length)return null;
 const remaining=daysBetween(today,dueOn),average=weeks.reduce((sum,w)=>sum+w.days,0)/weeks.length;
 const upTo=(perWeek:number)=>Math.min(remaining,Math.round(perWeek*remaining/7));
 return {
  startedOn,dueOn,days,
  remainingLabel:remaining%7?`남은 ${remaining}일`:`남은 ${remaining/7}주`,
  pace:average?Number(average.toFixed(1)):null,
  projected:average?upTo(average):null,
  targetDays:goal.weeklyTargetDays,
  targetProjected:upTo(goal.weeklyTargetDays),
  weeks:weeks.slice(-HALFWAY_BARS),
 };
}

/** Saves which answer was chosen. Rows of goals that no longer exist are dropped. */
export function setGoalHalfwayChoice(data:RoutineData,goalId:string,choice:GoalHalfwayChoice,now=Date.now()):RoutineData{
 if(!CHOICES.includes(choice))throw new Error('고를 수 있는 답이 아니에요.');
 const goals=readGoals(data).goals;
 if(!goals.some(goal=>goal.id===goalId))throw new Error('목표를 찾지 못했어요.');
 const kept=Object.fromEntries(Object.entries(rows(data)).filter(([id])=>goals.some(goal=>goal.id===id)));
 return {...data,goalHalfway:{...kept,[goalId]:{choice,at:new Date(now).toISOString()}}};
}
