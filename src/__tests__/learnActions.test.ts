import {addLearnGoal,addLearnRoutineStep,LEARN_GOAL_WEEKLY_DAYS} from '../lib/learnActions';
import {SUGGESTED_EVENING} from '../lib/dailyPlan';
import {readGoals,saveGoal} from '../lib/routineGoals';
import {DEFAULT_MORNING,type RoutineData} from '../lib/routineModel';

const base={version:1,decks:[],words:[],days:{},newLimit:10} as unknown as RoutineData;
const now=new Date(2026,10,13,9);

test('an action becomes a goal through the normal goal path',()=>{
 const next=addLearnGoal(base,'  한 달 동안 매일 10분 읽기  ',now);
 const {goals}=readGoals(next);
 expect(goals).toHaveLength(1);
 expect(goals[0]).toMatchObject({title:'한 달 동안 매일 10분 읽기',weeklyTargetDays:LEARN_GOAL_WEEKLY_DAYS});
});

test('the active goal limit still applies',()=>{
 let data=base;
 for(let i=0;i<3;i++)data=saveGoal(data,{title:`목표${i}`,weeklyTargetDays:3},undefined,new Date(now.getTime()+i));
 expect(()=>addLearnGoal(data,'넷째',now)).toThrow('3개까지');
});

test('an action joins the end of the evening or morning routine, not the minimum steps',()=>{
 const evening=addLearnRoutineStep(base,'evening','자기 전 휴대폰 거실에 두기',now);
 expect(evening.eveningSteps!.length).toBe(SUGGESTED_EVENING.length+1);
 expect(evening.eveningSteps![evening.eveningSteps!.length-1]).toMatchObject({title:'자기 전 휴대폰 거실에 두기',minimum:false,minutes:5});
 expect(evening.morningSteps).toBeUndefined();
 const morning=addLearnRoutineStep(base,'morning','물 한 컵',now);
 expect(morning.morningSteps!.map(s=>s.title)).toEqual([...DEFAULT_MORNING.map(s=>s.title),'물 한 컵']);
 expect(()=>addLearnRoutineStep(morning,'morning','물 한 컵',now)).toThrow('이미 루틴에');
});
