import {emptyData,earned,getDay,routineDay,withDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {moneySummary,PROPOSED_MONEY_RATES,startMoneyRewards,validateMoneyState} from '../lib/moneyRewards';
import {validateStudyState} from '../lib/studyHistory';
import {penaltyMinutesOnDay,rewardSyncExtras} from '../lib/focusPenalty';
import {dailyTimeline} from '../lib/dailyTimeline';
import {pauseBookTimer,resumeBookTimer,startBookTimer,stopBookTimer} from '../lib/bookStudy';
import {
 activeWeeklyRules,COMMITMENT_POLICY,dayPromise,repairSavedData,promiseOutcomesOn,placeWeeklyStake,reconcileCommitments,saveWeeklyReview,setTomorrowPromise,
 STUDY_DAY_FOCUS_MINUTES,studyDayKeys,weekKeyOf,weeklyInterest,weeklyStake,saveWeeklyNote,weeklyNote,carriedDebt,carryBreakdown,NO_USE_DEBT_SINCE,noUseDebtSince,
} from '../lib/commitments';

jest.mock('../lib/supabase',()=>({supabase:{}}));
const min=60000;
// 2026-11-09 is a Monday.
const t=(d:number,h:number,m=0)=>new Date(2026,10,d,h,m).getTime();
const MON='2026-11-09',key=(d:number)=>`2026-11-${String(d).padStart(2,'0')}`;
const wallet=(won=0,d:RoutineData=emptyData())=>{
 let w=startMoneyRewards(d,MON,'w',PROPOSED_MONEY_RATES,new Date(t(9,5)));
 if(won)w={...w,money:{...w.money!,entries:[...w.money!.entries,{id:'seed',kind:'reward',amount:won,at:new Date(t(9,5)).toISOString(),note:'seed'}]}};
 return w;
};
/** A day counted as studied: a non-photo focus record with a note, the same as the calendar's 집중 공부 완료. */
const studied=(d:RoutineData,day:number)=>({...d,bookSessions:[...(d.bookSessions??[]),{id:'s'+day,subject:'수능',startedAt:new Date(t(day,9)).toISOString(),completedAt:new Date(t(day,10)).toISOString(),seconds:3600,note:'기출',next:'',rewardMode:'standard' as const}]});
const consumed=(d:RoutineData,c:Record<string,number>):RoutineData=>({...d,playLog:{rows:[],coverage:[],consumed:{...(d.playLog?.consumed??{}),...c}}});
const earnOn=(d:RoutineData,k:string,minutes:number)=>withDay(d,k,day=>({...day,bonus:{...day.bonus,book:minutes}}));

describe('weeks',()=>{
 test.each([['2026-11-09',MON],['2026-11-11',MON],['2026-11-15',MON],['2026-11-16','2026-11-16'],['2026-11-08','2026-11-02']])('%s is in the week of %s',(day,week)=>{
  expect(weekKeyOf(day)).toBe(week);
 });
 test('a Monday before 04:00 still belongs to the week before',()=>{
  expect(weekKeyOf(routineDay(new Date(t(16,3,59))))).toBe(MON);
  expect(weekKeyOf(routineDay(new Date(t(16,4))))).toBe('2026-11-16');
 });
});

describe('studied days',()=>{
 test('only days the calendar counts as 집중 공부 완료, within the week',()=>{
  let d=emptyData();for(const day of [8,9,11,15,16])d=studied(d,day);
  expect(studyDayKeys(d,MON)).toEqual([key(9),key(11),key(15)]);
 });
 test('by the calendar rule alone, a session without a note is not a studied day; 25 focus minutes make it one',()=>{
  const d=studied(emptyData(),9),bare={...d,bookSessions:d.bookSessions!.map(s=>({...s,note:' '}))};
  expect(studyDayKeys(bare,MON,null)).toEqual([]);
  expect(studyDayKeys(bare,MON)).toEqual([MON]);
 });
});

describe('weekly stake',()=>{
 test('placing takes the money now and remembers the target',()=>{
  const d=placeWeeklyStake(wallet(20000),MON,10000,t(9,8));
  expect(moneySummary(d).balance).toBe(10000);
  expect(weeklyStake(d,MON)).toMatchObject({weekKey:MON,canPlace:false,stake:{amount:10000,targetDays:5,studyDays:0,status:'open'}});
 });
 test('only the three amounts',()=>{
  expect(()=>placeWeeklyStake(wallet(50000),MON,7000 as never,t(9,8))).toThrow();
 });
 test('not enough money: cannot place, and the reason says so',()=>{
  const d=wallet(9999);
  expect(weeklyStake(d,MON,t(9,8))).toMatchObject({canPlace:true});
  expect(()=>placeWeeklyStake(d,MON,10000,t(9,8))).toThrow(/잔액/);
  expect(weeklyStake(wallet(4999),MON,t(9,8))).toMatchObject({canPlace:false,reason:expect.stringMatching(/잔액/)});
 });
 test('exactly enough money is enough',()=>{
  expect(moneySummary(placeWeeklyStake(wallet(5000),MON,5000,t(9,8))).balance).toBe(0);
 });
 test('without the money wallet it cannot be placed',()=>{
  expect(weeklyStake(emptyData(),MON,t(9,8))).toMatchObject({canPlace:false,reason:expect.stringMatching(/돈 보상/)});
 });
 test('only on that week\'s Monday',()=>{
  expect(weeklyStake(wallet(20000),key(10),t(10,8))).toMatchObject({canPlace:false,reason:expect.stringMatching(/월요일/)});
  expect(()=>placeWeeklyStake(wallet(20000),key(10),5000,t(10,8))).toThrow(/월요일/);
  // Sunday night after midnight is still Sunday.
  expect(()=>placeWeeklyStake(wallet(20000),MON,5000,t(9,3))).toThrow(/월요일/);
 });
 test('once a week, and the same call twice is harmless',()=>{
  const d=placeWeeklyStake(wallet(20000),MON,5000,t(9,8));
  expect(placeWeeklyStake(d,MON,5000,t(9,9))).toBe(d);
  expect(()=>placeWeeklyStake(d,MON,10000,t(9,9))).toThrow(/이미/);
 });
 const week=(days:number[],amount:5000|10000|20000=10000)=>{let d=placeWeeklyStake(wallet(20000),MON,amount,t(9,8));for(const day of days)d=studied(d,day);return d};
 test('five studied days win back the stake plus 10%, after the next Monday 04:00',()=>{
  const d=week([9,10,11,12,13]);
  expect(reconcileCommitments(d,t(16,3,59))).toBe(d);
  const done=reconcileCommitments(d,t(16,4));
  expect(weeklyStake(done,MON).stake).toMatchObject({status:'won',studyDays:5,payoutWon:11000});
  expect(moneySummary(done).balance).toBe(10000+11000);
  expect(reconcileCommitments(done,t(16,5))).toBe(done);
 });
 test('four studied days lose it',()=>{
  const done=reconcileCommitments(week([9,10,11,12]),t(16,4));
  expect(weeklyStake(done,MON).stake).toMatchObject({status:'lost',studyDays:4});
  expect(moneySummary(done).balance).toBe(10000);
 });
 test('10% is rounded down to the won',()=>{
  expect(weeklyStake(reconcileCommitments(week([9,10,11,12,13],5000),t(16,4)),MON).stake?.payoutWon).toBe(5500);
 });
 test('the target follows the rule chosen in an earlier week, fixed when placed',()=>{
  let d=saveWeeklyReview(wallet(20000),'2026-11-02',{kind:'stakeDays',value:4},t(2,9));
  d=placeWeeklyStake(d,MON,5000,t(9,8));
  d=saveWeeklyReview(d,MON,{kind:'stakeDays',value:6},t(9,9));
  for(const day of [9,10,11,12])d=studied(d,day);
  expect(weeklyStake(reconcileCommitments(d,t(16,4)),MON).stake).toMatchObject({targetDays:4,status:'won'});
 });
});

describe('weekly rules',()=>{
 test('defaults',()=>{
  expect(activeWeeklyRules(emptyData(),MON)).toEqual({stakeDays:5,morningWords:10,reflectTime:2040});
 });
 test('a rule applies from the next Monday, and the latest of each kind carries on',()=>{
  let d=saveWeeklyReview(emptyData(),'2026-11-02',{kind:'morningWords',value:15},t(2,9));
  d=saveWeeklyReview(d,MON,{kind:'reflectTime',value:2050},t(9,9));
  expect(activeWeeklyRules(d,key(8))).toEqual({stakeDays:5,morningWords:10,reflectTime:2040});
  expect(activeWeeklyRules(d,MON)).toEqual({stakeDays:5,morningWords:15,reflectTime:2040});
  expect(activeWeeklyRules(d,'2026-11-16')).toEqual({stakeDays:5,morningWords:15,reflectTime:2050});
 });
 test('a review is saved once; values outside the list are refused',()=>{
  const d=saveWeeklyReview(emptyData(),MON,undefined,t(9,9));
  expect(d.weeklyReviews?.[MON]?.doneAt).toBe(new Date(t(9,9)).toISOString());
  expect(saveWeeklyReview(d,MON,{kind:'stakeDays',value:6},t(9,10))).toBe(d);
  expect(()=>saveWeeklyReview(emptyData(),MON,{kind:'stakeDays',value:7},t(9,9))).toThrow();
  expect(()=>saveWeeklyReview(emptyData(),key(10),undefined,t(10,9))).toThrow();
 });
 test('a reflect time saved under the old 20:30 choice is ignored and falls back to 20:40',()=>{
  const d={...emptyData(),weeklyReviews:{[MON]:{doneAt:'x',rule:{kind:'reflectTime',value:2030}}}} as unknown as RoutineData;
  expect(activeWeeklyRules(d,'2026-11-16').reflectTime).toBe(2040);
  expect(()=>saveWeeklyReview(emptyData(),MON,{kind:'reflectTime',value:2030},t(9,9))).toThrow();
 });
 test('broken saved reviews are ignored, never thrown',()=>{
  const d={...emptyData(),weeklyReviews:{[MON]:{doneAt:'x',rule:{kind:'stakeDays',value:99}},bad:null}} as unknown as RoutineData;
  expect(activeWeeklyRules(d,'2026-11-16')).toEqual({stakeDays:5,morningWords:10,reflectTime:2040});
 });
});

describe('tomorrow\'s promise',()=>{
 const promised=(d:RoutineData=wallet(0),startAt='09:00')=>setTomorrowPromise(d,MON,startAt,t(9,20,30));
 const startAt=(d:RoutineData,ms:number)=>({...d,bookTimer:{id:'run'+ms,subject:'수능',startedAt:new Date(ms).toISOString(),phase:'focus' as const,endsAt:ms+120000,remaining:120,running:true,rewardMode:'output' as const}});
 test('set tonight for tomorrow, and can be changed until tomorrow starts',()=>{
  const d=promised();
  expect(dayPromise(d,key(10))).toEqual({startAt:'09:00',status:'pending'});
  expect(dayPromise(setTomorrowPromise(d,MON,'10:30',t(9,23)),key(10)).startAt).toBe('10:30');
  expect(dayPromise(emptyData(),key(10))).toEqual({status:'none'});
 });
 test('only for the day after today',()=>{
  expect(()=>setTomorrowPromise(emptyData(),MON,'09:00',t(10,8))).toThrow();
 });
 test.each(['9:00','24:00','09:60','04:14','23:46',''])('%s is refused',v=>{
  expect(()=>promised(emptyData(),v)).toThrow();
 });
 test.each([[-15,'kept'],[15,'kept'],[0,'kept'],[-16,'missed'],[16,'missed']])('starting %i minutes from the time is %s',(offset,status)=>{
  const at=t(10,9)+(offset as number)*min;
  const d=reconcileCommitments(startAt(promised(),at),Math.max(at,t(10,9,15))+min);
  expect(dayPromise(d,key(10)).status).toBe(status);
 });
 test('kept: +10 minutes and 1,000원 that day, once',()=>{
  const d=reconcileCommitments(startAt(promised(),t(10,9,5)),t(10,9,6));
  expect(getDay(d,key(10)).bonus?.promise).toBe(10);
  expect(earned(getDay(d,key(10)))).toBe(10);
  expect(moneySummary(d).balance).toBe(1000);
  expect(reconcileCommitments(d,t(10,12))).toBe(d);
 });
 test('kept is seen from a resumed run and from a finished session too',()=>{
  const resumed={...startAt(promised(),t(10,7)),bookTimer:{...startAt(promised(),t(10,7)).bookTimer!,focusResumedAt:t(10,9,10)}};
  expect(dayPromise(reconcileCommitments(resumed,t(10,9,20)),key(10)).status).toBe('kept');
  expect(dayPromise(reconcileCommitments(studied(promised(),10),t(10,11)),key(10)).status).toBe('kept');
 });
 test('still waiting until the window has closed',()=>{
  const d=promised();
  expect(reconcileCommitments(d,t(10,9,15))).toBe(d);
  expect(dayPromise(d,key(10)).status).toBe('pending');
 });
 test('missed: −10 minutes and −1,000원 on the existing penalty path',()=>{
  const d=reconcileCommitments(promised(wallet(3000)),t(10,9,16));
  expect(dayPromise(d,key(10)).status).toBe('missed');
  expect(penaltyMinutesOnDay(d,key(10))).toBe(10);
  expect(moneySummary(d).balance).toBe(2000);
  expect(dailyTimeline(d,key(10),null,t(10,10)).totals).toMatchObject({penaltyMinutes:10,penaltyWon:1000});
  expect(reconcileCommitments(d,t(10,12))).toBe(d);
 });
 test('missed with an empty wallet goes no lower than the 6,000원 debt floor',()=>{
  let d=wallet(0);d={...d,money:{...d.money!,entries:[...d.money!.entries,{id:'o',kind:'expense',amount:-5500,at:new Date(t(9,9)).toISOString(),note:'x'}]}};
  expect(moneySummary(reconcileCommitments(promised(d),t(10,10))).balance).toBe(-6000);
 });
 test('without the money wallet only the minutes count',()=>{
  const d=reconcileCommitments(promised(emptyData()),t(10,10));
  expect(penaltyMinutesOnDay(d,key(10))).toBe(10);
  expect(d.money).toBeUndefined();
 });
 test('found late, the result lands on the day it was found so the phone hears it',()=>{
  const d=reconcileCommitments(promised(),t(11,8));
  expect(penaltyMinutesOnDay(d,key(10))).toBe(0);
  expect(penaltyMinutesOnDay(d,key(11))).toBe(10);
 });
 const native={supportsHandwritingRewards:true,supportsMinuteHandwriting:true,supportsSpeakingRewards:true,supportsPromiseRewards:true};
 test('the kept minutes reach the phone on their own promise key, apart from speaking',()=>{
  const d=reconcileCommitments(startAt(promised(),t(10,9)),t(10,9,1));
  expect(rewardSyncExtras(d,key(10),native)).toMatchObject({promise:10,speaking:0});
  const missed=reconcileCommitments(promised(),t(10,10));
  expect(rewardSyncExtras(missed,key(10),native)).toMatchObject({promise:0,penalty:10});
 });
 test('a build without the promise key is never sent it, which would fail the whole sync',()=>{
  const d=reconcileCommitments(startAt(promised(),t(10,9)),t(10,9,1));
  const sent=rewardSyncExtras(d,key(10),{...native,supportsPromiseRewards:false});
  expect(sent).not.toHaveProperty('promise');
  expect(sent).toMatchObject({speaking:0});
 });
 test('a broken saved value sends 0, never a value the phone refuses',()=>{
  const d=withDay(emptyData(),key(10),day=>({...day,bonus:{promise:7}}));
  expect(rewardSyncExtras(d,key(10),native)).toMatchObject({promise:0});
 });
 test('Swift accepts only 0 or 10, says it can, and both copies match; the provider re-sends on change',()=>{
  const fs=require('fs'),path=require('path'),read=(f:string)=>(fs.readFileSync(path.join(__dirname,'../..',f),'utf8') as string).replace(/\r/g,'');
  expect(read('modules/routine-screen-time/ios/RoutineScreenTimeModule.swift')).toContain('"promise": [0, 10]');
  expect(read('modules/routine-screen-time/ios/ScreenTimeState.swift')).toContain('"supportsPromiseRewards": true');
  expect(read('targets/screentime/ScreenTimeState.swift')).toBe(read('modules/routine-screen-time/ios/ScreenTimeState.swift'));
  const provider=read('src/features/routine/RoutineProvider.tsx');
  expect(provider).toContain('bonus?.promise,');
  expect(provider).toContain('native?.supportsPromiseRewards');
 });
});

describe('telling the user once the result is in',()=>{
 const promised=(d:RoutineData=wallet(0))=>setTomorrowPromise(d,MON,'09:00',t(9,20,30));
 test('a promise missed and found the next day reads as yesterday, on the day it was charged',()=>{
  const d=reconcileCommitments(promised(wallet(3000)),t(11,8));
  expect(promiseOutcomesOn(d,key(11))).toEqual([{promiseDay:key(10),startAt:'09:00',status:'missed',minutes:10,won:1000,label:'어제 약속(09:00)을 놓쳐서 −10분·1,000원'}]);
  expect(promiseOutcomesOn(d,key(10))).toEqual([]);
 });
 test('found the same day it reads as today; without the wallet only minutes',()=>{
  expect(promiseOutcomesOn(reconcileCommitments(promised(emptyData()),t(10,10)),key(10))[0].label).toBe('오늘 약속(09:00)을 놓쳐서 −10분');
 });
 test('a kept one says so too',()=>{
  const d=reconcileCommitments({...promised(),bookSessions:[{id:'s',subject:'수능',startedAt:new Date(t(10,9,5)).toISOString(),completedAt:new Date(t(10,10)).toISOString(),seconds:3300,note:'',next:''}]},t(10,10));
  expect(promiseOutcomesOn(d,key(10))[0].label).toBe('오늘 약속(09:00)을 지켜서 +10분·1,000원');
 });
 test('older than yesterday names the date',()=>{
  expect(promiseOutcomesOn(reconcileCommitments(promised(emptyData()),t(13,8)),key(13))[0].label).toBe('11월 10일 약속(09:00)을 놓쳐서 −10분');
 });
});
// 11/15 대표님: "쓴 시간(초과 사용)으로는 벌점이 생기지 않게 한다." At 0 the shield closes the apps, so use past the
// balance is a counting error. Only penalties, the earlier carry and in-app video move on.
describe('use never makes a carry (carry into NO_USE_DEBT_SINCE and later)',()=>{
 // Carries into 11/17 and 11/18: both on or after the rule change day.
 const SAT='2026-11-16',SUN='2026-11-17',MON='2026-11-18';
 const penalty=(d:RoutineData,day:string,minutes:number,id='p'+day+minutes)=>({...d,focusPenalties:[...(d.focusPenalties??[]),{id,timerId:id,at:day+'T12:00:00+09:00',day,minutes,won:0}]}) as RoutineData;
 const video=(d:RoutineData,v:Record<string,number>)=>({...d,playLog:{...d.playLog!,videoUse:v}}) as RoutineData;
 test('use past what was available carries nothing, and the breakdown says how much was left out',()=>{
  const d=consumed(earnOn(emptyData(),SUN,30),{[SUN]:90});
  expect(carriedDebt(d,MON)).toBe(0);
  expect(carryBreakdown(d,MON)).toMatchObject({used:30,usedRaw:90,usedOver:60,raw:0,carried:0});
 });
 test('use with nothing earned carries nothing',()=>{
  expect(carriedDebt(consumed(emptyData(),{[SUN]:95}),MON)).toBe(0);
 });
 test('a penalty at a 0 balance still carries',()=>{
  const d=penalty(consumed(emptyData(),{[SUN]:25}),SUN,10);
  expect(carriedDebt(d,MON)).toBe(10);
  expect(carryBreakdown(d,MON)).toMatchObject({penalty:10,used:0,usedRaw:25,usedOver:25,carried:10});
 });
 test('in-app video past the balance carries, use after it does not',()=>{
  const d=video(consumed(earnOn(emptyData(),SUN,10),{[SUN]:40}),{[SUN]:15});
  expect(carriedDebt(d,MON)).toBe(5);
  expect(carryBreakdown(d,MON)).toMatchObject({video:15,used:0,usedRaw:40,carried:5});
 });
 test('use inside the balance just brings it down, never below 0',()=>{
  const d=penalty(consumed(earnOn(emptyData(),SUN,60),{[SUN]:30}),SUN,10);
  expect(carryBreakdown(d,MON)).toMatchObject({used:30,usedRaw:30,usedOver:0,raw:-20,carried:0});
 });
 test('the earlier carry moves on and use the next day cannot add to it',()=>{
  const d=penalty(consumed(emptyData(),{[SAT]:0,[SUN]:50}),SAT,10);
  expect(carriedDebt(d,SUN)).toBe(10);
  expect(carriedDebt(d,MON)).toBe(10);
  expect(carryBreakdown(d,MON)).toMatchObject({before:10,used:0,usedRaw:50,carried:10});
 });
 test('penalties still stop at 60',()=>{
  let d=consumed(emptyData(),{[SUN]:200});
  for(let i=0;i<7;i++)d=penalty(d,SUN,10,'q'+i);
  expect(carriedDebt(d,MON)).toBe(60);
  expect(carryBreakdown(d,MON)).toMatchObject({penalty:70,used:0,raw:70,carried:60,capped:true});
 });
 test('interest: unchanged with no overuse, 0 with overuse, and overuse leaves no carry for the next day',()=>{
  const ok=reconcileCommitments(consumed(earnOn(wallet(0),MON,45),{[MON]:10}),t(19,5));
  expect(weeklyInterest(ok,'2026-11-16').days[0]).toMatchObject({dayKey:MON,unusedMinutes:35,won:900});
  const over=reconcileCommitments(consumed(earnOn(wallet(0),MON,45),{[MON]:80}),t(19,5));
  expect(weeklyInterest(over,'2026-11-16').days[0]).toMatchObject({unusedMinutes:0,won:0});
  expect(carriedDebt(over,key(19))).toBe(0);
 });
});
describe('history keeps what was charged before the phone switched rules',()=>{
 const fine=(day:string,id:string)=>({id,timerId:id,at:day+'T12:00:00+09:00',day,minutes:10,won:0});
 const withLog=(d:RoutineData,extra:object)=>({...d,playLog:{...d.playLog!,...extra}}) as RoutineData;
 test('without a phone report the constant 11/16 is the switch day',()=>{
  expect(NO_USE_DEBT_SINCE).toBe('2026-11-16');
  expect(noUseDebtSince(emptyData())).toBe('2026-11-16');
  const d=consumed(emptyData(),{'2026-11-14':50,'2026-11-15':5,'2026-11-16':30});
  expect(carryBreakdown(d,'2026-11-15')).toMatchObject({rule:'old',used:50,carried:50});
  // Switch day, old sum under 60: the phone's repair brings it to the new rule (only the 50 carried in moves on).
  expect(carryBreakdown(d,'2026-11-16')).toMatchObject({rule:'new',before:50,used:0,usedRaw:5,carried:50});
  expect(carryBreakdown(d,'2026-11-17')).toMatchObject({rule:'new',before:50,used:0,usedRaw:30,carried:50});
 });
 test('installed on a later day: old rule up to the reported switch day, repaired carry into it, new rule after',()=>{
  const base=consumed(emptyData(),{'2026-11-18':40,'2026-11-19':30,'2026-11-20':25});
  const d=withLog({...base,focusPenalties:[fine('2026-11-19','a')]},{noUseDebtSince:'2026-11-20'});
  expect(noUseDebtSince(d)).toBe('2026-11-20');
  expect(carryBreakdown(d,'2026-11-19')).toMatchObject({rule:'old',used:40,carried:40});
  // 11/19: 10 penalty + 40 carried + 30 use = 80 by the old sum → kept at 60 by the phone (its repair leaves a 60).
  expect(carryBreakdown(d,'2026-11-20')).toMatchObject({rule:'old',carried:60,capped:true});
  // 11/21 starts from that 60: the 25 used on 11/20 adds nothing.
  expect(carryBreakdown(d,'2026-11-21')).toMatchObject({rule:'new',before:60,used:0,usedRaw:25,carried:60});
  const small=withLog(consumed(emptyData(),{'2026-11-19':30,'2026-11-20':25}),{noUseDebtSince:'2026-11-20'});
  const smallFined={...small,focusPenalties:[fine('2026-11-19','b')]} as RoutineData;
  // 10 penalty + 30 use = 40 by the old sum, under 60: the repair takes the use off, so 10 moves on.
  expect(carryBreakdown(smallFined,'2026-11-20')).toMatchObject({rule:'new',penalty:10,used:0,usedRaw:30,carried:10});
  expect(carriedDebt(smallFined,'2026-11-21')).toBe(10);
 });
 test('the phone\'s own carry is used as the day before when the app saw it',()=>{
  const d=withLog(consumed(emptyData(),{'2026-11-20':25}),{noUseDebtSince:'2026-11-18',debtIn:{'2026-11-20':45}});
  expect(carryBreakdown(d,'2026-11-21')).toMatchObject({before:45,used:0,carried:45});
 });
 test('the old rule asked for runs all the way down',()=>{
  const d=consumed(emptyData(),{'2026-11-16':20,'2026-11-17':10});
  expect(carryBreakdown(d,'2026-11-18')).toMatchObject({rule:'new',before:0,carried:0});
  expect(carryBreakdown(d,'2026-11-18','old')).toMatchObject({rule:'old',before:20,used:10,carried:30});
 });
});

describe('interest on unused time',()=>{
 const base=()=>wallet(0);
 test('each full 10 minutes left at 04:00 pays 300원; money only',()=>{
  let d=consumed(earnOn(base(),MON,45),{[MON]:10});
  d=reconcileCommitments(d,t(10,4));
  expect(weeklyInterest(d,MON)).toEqual({won:900,capWon:5000,days:[{dayKey:MON,unusedMinutes:35,won:900,emergency:false}]});
  expect(moneySummary(d).balance).toBe(900);
  expect(earned(getDay(d,MON))).toBe(45);
  expect(reconcileCommitments(d,t(10,5))).toBe(d);
 });
 test('not before the day has closed',()=>{
  const d=consumed(earnOn(base(),MON,45),{[MON]:10});
  expect(reconcileCommitments(d,t(10,3,59))).toBe(d);
 });
 test('no interest on a day the phone did not report use for',()=>{
  const d=earnOn(base(),MON,45);
  expect(weeklyInterest(reconcileCommitments(d,t(10,5)),MON).days).toEqual([]);
 });
 test('a day with an emergency unlock pays 0',()=>{
  let d=consumed(earnOn(base(),MON,60),{[MON]:0});
  d={...d,emergencyUnlocks:[{id:'e',at:new Date(t(9,22)).toISOString(),day:MON,until:t(9,22,15),reason:'x',minutes:30,won:0,order:1}]};
  expect(weeklyInterest(reconcileCommitments(d,t(10,5)),MON).days).toEqual([{dayKey:MON,unusedMinutes:30,won:0,emergency:true}]);
 });
 test('penalties and carried debt are not unused time',()=>{
  let d=consumed(earnOn(earnOn(base(),'2026-11-08',0),MON,50),{'2026-11-08':20,[MON]:0});
  d={...d,focusPenalties:[{id:'p',timerId:'x',at:new Date(t(9,12)).toISOString(),day:MON,minutes:10,won:0}]};
  // Sunday used 20 with nothing earned, so 20 carried in (before NO_USE_DEBT_SINCE); 50 − 10 − 20 = 20 left.
  expect(weeklyInterest(reconcileCommitments(d,t(10,5)),MON).days[0]).toMatchObject({unusedMinutes:20,won:600});
 });
 test('a week stops at 5,000원 and the next week starts again at Monday 04:00',()=>{
  let d:RoutineData={...base(),interestSince:'2026-11-01'};const c:Record<string,number>={};
  for(const day of [9,10,11,12,13,14,15,16]){d=earnOn(d,key(day),100);c[key(day)]=0}
  d=reconcileCommitments(consumed(d,c),t(17,5));
  expect(weeklyInterest(d,MON)).toMatchObject({won:5000});
  expect(weeklyInterest(d,MON).days.map(x=>x.won)).toEqual([3000,2000,0,0,0,0,0]);
  expect(weeklyInterest(d,'2026-11-16').won).toBe(3000);
  expect(moneySummary(d).balance).toBe(8000);
 });
 test('the first run pays back at most the day before, not weeks of old days',()=>{
  let d=base();const c:Record<string,number>={};
  for(const day of [9,10,11,12]){d=earnOn(d,key(day),30);c[key(day)]=0}
  d=reconcileCommitments(consumed(d,c),t(13,5));
  expect(d.interestSince).toBe(key(12));
  expect(weeklyInterest(d,MON).days.map(x=>x.dayKey)).toEqual([key(12)]);
 });
 test('without the money wallet the days are kept with 0원',()=>{
  const d=reconcileCommitments(consumed(earnOn(emptyData(),MON,45),{[MON]:0}),t(10,5));
  expect(weeklyInterest(d,MON)).toMatchObject({won:0,days:[{unusedMinutes:45,won:0}]});
 });
});

describe('saved values',()=>{
 test('broken commitment fields never throw and count as nothing',()=>{
  const d={...emptyData(),weeklyStakes:{[MON]:{amount:'x'}},dayPromises:{[key(10)]:7,x:null},interestDays:{[MON]:{won:-5}}} as unknown as RoutineData;
  expect(weeklyStake(d,MON,t(9,8)).stake).toBeUndefined();
  expect(dayPromise(d,key(10))).toEqual({status:'none'});
  expect(weeklyInterest(d,MON)).toEqual({won:0,capWon:5000,days:[]});
  expect(()=>reconcileCommitments(d,t(20,5))).not.toThrow();
  expect(penaltyMinutesOnDay(d,key(10))).toBe(0);
 });
 test('policy numbers live in one place',()=>{
  expect(COMMITMENT_POLICY).toMatchObject({stake:{amounts:[5000,10000,20000],bonusRate:0.1},promise:{windowMinutes:15,minutes:10,won:1000},interest:{perMinutes:10,won:300,weeklyCapWon:5000}});
 });
});

describe('a one-line note for the week',()=>{
 test('saved trimmed, with the time it was written',()=>{
  const d=saveWeeklyNote(emptyData(),MON,'  집중이 잘 된 주  ',t(9,9));
  expect(weeklyNote(d,MON)).toEqual({text:'집중이 잘 된 주',at:new Date(t(9,9)).toISOString()});
 });
 test('40 characters at most',()=>{
  expect(weeklyNote(saveWeeklyNote(emptyData(),MON,'가'.repeat(40),t(9,9)),MON)?.text).toHaveLength(40);
  expect(()=>saveWeeklyNote(emptyData(),MON,'가'.repeat(41),t(9,9))).toThrow(/40자/);
 });
 test('an empty note removes it',()=>{
  const d=saveWeeklyNote(saveWeeklyNote(emptyData(),MON,'메모',t(9,9)),MON,'   ',t(9,10));
  expect(weeklyNote(d,MON)).toBeUndefined();
  expect(d.weeklyNotes?.[MON]).toBeUndefined();
  expect(saveWeeklyNote(emptyData(),MON,'',t(9,9)).weeklyNotes).toBeUndefined();
 });
 test('can be rewritten, and only under a Monday key',()=>{
  const d=saveWeeklyNote(saveWeeklyNote(emptyData(),MON,'처음',t(9,9)),MON,'다시',t(10,9));
  expect(weeklyNote(d,MON)?.text).toBe('다시');
  expect(()=>saveWeeklyNote(emptyData(),key(10),'메모',t(10,9))).toThrow();
 });
 test('broken saved notes are dropped, never thrown, and the review stays',()=>{
  const d={...saveWeeklyReview(emptyData(),MON,undefined,t(9,9)),weeklyNotes:{[MON]:{text:'가'.repeat(41),at:'x'},'2026-11-16':{text:7},bad:null}} as unknown as RoutineData;
  expect(weeklyNote(d,MON)).toBeUndefined();
  expect(weeklyNote(d,'2026-11-16')).toBeUndefined();
  expect(d.weeklyReviews?.[MON]).toBeDefined();
  expect(weeklyNote(saveWeeklyNote(d,'2026-11-16','새로',t(16,9)),'2026-11-16')?.text).toBe('새로');
 });
});

describe('a studied day by focus minutes (team lead: 25, 2026-11-06)',()=>{
 const session=(id:string,end:number,seconds:number,mode:'output'|'standard'='output')=>({id,subject:'수능',startedAt:new Date(end-seconds*1000).toISOString(),completedAt:new Date(end).toISOString(),seconds,note:'',next:'',rewardMode:mode});
 const withSessions=(...rows:ReturnType<typeof session>[]):RoutineData=>({...emptyData(),bookSessions:rows});
 test('the value is 25, and it is what studyDayKeys uses by default',()=>{
  expect(STUDY_DAY_FOCUS_MINUTES).toBe(25);
  expect(studyDayKeys(withSessions(session('a',t(9,12),24*60+59)),MON)).toEqual([]);
  expect(studyDayKeys(withSessions(session('a',t(9,12),25*60)),MON)).toEqual([MON]);
 });
 test.each([25,30])('N=%i: N−1 minutes is not a studied day, N minutes is',n=>{
  expect(studyDayKeys(withSessions(session('a',t(9,12),(n-1)*60+59)),MON,n)).toEqual([]);
  expect(studyDayKeys(withSessions(session('a',t(9,12),n*60)),MON,n)).toEqual([MON]);
 });
 test('several sessions on a day add up, in any study mode',()=>{
  expect(studyDayKeys(withSessions(session('a',t(9,10),15*60),session('b',t(9,15),10*60,'standard')),MON,25)).toEqual([MON]);
 });
 test('the day is where the session ended, by the 04:00 rule',()=>{
  const d=withSessions(session('a',t(10,3,59),25*60),session('b',t(10,4,1),25*60));
  expect(studyDayKeys(d,MON,25)).toEqual([MON,key(10)]);
  // A session ending at 03:59 Monday belongs to the Sunday before, outside this week.
  expect(studyDayKeys(withSessions(session('c',t(9,3,59),25*60)),MON,25)).toEqual([]);
 });
 test('paused time is not study time',()=>{
  let d=startBookTimer(emptyData(),'run','수능',t(9,9),1500,'standard');
  d=pauseBookTimer(d,t(9,9,20));
  d=resumeBookTimer(d,t(9,10,20));
  d=stopBookTimer(d,t(9,10,24));
  expect(d.bookSessions![0].seconds).toBe(24*60);
  expect(studyDayKeys(d,MON,25)).toEqual([]);
  expect(studyDayKeys(d,MON,24)).toEqual([MON]);
 });
 test('the old rule still counts on its own (OR)',()=>{
  expect(studyDayKeys(studied(emptyData(),9),MON,30)).toEqual([MON]);
 });
 test('the stake and its settlement use the same rule',()=>{
  let d=placeWeeklyStake(wallet(20000),MON,5000,t(9,8));
  d={...d,bookSessions:[9,10,11,12,13].map(day=>session('s'+day,t(day,12),30*60))};
  expect(weeklyStake(d,MON).stake?.studyDays).toBe(5);
  expect(weeklyStake(reconcileCommitments(d,t(16,4)),MON).stake).toMatchObject({status:'won',studyDays:5});
 });
});

describe('money entries pass the load check (build 50 hotfix)',()=>{
 const loads=(d:RoutineData)=>{validateMoneyState(d);validateStudyState(d);};
 test('a kept promise, interest and a won stake are saved as rewards, which the load check accepts',()=>{
  let d=setTomorrowPromise(wallet(20000),MON,'09:00',t(9,20,30));
  d=placeWeeklyStake({...d},MON,5000,t(9,8));
  d={...d,bookSessions:[9,10,11,12,13].map(day=>({id:'s'+day,subject:'수능',startedAt:new Date(t(day,9)).toISOString(),completedAt:new Date(t(day,10)).toISOString(),seconds:3600,note:'',next:'',rewardMode:'standard' as const}))};
  d={...consumed(earnOn(d,MON,45),{[MON]:0}),interestSince:'2026-11-01'};
  d=reconcileCommitments(d,t(16,5));
  const kinds=Object.fromEntries(d.money!.entries.filter(e=>/^(promise|interest|stake)/.test(e.id)).map(e=>[e.id.split(':')[0],e.kind+(e.amount>0?'+':'-')]));
  expect(kinds).toMatchObject({promise:'reward+',interest:'reward+','stake-payout':'reward+',stake:'adjustment-'});
  expect(()=>loads(d)).not.toThrow();
 });
 test('data saved by build 50 with those as positive adjustments is repaired, not rejected',()=>{
  const w=wallet(0),at=new Date(t(10,5)).toISOString();
  const broken:RoutineData={...w,money:{...w.money!,entries:[...w.money!.entries,{id:'interest:'+MON,kind:'adjustment',amount:900,at,day:key(10),note:'안 쓴 시간 이자'},{id:'promise:'+key(10),kind:'adjustment',amount:1000,at,day:key(10),note:'내일 약속 지킴'},{id:'stake-payout:'+MON,kind:'adjustment',amount:5500,at,day:key(16),note:'주간 예치금 돌려받기'}]}};
  expect(()=>loads(broken)).toThrow();
  const fixed=repairSavedData(broken);
  expect(()=>loads(fixed)).not.toThrow();
  expect(fixed.money!.entries.map(e=>e.kind)).toEqual(['reward','reward','reward']);
  expect(moneySummary(fixed).balance).toBe(moneySummary(broken).balance);
  expect(repairSavedData(fixed)).toBe(fixed);
 });
 test('nothing to repair returns the same object, and other bad entries are left to the check',()=>{
  const w=wallet(500);
  expect(repairSavedData(w)).toBe(w);
  const other={...w,money:{...w.money!,entries:[...w.money!.entries,{id:'x',kind:'adjustment' as const,amount:5,at:new Date(t(9,9)).toISOString(),note:'?'}]}};
  expect(repairSavedData(other)).toBe(other);
 });
});
