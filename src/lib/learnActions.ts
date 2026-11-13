// 배움 링크의 행동을 기존 목표·루틴에 넣는다. 저장 길은 원래 함수 그대로(saveGoal, saveMorningSteps/saveEveningSteps).
import {SUGGESTED_EVENING,saveEveningSteps} from './dailyPlan';
import {GOAL_TITLE_LIMIT} from './primaryGoal';
import {saveGoal} from './routineGoals';
import {DEFAULT_MORNING,saveMorningSteps,type MorningStep,type RoutineData} from './routineModel';
import type {RoutineSlot} from './learnLinks';

/** 새 목표의 주간 횟수 기본값. 목표 화면에서 바꿀 수 있다. */
export const LEARN_GOAL_WEEKLY_DAYS=3;
/** 루틴에 넣는 행동의 기본 시간(분). 최소 행동(작게 하는 날)에는 넣지 않는다. */
export const LEARN_STEP_MINUTES=5;

export function addLearnGoal(data:RoutineData,text:string,now=new Date()):RoutineData{
 return saveGoal(data,{title:text.trim().slice(0,GOAL_TITLE_LIMIT),weeklyTargetDays:LEARN_GOAL_WEEKLY_DAYS},undefined,now);
}

export function addLearnRoutineStep(data:RoutineData,slot:RoutineSlot,text:string,now=new Date()):RoutineData{
 const title=text.trim().slice(0,60);
 const current=(slot==='morning'?data.morningSteps??DEFAULT_MORNING:data.eveningSteps??SUGGESTED_EVENING).map(s=>({...s}));
 if(current.some(s=>s.title.trim()===title))throw new Error('이미 루틴에 있는 행동이에요.');
 if(current.length>=12)throw new Error('루틴 행동은 12개까지예요. 루틴 설정에서 하나를 빼 주세요.');
 const step:MorningStep={id:`learn-${now.getTime()}`,title,detail:'',minimum:false,minutes:LEARN_STEP_MINUTES};
 return slot==='morning'?saveMorningSteps(data,[...current,step]):saveEveningSteps(data,[...current,step]);
}
