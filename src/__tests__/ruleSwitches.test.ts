// BL-25 ③ (결정 #27·#32): 규칙을 끄면 그때부터 새 보상·벌점만 멈춘다. 이미 받은 것은 그대로, 다시 켜도 몰아서 계산하지 않는다.
import {emptyData,earned,getDay,routineDay,withDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {moneySummary,PROPOSED_MONEY_RATES,startMoneyRewards} from '../lib/moneyRewards';
import {dayPromise,placeWeeklyStake,reconcileCommitments,setTomorrowPromise,weeklyInterest,weeklyStake} from '../lib/commitments';
import {settlementNews} from '../lib/settlementNews';
import {focusQuitPenalty,recordQuitPenalty} from '../lib/focusPenalty';
import {startBookTimer,finishFocusRun} from '../lib/bookStudy';
import {claimFocusPlan} from '../lib/focusRamp';
import {startOutputStudy} from '../lib/handwriting';
import {answerNextStudy,askNextStudy,settleReservationReward} from '../lib/studyReservation';
import {beginEmergencyUnlock,emergencyPrice,finishEmergencyUnlock,reconcileEmergency} from '../lib/emergencyUnlock';
import {readRuleOff,ruleOffAt,syncRuleOff,type RuleKey} from '../lib/ruleSwitches';
import {setSwitchesForTest,offRules,SWITCHES} from '../lib/featureSwitches';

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
const studied=(d:RoutineData,day:number)=>({...d,bookSessions:[...(d.bookSessions??[]),{id:'s'+day,subject:'수능',startedAt:new Date(t(day,9)).toISOString(),completedAt:new Date(t(day,10)).toISOString(),seconds:3600,note:'기출',next:'',rewardMode:'standard' as const}]});
const consumed=(d:RoutineData,c:Record<string,number>):RoutineData=>({...d,playLog:{rows:[],coverage:[],consumed:{...(d.playLog?.consumed??{}),...c}}});
const earnOn=(d:RoutineData,k:string,minutes:number)=>withDay(d,k,day=>({...day,bonus:{...day.bonus,book:minutes}}));
/** 스위치를 끈다/켠다 + 앱이 하듯 기록을 맞춘다. */
const turn=(d:RoutineData,rule:RuleKey,on:boolean,at:number)=>{setSwitchesForTest({device:{[rule]:on}});return syncRuleOff(d,at);};
afterEach(()=>setSwitchesForTest(null));

describe('the switch list and the off record',()=>{
 test('six rules, each with words; the lock rule says the block stays and how to lift it',()=>{
  const rules=Object.entries(SWITCHES).filter(([,s])=>s.kind==='rule').map(([k])=>k);
  expect(rules).toEqual(['quitPenalty','lockPenalty','promise','stake','interest','reservation','smallGoal']);
  expect(SWITCHES.lockPenalty.description).toContain('설정 > 제한 앱과 권한 > 중단');
 });
 test('all on and no record: nothing is added, the same object comes back',()=>{
  const d=wallet(1000);
  expect(syncRuleOff(d,t(9,9))).toBe(d);expect(offRules()).toEqual([]);
 });
 test('off opens a period, on closes it, and periods are kept for later settling',()=>{
  let d=turn(wallet(),'promise',false,t(9,9));
  expect(readRuleOff(d)).toEqual([{rule:'promise',from:t(9,9)}]);
  expect(offRules()).toEqual(['promise']);
  expect(syncRuleOff(d,t(9,10))).toBe(d);
  d=turn(d,'promise',true,t(10,9));
  expect(readRuleOff(d)).toEqual([{rule:'promise',from:t(9,9),to:t(10,9)}]);
  expect(ruleOffAt(d,'promise',t(9,12))).toBe(true);expect(ruleOffAt(d,'promise',t(10,10))).toBe(false);
 });
 test('broken saved periods read as nothing, never block, and are dropped on the next sync',()=>{
  const d={...wallet(),ruleOff:['x',{rule:'nope',from:1},{rule:'promise',from:-1},{rule:'promise',from:5,to:2},{rule:'promise',from:5,to:9}]} as unknown as RoutineData;
  expect(readRuleOff(d)).toEqual([{rule:'promise',from:5,to:9}]);
  expect((syncRuleOff(d,t(9,9)) as {ruleOff?:unknown}).ruleOff).toEqual([{rule:'promise',from:5,to:9}]);
  expect(readRuleOff({...wallet(),ruleOff:'x'} as unknown as RoutineData)).toEqual([]);
 });
 test('at most 100 periods, oldest closed ones go first',()=>{
  const many=Array.from({length:120},(_,i)=>({rule:'interest' as const,from:i*10,to:i*10+5}));
  const d=turn({...wallet(),ruleOff:many},'promise',false,t(9,9));
  const list=readRuleOff(d);
  expect(list).toHaveLength(100);expect(list[0].from).toBe(210);expect(list[99]).toEqual({rule:'promise',from:t(9,9)});
 });
});

describe('quit penalty',()=>{
 const studying=(now:number)=>startBookTimer(startOutputStudy(claimFocusPlan(wallet(5000),'plan','수능','기출',now),'draft','수능',new Date(now)),'run','수능',now,120,'output');
 test('off: no penalty shown or recorded; on again: penalties come back for new runs only',()=>{
  const at=t(9,14),d=studying(at),before=focusQuitPenalty(d,at+90e3);
  expect(before).toMatchObject({minutes:10});
  const off=turn(d,'quitPenalty',false,at+30e3);
  expect(focusQuitPenalty(off,at+90e3)).toBeNull();
  const quit=recordQuitPenalty(off,at+90e3);
  expect(quit.focusPenalties??[]).toEqual([]);expect(moneySummary(quit).balance).toBe(moneySummary(d).balance);
  const on=turn(off,'quitPenalty',true,at+100e3);
  expect(focusQuitPenalty(on,at+110e3)).toEqual(before);
 });
 test('a penalty already paid stays when the rule is turned off',()=>{
  const at=t(9,14),paid=recordQuitPenalty(studying(at),at+90e3);
  const off=turn(paid,'quitPenalty',false,at+100e3);
  expect(off.focusPenalties).toEqual(paid.focusPenalties);expect(moneySummary(off)).toEqual(moneySummary(paid));
 });
});

describe('tomorrow promise',()=>{
 const promised=(d:RoutineData=wallet(3000))=>setTomorrowPromise(d,MON,'09:00',t(9,20,30));
 test('due while off: never settled, even after turning it back on days later',()=>{
  let d=turn(promised(),'promise',false,t(10,7));
  d=reconcileCommitments(d,t(10,10));
  expect(dayPromise(d,key(10)).status).toBe('pending');
  d=turn(d,'promise',true,t(12,8));
  const later=reconcileCommitments(d,t(12,9));
  expect(later).toBe(d);expect(moneySummary(later).balance).toBe(3000);
 });
 test('due before it was turned off: settles as before',()=>{
  const d=reconcileCommitments(turn(promised(),'promise',false,t(10,11)),t(10,12));
  expect(dayPromise(d,key(10)).status).toBe('pending');
  const on=reconcileCommitments(turn(d,'promise',true,t(10,13)),t(10,14));
  expect(dayPromise(on,key(10)).status).toBe('missed');
 });
});

describe('interest',()=>{
 test('a day touched by the off period earns nothing, after turning back on too; other days pay as before',()=>{
  let d=consumed(earnOn(earnOn(wallet(),MON,45),key(10),45),{[MON]:10,[key(10)]:10});
  d=reconcileCommitments(d,t(10,4));
  expect(weeklyInterest(d,MON).days.map(x=>x.dayKey)).toEqual([MON]);
  d=turn(d,'interest',false,t(10,12));
  d=reconcileCommitments(d,t(11,5));
  d=turn(d,'interest',true,t(11,6));
  d=reconcileCommitments(d,t(11,7));
  expect(reconcileCommitments(d,t(12,5))).toBe(d);
  expect(weeklyInterest(d,MON).days.map(x=>x.dayKey)).toEqual([MON]);
  expect(moneySummary(d).balance).toBe(900);
 });
});

describe('weekly stake',()=>{
 const week=(days:number[])=>{let d=placeWeeklyStake(wallet(20000),MON,10000,t(9,8));for(const day of days)d=studied(d,day);return d};
 test('off now: waits; a week with an off period pays back the stake only, no bonus, no win news',()=>{
  let d=turn(week([9,10,11,12,13]),'stake',false,t(12,9));
  expect(reconcileCommitments(d,t(16,5))).toBe(d);
  d=turn(d,'stake',true,t(17,9));
  const done=reconcileCommitments(d,t(17,10));
  expect(weeklyStake(done,MON).stake).toMatchObject({status:'won',payoutWon:10000,refunded:true});
  expect(moneySummary(done).balance).toBe(20000);
  expect(settlementNews(done,'2026-11-17',[]).some(i=>i.kind==='stakeWon')).toBe(false);
 });
 test('a lost week with an off period is paid back too, never charged',()=>{
  const d=turn(turn(week([9]),'stake',false,t(10,9)),'stake',true,t(10,10));
  const done=reconcileCommitments(d,t(16,5));
  expect(weeklyStake(done,MON).stake).toMatchObject({status:'won',payoutWon:10000,refunded:true});
  expect(moneySummary(done).balance).toBe(20000);
 });
 test('off periods in another week change nothing',()=>{
  const d=turn(turn(week([9,10,11,12,13]),'stake',false,t(2,9)),'stake',true,t(3,9));
  expect(weeklyStake(reconcileCommitments(d,t(16,4)),MON).stake).toMatchObject({status:'won',payoutWon:11000});
 });
});

describe('reservation +5',()=>{
 const at=new Date(2026,10,8,14,0).getTime(),day=routineDay(new Date(at));
 const finished=(now:number)=>finishFocusRun(startBookTimer(emptyData(),'run-'+now,'전기기사',now-10*min,1500,'standard'),now);
 const reserve=(d:RoutineData)=>answerNextStudy(askNextStudy(d,'r1',at),'r1','10m',at);
 test('started while off: no 5 minutes, also not after turning back on',()=>{
  let d=turn(reserve(finished(at)),'reservation',false,at+min);
  d=startBookTimer(d,'run2','전기기사',at+10*min,120,'output');
  expect(settleReservationReward(d,at+11*min)).toBe(d);
  d=turn(d,'reservation',true,at+12*min);
  expect(settleReservationReward(d,at+13*min)).toBe(d);
  expect(earned(getDay(d,day))).toBe(earned(getDay(reserve(finished(at)),day)));
 });
});

describe('emergency unlock fine (lock rule, decision #32 A)',()=>{
 const at=new Date(2026,10,5,22).getTime();
 const w=()=>startMoneyRewards(emptyData(),routineDay(new Date(at)),'w',PROPOSED_MONEY_RATES,new Date(at));
 test('off: money 0, minutes the same (the phone takes them), and the unlock still works',()=>{
  const on=emergencyPrice(w(),at),d=turn(w(),'lockPenalty',false,at-min);
  expect(emergencyPrice(d,at)).toEqual({...on,won:0});
  const opened=finishEmergencyUnlock(beginEmergencyUnlock(d,'a','가족 연락',at),'a',at+15*60000,at);
  expect(opened.emergencyUnlocks).toHaveLength(1);expect(moneySummary(opened).balance).toBe(moneySummary(d).balance);
 });
 test('one the phone logged while off is not charged money after turning back on',()=>{
  const d=turn(turn(w(),'lockPenalty',false,at-min),'lockPenalty',true,at+60*min);
  const after=reconcileEmergency(d,[{id:'n',at,until:at+15*60000,minutes:15,penalty:15}],at+61*min);
  expect(after.emergencyUnlocks?.[0]).toMatchObject({minutes:15,won:0});
  expect(moneySummary(after).balance).toBe(moneySummary(d).balance);
 });
});
