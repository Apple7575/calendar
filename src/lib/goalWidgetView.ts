import type {GoalWidgetPayload} from './goalWidget';

/**
 * BL-65: what the Lock Screen goal widget shows. This is the TS mirror of targets/widget/GoalWidget.swift (Windows cannot
 * compile Swift, so goalWidgetView.test.ts pins these rules and checks the Swift source for the same words).
 * The widget works dates out itself, so the numbers stay right on days the app is not opened.
 */
export const GOAL_WIDGET_EMPTY='목표를 정해 볼까요?',GOAL_WIDGET_OPEN_APP='앱을 열어 주세요';
export type GoalWidgetView={state:'openApp'|'empty'|'goal';title:string;detail:string|null;why:string|null;inline:string};

/** Days since 1970-01-01, or null when the key is not YYYY-MM-DD. */
function dayNumber(key:string){
 const parts=key.split('-').map(Number);
 if(parts.length!==3||parts.some(n=>!Number.isInteger(n)))return null;
 return Math.floor(Date.UTC(parts[0],parts[1]-1,parts[2])/86400000);
}
/** Monday of that day's week. 1970-01-01 was a Thursday. */
const mondayNumber=(day:number)=>day-(((day+3)%7)+7)%7;

export function goalDueLabel(dueDate:string|null,today:string):string|null{
 if(dueDate===null)return null;
 const due=dayNumber(dueDate),now=dayNumber(today);
 if(due===null||now===null)return null;
 const left=due-now;
 return left>0?`D-${left}`:left===0?'오늘까지':'날짜 지남';
}

/** In a later week nothing is counted yet, so the count is 0 until the app writes again. */
export function goalWeekLabel(week:{count:number;target:number}|null,weekStart:string,today:string):string|null{
 if(week===null)return null;
 const start=dayNumber(weekStart),now=dayNumber(today);
 if(start===null||now===null)return null;
 return `이번 주 ${mondayNumber(now)===start?week.count:0}/${week.target}일`;
}

/** The line above the clock holds about 14 Korean letters, so a long name is cut to keep D-n visible (Diana 11/9). */
export const GOAL_INLINE_NAME_MAX=10;
function inlineName(title:string){
 const chars=[...title];
 return chars.length>GOAL_INLINE_NAME_MAX?chars.slice(0,GOAL_INLINE_NAME_MAX-1).join('')+'…':title;
}

/** Anything but shape 1 (or nothing saved yet) only asks to open the app. */
export function goalWidgetView(payload:GoalWidgetPayload|{v:number}|null,today:string):GoalWidgetView{
 if(!payload||payload.v!==1){return {state:'openApp',title:GOAL_WIDGET_OPEN_APP,detail:null,why:null,inline:GOAL_WIDGET_OPEN_APP};}
 const {goal,weekStart}=payload as GoalWidgetPayload;
 if(!goal)return {state:'empty',title:GOAL_WIDGET_EMPTY,detail:null,why:null,inline:GOAL_WIDGET_EMPTY};
 const due=goalDueLabel(goal.dueDate,today),week=goalWeekLabel(goal.week,weekStart,today);
 const detail=[due,week].filter(Boolean).join(' · ')||null,short=due??week;
 return {state:'goal',title:goal.title,detail,why:goal.why,inline:short?`${inlineName(goal.title)} · ${short}`:goal.title};
}

/** BL-45 switch on: the reason never leaves the app (Sophie 11/8). The goal name and days stay. */
export function goalWidgetForLockScreen(payload:GoalWidgetPayload,hideSubject:boolean):GoalWidgetPayload{
 return hideSubject&&payload.goal?{...payload,goal:{...payload.goal,why:null}}:payload;
}
