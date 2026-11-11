jest.mock('../lib/supabase',()=>({supabase:{}}));
import {emptyData, emptyDay, earned, getDay, type RoutineData} from '../lib/routineModel';
import {saveGoal, readGoals} from '../lib/routineGoals';
import {addSmallGoal, completeSmallGoal, readSmallGoals, SMALL_GOAL_POLICY} from '../lib/smallGoals';
import {makeBackup, openBackup} from '../lib/routineBackup';
import {openSavedData, validateRoutineData} from '../lib/safeLoad';
import {rewardSyncExtras} from '../lib/focusPenalty';

const at=new Date(2026,10,11,9).getTime(),day='2026-11-11',owner='00000000-0000-4000-8000-000000000059';
const clone=<T>(x:T):T=>JSON.parse(JSON.stringify(x));
const roundTrip=(data:RoutineData)=>openBackup(clone(makeBackup(data,owner)),owner,new Date(at+3600000)).data;
function completed(){
 let data=saveGoal(emptyData(),{title:'가짜 큰 목표',why:'',dueDate:'',weeklyTargetDays:3},undefined,new Date(at));
 data=addSmallGoal(data,readGoals(data).goals[0].id,{title:'가짜 작은 목표',dueAt:new Date(at+7200000).toISOString()},at);
 return completeSmallGoal(data,readSmallGoals(data)[0].id,at+1800000);
}
test('independent backup codec keeps a real synthetic small-goal completion idempotent',()=>{
 const data=completed(),restored=roundTrip(data),id=readSmallGoals(restored)[0].id;
 expect(restored).toEqual(clone(data));expect(earned(getDay(restored,day))).toBe(5);
 expect(completeSmallGoal(restored,id,at+3600000)).toBe(restored);
});
test.each([31,35,999])('review blocker: corrupt bonus.smallGoal=%i survives safe load/backup and is sent as earned time',value=>{
 const data={...emptyData(),days:{[day]:{...emptyDay(),bonus:{smallGoal:value}}}};
 const opened=roundTrip(openSavedData(data,new Date(at)));
 expect(SMALL_GOAL_POLICY.dailyRewardCapMinutes).toBe(30);
 expect(()=>validateRoutineData(opened)).not.toThrow();
 // Reproduction of a gap, not approval: no completed small goals exist at all.
 expect(readSmallGoals(opened)).toEqual([]);
 expect(earned(getDay(opened,day))).toBe(value);
 expect(rewardSyncExtras(opened,day,{supportsHandwritingRewards:true,supportsMinuteHandwriting:true}).handwriting).toBe(value);
});
test('review blocker: a completion marker lost while its saved reward remains can pay the same synthetic goal again',()=>{
 const data=completed(),id=data.smallGoals![0].id;
 delete data.smallGoals![0].doneAt;
 const restored=roundTrip(openSavedData(data,new Date(at)));
 expect(restored.smallGoals![0].rewardMinutes).toBe(5);
 expect(earned(getDay(restored,day))).toBe(5);
 expect(earned(getDay(completeSmallGoal(restored,id,at+3600000),day))).toBe(10);
});
