import {earned,emptyData,getDay,routineDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {finishFocusRun,startBookTimer} from '../lib/bookStudy';
import {answerNextStudy,askNextStudy,RESERVATION_POLICY,settleReservationReward,studyReservations} from '../lib/studyReservation';
import {rewardSyncExtras} from '../lib/focusPenalty';
import {openSavedData} from '../lib/safeLoad';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/**
 * S1-10, lead's decision #4 B (11/8): starting focus from 10 minutes before to 30 minutes after the reserved time earns
 * +5 minutes. PM safeguards: once a day, one reservation pays once (kept on its row), a replaced or lapsed one pays nothing.
 */
const min=60000,at=new Date(2026,10,8,14,0).getTime(),key=routineDay(new Date(at));
function finished(now:number):RoutineData{return finishFocusRun(startBookTimer(emptyData(),'run-'+now,'전기기사',now-10*min,1500,'standard'),now);}
/** Finishes a study at `now`, reserves "10분 뒤" (so the reserved time is now+10 min). */
const reserve=(d:RoutineData,id:string,now:number)=>answerNextStudy(askNextStudy(d,id,now),id,'10m',now);
const start=(d:RoutineData,id:string,now:number)=>startBookTimer(d,id,'전기기사',now,120,'output');
const minutes=(d:RoutineData)=>earned(getDay(d,key));

test('the policy is 5 minutes, 10 minutes before to 30 minutes after',()=>{
 expect(RESERVATION_POLICY.reward).toEqual({minutes:5,beforeMs:10*min,afterMs:30*min});
});

describe('inside the window',()=>{
 test.each([['5 minutes early',5],['on time',10],['30 minutes late',40]])('starting %s pays 5 minutes once and marks the reservation',(_,after)=>{
  const d=reserve(finished(at),'r1',at),started=start(d,'run2',at+after*min);
  const paid=settleReservationReward(started,at+after*min+1000);
  expect(minutes(paid)-minutes(started)).toBe(5);
  expect(studyReservations(paid).find(r=>r.id==='r1')!.rewardedAt).toBe(at+after*min);
  expect(settleReservationReward(paid,at+after*min+60000)).toBe(paid);
 });
});

describe('outside the window or not a live reservation',()=>{
 // "30분 뒤": the reserved time is at+30.
 test.each([['11 minutes early',19],['31 minutes late',61]])('starting %s pays nothing',(_,after)=>{
  const started=start(answerNextStudy(askNextStudy(finished(at),'r1',at),'r1','30m',at),'run2',at+after*min);
  expect(settleReservationReward(started,at+after*min+1000)).toBe(started);
 });
 test('starting too early uses the reservation up: a later start inside the window pays nothing',()=>{
  // "30분 뒤": the reserved time is at+30; a start at at+5 is 25 minutes early.
  let d=answerNextStudy(askNextStudy(finished(at),'r1',at),'r1','30m',at);
  d=finishFocusRun(start(d,'early',at+5*min),at+7*min);
  const started=start(d,'run3',at+30*min);
  expect(minutes(settleReservationReward(started,at+31*min))).toBe(minutes(started));
 });
 test('nothing is paid before the start has happened',()=>{
  const d=reserve(finished(at),'r1',at);
  expect(settleReservationReward(d,at+10*min)).toBe(d);
 });
});

describe('at most once',()=>{
 test('a second kept reservation the same day pays nothing more; the total stays +5',()=>{
  let d=reserve(finished(at),'r1',at);
  d=settleReservationReward(start(d,'run2',at+10*min),at+10*min);
  const once=minutes(d);
  d=reserve(finishFocusRun(d,at+20*min),'r2',at+20*min);
  d=settleReservationReward(start(d,'run3',at+30*min),at+30*min);
  expect(minutes(d)).toBe(once);
  expect(studyReservations(d).find(r=>r.id==='r2')!.rewardedAt).toBeUndefined();
 });
 test('opening the app again does not pay twice',()=>{
  const paid=settleReservationReward(start(reserve(finished(at),'r1',at),'run2',at+10*min),at+10*min);
  const reopened:RoutineData=JSON.parse(JSON.stringify(paid));
  expect(settleReservationReward(reopened,at+60*min)).toBe(reopened);
  expect(minutes(reopened)).toBe(minutes(paid));
 });
 test('a saved bonus other than 5 counts as nothing',()=>{
  const d=finished(at);d.days[key]={...getDay(d,key),bonus:{reservation:50}};
  expect(earned(getDay(d,key))).toBe(earned(getDay(finished(at),key)));
 });
});

test('the phone hears the 5 minutes with the other minute rewards, so no new key is needed',()=>{
 const before=start(reserve(finished(at),'r1',at),'run2',at+10*min),paid=settleReservationReward(before,at+10*min);
 const native={supportsHandwritingRewards:true,supportsMinuteHandwriting:true};
 expect(rewardSyncExtras(paid,key,native).handwriting!-rewardSyncExtras(before,key,native).handwriting!).toBe(5);
});

test('a record with a paid reservation opens unchanged and backs up',()=>{
 const paid:RoutineData=JSON.parse(JSON.stringify(settleReservationReward(start(reserve(finished(at),'r1',at),'run2',at+10*min),at+10*min)));
 expect(openSavedData(paid)).toBe(paid);
});
