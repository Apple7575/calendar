import {addSmallGoal,completeSmallGoal,defaultDue,deleteSmallGoal,dueAtFrom,editSmallGoal,goalDueLine,hasSoonSmallGoal,wrapsAsKorean,readSmallGoals,settleSmallGoals,SMALL_GOAL_POLICY as P,smallGoalNews,smallGoalPenaltyMinutes,smallGoalViews,waiversLeft} from '../lib/smallGoals';
import {emptyData,earned,getDay,RoutineData} from '../lib/routineModel';
import {saveGoal,deleteGoal,readGoals} from '../lib/routineGoals';
import {penaltyMinutesOnDay,rewardSyncExtras} from '../lib/focusPenalty';
import {dailyTimeline} from '../lib/dailyTimeline';
import {openSavedData} from '../lib/safeLoad';
import {setSwitchesForTest} from '../lib/featureSwitches';
import {syncRuleOff} from '../lib/ruleSwitches';

/** 2026-11-09 is a Monday. */
const t=(d:number,h=12,m=0,s=0)=>new Date(2026,10,d,h,m,s).getTime();
const key=(d:number)=>`2026-11-${String(d).padStart(2,'0')}`;
const iso=(n:number)=>new Date(n).toISOString();

function base(){
 const d=saveGoal(emptyData(),{title:'일본어 책',why:'',dueDate:'',weeklyTargetDays:3},undefined,new Date(t(1)));
 return {d,goalId:readGoals(d).goals[0].id};
}
function withDue(...dues:number[]){
 const {d,goalId}=base();
 const data=dues.reduce((s,due,i)=>addSmallGoal(s,goalId,{title:`할 일 ${i+1}`,dueAt:iso(due)},t(2,12,0,i)),d);
 return {d:data,goalId,ids:readSmallGoals(data).map(r=>r.id)};
}
const native={supportsHandwritingRewards:true,supportsMinuteHandwriting:true};
const row=(d:RoutineData,id:string)=>readSmallGoals(d).find(r=>r.id===id)!;

afterEach(()=>setSwitchesForTest(null));

describe('the numbers live in one place',()=>{
 test('the trial values',()=>expect(P).toMatchObject({rewardMinutes:5,missMinutes:5,dailyMissCapMinutes:15,dailyRewardCapMinutes:30,waiversPerWeek:1,rewardMinAgeMinutes:30}));
});

describe('adding',()=>{
 test('needs a real, active big goal, a title and a deadline at least an hour away',()=>{
  const {d,goalId}=base(),now=t(2);
  expect(()=>addSmallGoal(d,'nope',{title:'a',dueAt:iso(now+3600000)},now)).toThrow();
  expect(()=>addSmallGoal(d,goalId,{title:'  ',dueAt:iso(now+3600000)},now)).toThrow();
  expect(()=>addSmallGoal(d,goalId,{title:'a',dueAt:'tomorrow'},now)).toThrow();
  expect(()=>addSmallGoal(d,goalId,{title:'a',dueAt:iso(now+59*60000)},now)).toThrow('마감은 1시간 뒤부터 정할 수 있어요.');
  expect(readSmallGoals(addSmallGoal(d,goalId,{title:' 5쪽 읽기 ',dueAt:iso(now+60*60000)},now))[0]).toMatchObject({goalId,title:'5쪽 읽기'});
 });
 test(`keeps at most ${P.perGoalLimit} for one big goal`,()=>{
  let {d,goalId}=base();
  for(let i=0;i<P.perGoalLimit;i++)d=addSmallGoal(d,goalId,{title:'x',dueAt:iso(t(20))},t(2,12,0,i));
  expect(()=>addSmallGoal(d,goalId,{title:'x',dueAt:iso(t(20))},t(2,13))).toThrow();
 });
 test('the shortest deadline still leaves 30 minutes to earn the reward',()=>expect(P.minLeadMinutes-P.rewardMinAgeMinutes).toBeGreaterThanOrEqual(30));
 test('the default deadline is still valid some minutes after the form opens',()=>{
  const {d,goalId}=base(),opened=t(2,12,0),{date,clock}=defaultDue(opened);
  expect(readSmallGoals(addSmallGoal(d,goalId,{title:'a',dueAt:dueAtFrom(date,clock)!},opened+5*60000))).toHaveLength(1);
 });
 test('two added in the same millisecond get different ids',()=>{
  let {d,goalId}=base();
  d=addSmallGoal(d,goalId,{title:'a',dueAt:iso(t(20))},t(2));d=addSmallGoal(d,goalId,{title:'b',dueAt:iso(t(20))},t(2));
  expect(new Set(readSmallGoals(d).map(r=>r.id)).size).toBe(2);
 });
 test('reads a date and a time as one local moment, and refuses anything else',()=>{
  expect(dueAtFrom('2026-11-13','18:05')).toBe(iso(t(13,18,5)));
  expect(dueAtFrom('2026-11-13','25:00')).toBeNull();
  expect(dueAtFrom('11/13','18:00')).toBeNull();
 });
});

describe('finishing',()=>{
 test('exactly at the deadline pays +5 into the day ledger, once',()=>{
  const {d,ids}=withDue(t(10,18));
  const done=completeSmallGoal(d,ids[0],t(10,18));
  expect(earned(getDay(done,key(10)))).toBe(5);
  expect(row(done,ids[0])).toMatchObject({rewardMinutes:5,rewardDay:key(10)});
  expect(completeSmallGoal(done,ids[0],t(10,18,1))).toBe(done);
 });
 test('one second late pays nothing and is a late finish',()=>{
  const {d,ids}=withDue(t(10,18));
  const done=completeSmallGoal(d,ids[0],t(10,18,0,1));
  expect(earned(getDay(done,key(10)))).toBe(0);
  expect(smallGoalViews(done,row(done,ids[0]).goalId,t(10,19))[0]).toMatchObject({status:'late',line:'늦게 완료 · 시간 보상은 없어요'});
 });
 test('pays on the 04:00 day it was finished',()=>{
  const {d,ids}=withDue(t(11,3));
  const done=completeSmallGoal(d,ids[0],t(11,2));
  expect(earned(getDay(done,key(10)))).toBe(5);
 });
 test('stops at the daily reward cap and leaves other rewards alone',()=>{
  const {d,ids}=withDue(...Array.from({length:7},()=>t(20)));
  let s:RoutineData={...d,days:{[key(10)]:{...getDay(d,key(10)),paid:{morning:10,words:0,gym:0}}}};
  for(const id of ids)s=completeSmallGoal(s,id,t(10));
  expect(getDay(s,key(10)).bonus?.smallGoal).toBe(30);
  expect(earned(getDay(s,key(10)))).toBe(40);
  expect(ids.map(id=>row(s,id).rewardMinutes)).toEqual([5,5,5,5,5,5,0]);
  expect(smallGoalViews(s,row(s,ids[6]).goalId,t(10)).filter(v=>v.row.id===ids[6])[0].line).toBe('기한 안에 완료 · 그날 보상 상한을 채웠어요');
 });
 describe('made less than 30 minutes ago',()=>{
  const fresh=()=>{const {d,goalId}=base(),s=addSmallGoal(d,goalId,{title:'5쪽 읽기',dueAt:iso(t(10,18))},t(10,12));return {s,goalId,id:readSmallGoals(s)[0].id};};
  test('one second short is recorded but pays nothing, and says why',()=>{
   const {s,goalId,id}=fresh(),done=completeSmallGoal(s,id,t(10,12,29,59));
   expect(row(done,id).doneAt).toBe(iso(t(10,12,29,59)));
   expect(row(done,id).rewardMinutes).toBe(0);
   expect(earned(getDay(done,key(10)))).toBe(0);
   expect(smallGoalViews(done,goalId,t(10,13))[0]).toMatchObject({status:'onTime',line:'기한 안에 완료 · 만든 지 30분이 안 돼 시간 보상은 없어요'});
   expect(smallGoalNews(done,key(10),()=>true)).toContainEqual({tone:'success',text:'기한 안에 끝냈어요. 만든 지 30분이 안 돼 시간 보상은 없어요'});
  });
  test('exactly 30 minutes pays +5',()=>{
   const {s,id}=fresh();
   expect(row(completeSmallGoal(s,id,t(10,12,30)),id).rewardMinutes).toBe(5);
  });
  test('an early finish does not use up the daily cap',()=>{
   const {s,id}=fresh(),done=completeSmallGoal(s,id,t(10,12,10));
   expect(getDay(done,key(10)).bonus?.smallGoal??0).toBe(0);
  });
  test('editing does not restart the 30 minutes',()=>{
   const {s,id}=fresh(),edited=editSmallGoal(s,id,{title:'6쪽 읽기',dueAt:iso(t(10,19))},t(10,12,25));
   expect(row(completeSmallGoal(edited,id,t(10,12,30)),id).rewardMinutes).toBe(5);
  });
  test('an unreadable creation time pays nothing',()=>{
   const {s,id}=fresh(),broken={...s,smallGoals:s.smallGoals!.map(r=>({...r,createdAt:'nope'}))} as RoutineData;
   expect(row(completeSmallGoal(broken,id,t(10,17)),id).rewardMinutes).toBe(0);
  });
  test('the open row warns before the tap, only during those 30 minutes',()=>{
   const {s,goalId}=fresh(),hint='만든 지 30분이 지난 뒤 완료하면 +5분이에요';
   expect(smallGoalViews(s,goalId,t(10,12,29))[0].hint).toBe(hint);
   expect(smallGoalViews(s,goalId,t(10,12,30))[0].hint).toBeUndefined();
  });
  test('with the rule off there is no reward to warn about',()=>{
   setSwitchesForTest({device:{smallGoal:false}});
   const {s,goalId,id}=fresh();
   expect(smallGoalViews(s,goalId,t(10,12,5))[0].hint).toBeUndefined();
   expect(smallGoalViews(completeSmallGoal(s,id,t(10,12,5)),goalId,t(10,13))[0].line).toBe('기한 안에 완료');
  });
 });
 test('reaches the phone with the photo minutes: no new native key',()=>{
  const {d,ids}=withDue(t(10,18));
  const done=completeSmallGoal(d,ids[0],t(10,12));
  expect(rewardSyncExtras(done,key(10),native)).toMatchObject({handwriting:5,penalty:0});
  expect(Object.keys(rewardSyncExtras(done,key(10),native))).not.toContain('smallGoal');
 });
 test('a broken saved reward counts as nothing',()=>{
  const day={...getDay(emptyData(),key(10)),bonus:{smallGoal:'5' as unknown as number}};
  expect(earned(day)).toBe(0);
 });
});

describe('missing',()=>{
 test('the week\'s first miss spends the waiver: no minutes, marked apart, not a finish',()=>{
  const {d,goalId,ids}=withDue(t(10,18));
  expect(waiversLeft(d,key(10))).toBe(1);
  const s=settleSmallGoals(d,t(10,18,1));
  expect(row(s,ids[0]).missed).toMatchObject({kind:'waived',week:key(9)});
  expect(waiversLeft(s,key(10))).toBe(0);
  expect(smallGoalPenaltyMinutes(settleSmallGoals(s,t(11,5)),key(11))).toBe(0);
  expect(smallGoalViews(s,goalId,t(10,19)).map(v=>v.status)).toEqual(['waived']);
 });
 test('the next miss takes 5 minutes on the next day, not on the deadline day',()=>{
  const {d,ids}=withDue(t(10,18),t(10,19));
  const s=settleSmallGoals(d,t(10,20));
  expect(row(s,ids[1]).missed).toMatchObject({kind:'charged'});
  expect(row(s,ids[1]).missed?.chargeDay).toBeUndefined();
  expect(penaltyMinutesOnDay(s,key(10))).toBe(0);
  const next=settleSmallGoals(s,t(11,5));
  expect(penaltyMinutesOnDay(next,key(11))).toBe(5);
  expect(rewardSyncExtras(next,key(11),native)).toMatchObject({penalty:5});
 });
 test('the deadline day ends at 04:00: a 03:00 deadline is charged after that 04:00',()=>{
  const {d,ids}=withDue(t(10,18),t(11,3));
  const s=settleSmallGoals(d,t(11,3,30));
  expect(row(s,ids[1]).missed?.chargeDay).toBeUndefined();
  expect(row(settleSmallGoals(s,t(11,4,1)),ids[1]).missed?.chargeDay).toBe(key(11));
 });
 test('the charge is capped at 15 minutes a day, in deadline then id order',()=>{
  const {d,ids}=withDue(t(10,10),t(10,11),t(10,12),t(10,13),t(10,14),t(10,15));
  const s=settleSmallGoals(settleSmallGoals(d,t(10,16)),t(11,5));
  expect(penaltyMinutesOnDay(s,key(11))).toBe(15);
  expect(ids.map(id=>row(s,id).missed?.minutes)).toEqual([0,5,5,5,0,0]);
 });
 test('an app closed for days lands the charge on the day it opens, so the phone hears it',()=>{
  const {d,ids}=withDue(t(9,10),t(9,11));
  const s=settleSmallGoals(d,t(13,9));
  expect(row(s,ids[1]).missed?.chargeDay).toBe(key(13));
  expect(penaltyMinutesOnDay(s,key(13))).toBe(5);
  expect(penaltyMinutesOnDay(s,key(10))).toBe(0);
 });
 test('settling again changes nothing and returns the same object',()=>{
  const {d}=withDue(t(10,18),t(10,19));
  const s=settleSmallGoals(settleSmallGoals(d,t(10,20)),t(11,5));
  expect(settleSmallGoals(s,t(11,6))).toBe(s);
  expect(settleSmallGoals(d,t(5))).toBe(d);
 });
 test('finishing after the miss keeps the charge and pays nothing',()=>{
  const {d,ids}=withDue(t(10,18),t(10,19));
  const s=completeSmallGoal(settleSmallGoals(settleSmallGoals(d,t(10,20)),t(11,5)),ids[1],t(11,6));
  expect(earned(getDay(s,key(11)))).toBe(0);
  expect(penaltyMinutesOnDay(s,key(11))).toBe(5);
  expect(row(s,ids[1]).doneAt).toBeTruthy();
 });
 test('one waiver a week: the second miss of the same week is charged, and an unused waiver does not pile up',()=>{
  const {d}=withDue(t(15,18),t(16,3));
  const s=settleSmallGoals(d,t(16,3,30));
  expect(readSmallGoals(s).map(r=>r.missed?.kind)).toEqual(['waived','charged']);
  expect(waiversLeft(s,key(15))).toBe(0);
  expect(waiversLeft(s,key(16))).toBe(1);
  expect(waiversLeft(emptyData(),key(16))).toBe(P.waiversPerWeek);
 });
 test('the waiver is spent from the week the deadline belongs to',()=>{
  const {d}=withDue(t(15,18),t(16,5));
  const s=settleSmallGoals(d,t(16,6));
  expect(readSmallGoals(s).map(r=>r.missed)).toEqual([expect.objectContaining({kind:'waived',week:key(9)}),expect.objectContaining({kind:'waived',week:key(16)})]);
 });
 test('adds into the existing penalty path and the day totals',()=>{
  const {d}=withDue(t(10,18),t(10,19));
  const s=settleSmallGoals(settleSmallGoals(d,t(10,20)),t(11,5));
  expect(dailyTimeline(s,key(11),null,t(11,6)).totals.penaltyMinutes).toBe(5);
 });
});

describe('changing and removing',()=>{
 test('one free fix before the deadline, then no more',()=>{
  const {d,ids}=withDue(t(10,18));
  const s=editSmallGoal(d,ids[0],{title:'고침',dueAt:iso(t(12,18))},t(3));
  expect(row(s,ids[0])).toMatchObject({title:'고침',dueAt:iso(t(12,18)),editCount:1});
  expect(()=>editSmallGoal(s,ids[0],{title:'또',dueAt:iso(t(13,18))},t(3))).toThrow();
 });
 test('cannot move a deadline that has passed',()=>{
  const {d,ids}=withDue(t(10,18));
  expect(()=>editSmallGoal(d,ids[0],{title:'x',dueAt:iso(t(12,18))},t(10,19))).toThrow();
 });
 test('deleting before the deadline does not avoid it',()=>{
  const {d,goalId,ids}=withDue(t(10,18),t(10,19));
  const s=deleteSmallGoal(d,ids[1],t(3));
  expect(smallGoalViews(s,goalId,t(3)).map(v=>v.row.id)).toEqual([ids[0]]);
  expect(()=>completeSmallGoal(s,ids[1],t(3))).toThrow();
  const after=settleSmallGoals(settleSmallGoals(s,t(10,20)),t(11,5));
  expect(penaltyMinutesOnDay(after,key(11))).toBe(5);
 });
 test('deleting the big goal does not avoid the deadlines under it',()=>{
  const {d,goalId}=withDue(t(10,18),t(10,19));
  const s=deleteGoal(d,goalId);
  expect(penaltyMinutesOnDay(settleSmallGoals(settleSmallGoals(s,t(10,20)),t(11,5)),key(11))).toBe(5);
 });
});

describe('the off switch (BL-25 rule)',()=>{
 test('off now: nothing settles or pays, and turning it back on pays no minutes for the off time',()=>{
  const {d,ids}=withDue(t(10,18),t(10,19));
  setSwitchesForTest({device:{smallGoal:false}});
  const off=syncRuleOff(d,t(10,17));
  expect(settleSmallGoals(off,t(10,20))).toBe(off);
  setSwitchesForTest(null);
  const on=syncRuleOff(off,t(11,5,1));
  const s=settleSmallGoals(settleSmallGoals(on,t(11,5,2)),t(12,5));
  expect(ids.map(id=>row(s,id).missed?.kind)).toEqual(['free','free']);
  expect(waiversLeft(s,key(11))).toBe(1);
  expect(penaltyMinutesOnDay(s,key(12))).toBe(0);
 });
 test('finishing while off pays nothing',()=>{
  const {d,ids}=withDue(t(10,18));
  setSwitchesForTest({device:{smallGoal:false}});
  const s=completeSmallGoal(d,ids[0],t(10,12));
  expect(earned(getDay(s,key(10)))).toBe(0);
  expect(row(s,ids[0]).rewardMinutes).toBe(0);
  expect(smallGoalViews(s,row(s,ids[0]).goalId,t(10,12))[0].line).toBe('기한 안에 완료');
  expect(smallGoalNews(s,key(10),()=>true)).toEqual([{tone:'success',text:'기한 안에 끝냈어요'}]);
 });
});

describe('saved data is never trusted',()=>{
 test('a broken row is skipped, kept on the next write, and never blocks loading',()=>{
  const {d,goalId}=withDue(t(10,18));
  const broken={...d,smallGoals:[...d.smallGoals!,{id:7},null]} as unknown as RoutineData;
  expect(readSmallGoals(broken)).toHaveLength(1);
  expect(openSavedData(broken)).toBe(broken);
  const next=addSmallGoal(broken,goalId,{title:'새',dueAt:iso(t(20))},t(3));
  expect(next.smallGoals).toHaveLength(4);
  expect((next.smallGoals as unknown[])[1]).toEqual({id:7});
 });
 test('not a list at all reads as empty',()=>{
  const d={...emptyData(),smallGoals:'x'} as unknown as RoutineData;
  expect(readSmallGoals(d)).toEqual([]);
  expect(settleSmallGoals(d,t(10))).toBe(d);
  expect(penaltyMinutesOnDay(d,key(10))).toBe(0);
 });
 test('a saved charge outside the sane range counts as nothing',()=>{
  const {d,ids}=withDue(t(10,18));
  const bad={...d,smallGoals:[{...row(d,ids[0]),missed:{at:iso(t(10,19)),dueDay:key(10),kind:'charged',chargeDay:key(11),minutes:9999}}]} as unknown as RoutineData;
  expect(penaltyMinutesOnDay(bad,key(11))).toBe(0);
 });
 test('survives a backup round trip',()=>{
  const {d,ids}=withDue(t(10,18));
  const back=openSavedData(JSON.parse(JSON.stringify(completeSmallGoal(d,ids[0],t(10,12)))) as RoutineData);
  expect(row(back,ids[0]).rewardMinutes).toBe(5);
  expect(earned(getDay(back,key(10)))).toBe(5);
 });
});

describe('what the screens say',()=>{
 const views=(d:RoutineData,goalId:string,now:number)=>smallGoalViews(d,goalId,now);
 test('order and lines',()=>{
  const {d,goalId,ids}=withDue(t(13,18),t(10,13),t(10,18));
  let s=completeSmallGoal(d,ids[2],t(10,12));
  const v=views(s,goalId,t(10,12));
  expect(v.map(x=>x.status)).toEqual(['soon','open','onTime']);
  expect(v[0].line).toBe('1시간 남음');
  expect(v[1].line).toBe('3일 6시간 남음 · 11/13 18:00');
  expect(v[2].line).toBe('기한 안에 완료 · +5분');
  s=settleSmallGoals(s,t(10,14));
  expect(views(s,goalId,t(10,14))[1].line).toBe('면제권을 썼어요 · 시간은 그대로예요');
 });
 test('a miss waiting for tomorrow, and one past the cap',()=>{
  const {d,goalId}=withDue(...[10,11,12,13,14].map(h=>t(10,h)));
  const s=settleSmallGoals(d,t(10,16));
  expect(views(s,goalId,t(10,16)).filter(v=>v.status==='missed')[0].line).toBe('놓침 · 내일 이후 앱을 열면 최대 5분 줄어요');
  const charged=settleSmallGoals(s,t(11,5));
  expect(views(charged,goalId,t(11,5)).filter(v=>v.status==='missed').map(v=>v.line)).toEqual(['놓침 · 5분 줄었어요','놓침 · 5분 줄었어요','놓침 · 5분 줄었어요','놓침 · 시간은 더 줄지 않았어요']);
 });
 test('news: one line, then grouped',()=>{
  const {d,goalId}=withDue(t(10,10),t(10,11),t(10,12));
  const s=settleSmallGoals(settleSmallGoals(d,t(10,13)),t(11,5));
  expect(smallGoalNews(s,key(11),r=>r.goalId===goalId)).toEqual([{tone:'info',text:'어제 3개를 놓쳤어요. 1개는 면제권이 막았고 오늘 10분이 줄었어요'}]);
  expect(smallGoalNews(s,key(12),()=>true)).toEqual([]);
 });
 test('news: a finish on time and a single miss',()=>{
  const {d,ids}=withDue(t(10,10),t(10,11),t(10,20));
  const s=completeSmallGoal(settleSmallGoals(settleSmallGoals(d,t(10,12)),t(11,5)),ids[2],t(10,19));
  expect(smallGoalNews(s,key(10),r=>r.id===ids[2])).toEqual([{tone:'success',text:'기한 안에 끝냈어요. +5분 받았어요'}]);
  expect(smallGoalNews(s,key(11),r=>r.id===ids[1])).toEqual([{tone:'info',text:"어제 '할 일 2' 마감을 놓쳐서 오늘 5분이 줄었어요"}]);
  expect(smallGoalNews(s,key(11),r=>r.id===ids[0])).toEqual([{tone:'info',text:"어제 놓친 '할 일 1'에 이번 주 면제권을 썼어요. 시간은 그대로예요"}]);
 });
 test('the finish takes over as the main action only while a deadline is near',()=>{
  const {d,goalId,ids}=withDue(t(10,14));
  expect(hasSoonSmallGoal(d,goalId,t(10,11))).toBe(false);
  expect(hasSoonSmallGoal(d,goalId,t(10,12))).toBe(true);
  expect(hasSoonSmallGoal(completeSmallGoal(d,ids[0],t(10,12)),goalId,t(10,12))).toBe(false);
 });
 test('word-wrapping is for Korean only: typed Japanese must still be able to break',()=>{
  expect(wrapsAsKorean('단어 10개 정리')).toBe(true);
  expect(wrapsAsKorean('日本語の本を読む')).toBe(false);
  expect(wrapsAsKorean('かな 5쪽 읽기')).toBe(false);
 });
 test('time left drops a zero unit',()=>{
  const {d,goalId}=withDue(t(12,12),t(10,13),t(10,13,30));
  expect(smallGoalViews(d,goalId,t(10,12)).map(v=>v.line)).toEqual(['1시간 남음','1시간 30분 남음','2일 남음 · 11/12 12:00']);
 });
 test('the deadline message',()=>{
  const {d,goalId}=base();
  expect(()=>addSmallGoal(d,goalId,{title:'a',dueAt:iso(t(2,12,10))},t(2))).toThrow('마감은 1시간 뒤부터 정할 수 있어요.');
 });
 test('the goal card line',()=>{
  const {d,goalId}=withDue(t(10,18),t(10,20),t(13,18));
  expect(goalDueLine(d,goalId,t(10,12))).toEqual({text:"오늘 마감 2 · 다음 18:00 할 일 1",soon:false});
  expect(goalDueLine(d,goalId,t(10,17))?.soon).toBe(true);
  expect(goalDueLine(d,goalId,t(11,12))).toEqual({text:'다음 마감 11/13 18:00',soon:false});
  expect(goalDueLine(d,goalId,t(14,12))).toBeNull();
 });
});
