import {weekStartOf} from './dateUtils';
import {emergencyGoal} from './goalReminder';
import type {RoutineData} from './routineModel';
import {activeGoals,readGoals} from './routineGoals';

/**
 * BL-65 (아이디어 #16, 대표님 선택 11/8): 잠금 화면 목표 위젯에 앱이 넘기는 값. 그리는 것은 Ian(Swift)이다.
 * 고르는 목표는 긴급 해제 카드와 같다(이번 주 가장 뒤처진 목표, goalReminder.emergencyGoal). 둘이 다른 목표를 말하지 않게.
 * 날짜 계산은 위젯이 한다: 남은 날은 dueDate와 오늘(04시 기준)로, 이번 주 n일은 weekStart가 오늘의 주와 다르면 0으로 본다.
 * 그래서 앱을 며칠 안 열어도 위젯 숫자가 틀리지 않는다. 모르는 값은 null(지어내지 않는다).
 * v: 모양이 바뀌면 올린다. 위젯은 모르는 v면 "앱을 열어 주세요"만 보여 준다.
 */
export const GOAL_WIDGET_TITLE_MAX=24,GOAL_WIDGET_WHY_MAX=40;
export type GoalWidgetGoal={title:string;why:string|null;dueDate:string|null;week:{count:number;target:number}|null;others:number};
export type GoalWidgetPayload={v:1;day:string;weekStart:string;goal:GoalWidgetGoal|null};

/** 줄바꿈은 빈칸으로, max자를 넘으면 max-1자+…(이모지도 한 자). */
function cut(text:string,max:number){
 const chars=[...text.replace(/\s+/g,' ').trim()];
 return chars.length>max?chars.slice(0,max-1).join('')+'…':chars.join('');
}

export function goalWidgetPayload(data:RoutineData,today:string):GoalWidgetPayload{
 const base={v:1 as const,day:today,weekStart:weekStartOf(today)},shown=emergencyGoal(data,today);
 if(!shown)return {...base,goal:null};
 const {goal,week}=shown,why=goal.why?.trim();
 return {...base,goal:{
  title:cut(goal.title,GOAL_WIDGET_TITLE_MAX),
  why:why?cut(why,GOAL_WIDGET_WHY_MAX):null,
  dueDate:goal.dueDate??null,
  week:week??null,
  others:activeGoals(readGoals(data).goals).length-1,
 }};
}
