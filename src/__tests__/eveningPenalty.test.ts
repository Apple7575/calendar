import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {completeGuidedStep,eveningDeadline,SUGGESTED_EVENING} from '../lib/dailyPlan';
import {eveningPenaltyOnDay,finishedEveningByDeadline,reconcileEveningPenalties} from '../lib/eveningPenalty';
import {penaltyMinutesOnDay,rewardSyncExtras} from '../lib/focusPenalty';
import {emptyData,emptyDay,earn,getDay,morningRewardLevel} from '../lib/routineModel';
import {penaltyRowsOn} from '../lib/walletPenaltyDetails';

const day='2026-11-23';
const deadline=eveningDeadline(day);

test('the chosen minimum counts if completed by local 23:00, while a late finish remains late',()=>{
 expect(new Date(deadline).getHours()).toBe(23);
 const min=(time:number)=>SUGGESTED_EVENING.reduce((data,step,index)=>step.minimum?completeGuidedStep(data,day,'evening',index,'min',time):data,emptyData());
 expect(finishedEveningByDeadline(min(deadline),day,deadline+1000)).toBe(true);
 expect(finishedEveningByDeadline(min(deadline+1000),day,deadline+10000)).toBe(false);
 expect(finishedEveningByDeadline(emptyData(),day,deadline-1000)).toBe(false);
});

test('the phone receipt persists once and does not go back into the native aggregate',()=>{
 const base=emptyData(),receipt={[day]:10},native={supportsHandwritingRewards:true,supportsMinuteHandwriting:true};
 const charged=reconcileEveningPenalties(base,day,receipt);
 expect(reconcileEveningPenalties(charged,day,receipt)).toBe(charged);
 expect(penaltyMinutesOnDay(charged,day)).toBe(10);
 expect(rewardSyncExtras(charged,day,native).penalty).toBe(0);
 expect(penaltyRowsOn(charged,day)).toEqual([{id:`evening:${day}`,kind:'저녁 루틴',minutes:10,won:0,at:'23:00',why:'저녁 루틴을 밤 11시까지 마치지 못했어요'}]);
 expect(eveningPenaltyOnDay(reconcileEveningPenalties(charged,day,{}),day)).toBe(0);
 expect(eveningPenaltyOnDay(reconcileEveningPenalties(charged,'2026-11-24',{}),day)).toBe(10);
});

test('small and full pay 10 and 20, while legacy 10 still counts as a full completion',()=>{
 const small=earn(emptyData(),day,'morning','min'),full=earn(small,day,'morning','full');
 expect(getDay(small,day).paid.morning).toBe(10);
 expect(morningRewardLevel(getDay(small,day))).toBe('min');
 expect(getDay(full,day).paid.morning).toBe(20);
 expect(morningRewardLevel(getDay(earn(full,day,'morning','min'),day))).toBe('full');
 expect(morningRewardLevel({...emptyDay(),paid:{morning:10,words:0,gym:0}})).toBe('full');
});

test('native monitor settles before rollover; the same receipt is included in the balance and carry',()=>{
 const source=(name:string)=>readFileSync(resolve(__dirname,'../..',name),'utf8');
 const swift=source('modules/routine-screen-time/ios/ScreenTimeState.swift');
 expect(source('targets/screentime/ScreenTimeState.swift')).toBe(swift);
 expect(swift.indexOf('settleEveningPenalty(&state)')).toBeLessThan(swift.indexOf('if state.day != dayKey()'));
 expect(swift).toContain('state.day >= from');
 expect(swift).toContain('state.eveningPenaltyByDay?[state.day] == nil');
 expect(swift).toContain('intervalStart: DateComponents(hour: 23)');
 expect(swift).toContain('let penalty = totalPenalty(state)');
 expect(swift).toContain('- totalPenalty(state)');
});
