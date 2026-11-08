// BL-82 (idea #65, round 4 ⭐): after a missed promise, one reason chip in the night reflection; the weekly check sums them.
import {emptyData,type RoutineData} from '../lib/routineModel';
import {PROMISE_REASONS,promiseLaterChoice,promiseReason,promiseStartSuggestion,setPromiseLater,setPromiseReason,weeklyMissedReasons} from '../lib/missedPromiseReason';
import {startTimeSuggestion} from '../lib/startTimeMap';
import {makeBackup,openBackup} from '../lib/routineBackup';
jest.mock('../lib/supabase',()=>({supabase:{}}));

const missed=(day:string,startAt='07:30')=>({startAt,setAt:'2026-11-01T12:00:00.000Z',outcome:{status:'missed' as const,at:'x',day,minutes:10,won:0}});
const kept=(day:string)=>({startAt:'07:30',setAt:'x',outcome:{status:'kept' as const,at:'x',day,minutes:10,won:0}});
const base=(rows:Record<string,unknown>):RoutineData=>({...emptyData(),dayPromises:rows as RoutineData['dayPromises']});
const AT=Date.parse('2026-11-04T13:00:00.000Z');

describe('the five chips',()=>{
 test("are the round 4 slide's five, in Diana's order (다른 일정 needs the wider second row)",()=>{
  expect(PROMISE_REASONS.map(r=>r.label)).toEqual(['늦잠','피곤','잊음','다른 일정','그냥']);
 });
});

describe('choosing a reason',()=>{
 test('saves one reason for a missed promise and reads it back',()=>{
  const d=setPromiseReason(base({'2026-11-04':missed('2026-11-04')}),'2026-11-04','oversleep',AT);
  expect(promiseReason(d,'2026-11-04')).toBe('oversleep');
  expect(d.promiseReasons?.['2026-11-04']).toEqual({reason:'oversleep',at:'2026-11-04T13:00:00.000Z'});
 });
 test('choosing another replaces it; null clears it and drops the empty key',()=>{
  let d=setPromiseReason(base({'2026-11-04':missed('2026-11-04')}),'2026-11-04','oversleep',AT);
  d=setPromiseReason(d,'2026-11-04','tired',AT);
  expect(promiseReason(d,'2026-11-04')).toBe('tired');
  d=setPromiseReason(d,'2026-11-04',null,AT);
  expect(promiseReason(d,'2026-11-04')).toBeNull();
  expect('promiseReasons' in d).toBe(false);
 });
 test('only a missed promise takes a reason (kept, pending or none throws)',()=>{
  const d=base({'2026-11-04':kept('2026-11-04'),'2026-11-05':{startAt:'07:30',setAt:'x'}});
  expect(()=>setPromiseReason(d,'2026-11-04','tired',AT)).toThrow();
  expect(()=>setPromiseReason(d,'2026-11-05','tired',AT)).toThrow();
  expect(()=>setPromiseReason(d,'2026-11-06','tired',AT)).toThrow();
 });
 test('an unknown reason throws',()=>{
  expect(()=>setPromiseReason(base({'2026-11-04':missed('2026-11-04')}),'2026-11-04','lazy' as never,AT)).toThrow();
 });
 test('no reward or money is touched',()=>{
  const before=base({'2026-11-04':missed('2026-11-04')}),after=setPromiseReason(before,'2026-11-04','forgot',AT);
  const {promiseReasons:_r,...rest}=after;
  expect(rest).toEqual(before);
 });
 test('broken saved rows read as no reason',()=>{
  const d={...base({'2026-11-04':missed('2026-11-04')}),promiseReasons:{'2026-11-04':{reason:'lazy',at:'x'},'2026-11-05':null}} as unknown as RoutineData;
  expect(promiseReason(d,'2026-11-04')).toBeNull();
  expect(promiseReason(d,'2026-11-05')).toBeNull();
 });
});

describe('keeping reasons for 14 days',()=>{
 const withRows=(keys:string[])=>({...base({'2026-11-20':missed('2026-11-20')}),promiseReasons:Object.fromEntries(keys.map(k=>[k,{reason:'tired',at:'x'}]))}) as RoutineData;
 test('saving drops rows older than 14 days and keeps the 14th day',()=>{
  const d=setPromiseReason(withRows(['2026-11-05','2026-11-06']),'2026-11-20','tired',AT);
  expect(Object.keys(d.promiseReasons!).sort()).toEqual(['2026-11-06','2026-11-20']);
 });
 test('clearing a chip drops old rows too',()=>{
  const d=setPromiseReason(withRows(['2026-11-05','2026-11-06','2026-11-20']),'2026-11-20',null,AT);
  expect(Object.keys(d.promiseReasons!)).toEqual(['2026-11-06']);
 });
 test('the Monday of last week is still there on the last day of this week',()=>{
  const d=setPromiseReason({...withRows(['2026-11-02']),dayPromises:{'2026-11-15':missed('2026-11-15')}} as RoutineData,'2026-11-15','tired',AT);
  expect(promiseReason(d,'2026-11-02')).toBe('tired');
 });
});

describe('moving the promise 30 minutes later',()=>{
 const WEEK='2026-10-26',NEXT_SAT='2026-11-07';
 const reasons={'2026-10-27':{reason:'oversleep',at:'x'},'2026-10-28':{reason:'oversleep',at:'x'}};
 const at=(day:string,h:number,m:number)=>{const [y,mo,d]=day.split('-').map(Number);return new Date(y,mo-1,d,h,m).toISOString();};
 const sat=(h:number,m:number)=>['2026-10-17','2026-10-24','2026-10-31'].map((d,i)=>({id:'s'+i,subject:'일본어',startedAt:at(d,h,m),completedAt:at(d,h+1,m),seconds:1500,note:'',next:''}));
 const data=(h=9,m=15)=>({...base({'2026-10-27':missed('2026-10-27'),'2026-10-28':missed('2026-10-28')}),promiseReasons:reasons,bookSessions:sat(h,m)}) as unknown as RoutineData;
 test('the answer is saved for the reviewed week, and either answer can be saved',()=>{
  expect(promiseLaterChoice(data(),WEEK)).toBeNull();
  expect(promiseLaterChoice(setPromiseLater(data(),WEEK,'later',AT),WEEK)).toBe('later');
  expect(promiseLaterChoice(setPromiseLater(data(),WEEK,'keep',AT),WEEK)).toBe('keep');
 });
 test('it can only be answered in a week that had the suggestion',()=>{
  expect(()=>setPromiseLater(base({}),WEEK,'later',AT)).toThrow();
 });
 test("'later' adds 30 minutes to the following week's prefilled time only",()=>{
  const d=setPromiseLater(data(),WEEK,'later',AT);
  expect(promiseStartSuggestion(d,NEXT_SAT)).toMatchObject({hour:9,minute:'45',clock:'9:45',line:'지난주에 고른 대로 30분 늦춰 9:45로 골라 뒀어요. 바꿔도 돼요.'});
  expect(promiseStartSuggestion(d,'2026-11-14')).toEqual(startTimeSuggestion(d,'2026-11-14'));
 });
 test("'keep' or no answer leaves the usual time",()=>{
  expect(promiseStartSuggestion(setPromiseLater(data(),WEEK,'keep',AT),NEXT_SAT)).toEqual(startTimeSuggestion(data(),NEXT_SAT));
  expect(promiseStartSuggestion(data(),NEXT_SAT)).toEqual(startTimeSuggestion(data(),NEXT_SAT));
 });
 test("promises already set are not changed by the answer",()=>{
  const before={...data(),dayPromises:{...data().dayPromises,[NEXT_SAT]:{startAt:'09:15',setAt:'x'}}} as RoutineData;
  expect(setPromiseLater(before,WEEK,'later',AT).dayPromises).toEqual(before.dayPromises);
 });
 test('a later time past the picker keeps the usual time',()=>{
  const d=setPromiseLater(data(22,30),WEEK,'later',AT);
  expect(promiseStartSuggestion(d,NEXT_SAT)).toMatchObject({hour:22,minute:'30'});
 });
 test('a broken saved row reads as no answer; old rows are dropped on save',()=>{
  const broken={...data(),promiseLater:{[WEEK]:{choice:'soon',at:'x'}}} as unknown as RoutineData;
  expect(promiseLaterChoice(broken,WEEK)).toBeNull();
  const d=setPromiseLater({...data(),promiseLater:{'2026-10-12':{choice:'later',at:'x'},'2026-10-19':{choice:'keep',at:'x'}}},WEEK,'keep',AT);
  expect(Object.keys(d.promiseLater!).sort()).toEqual(['2026-10-19',WEEK]);
 });
});

describe('backup and restore',()=>{
 const USER='11111111-1111-4111-8111-111111111111';
 const saved=()=>setPromiseLater({...base({'2026-10-27':missed('2026-10-27'),'2026-10-28':missed('2026-10-28')}),promiseReasons:{'2026-10-27':{reason:'oversleep',at:'x'},'2026-10-28':{reason:'oversleep',at:'x'}}} as RoutineData,'2026-10-26','later',AT);
 test('reasons and the later answer survive a backup and opening it',()=>{
  const opened=openBackup(JSON.parse(JSON.stringify(makeBackup(saved(),USER))),USER);
  expect(opened.data.promiseReasons).toEqual(saved().promiseReasons);
  expect(opened.data.promiseLater).toEqual(saved().promiseLater);
 });
 test('a backup with broken rows still opens, and they read as nothing',()=>{
  const b=JSON.parse(JSON.stringify(makeBackup(saved(),USER)));
  b.data.promiseReasons={'2026-10-27':{reason:'lazy',at:'x'}};b.data.promiseLater={'2026-10-26':7};
  const opened=openBackup(b,USER);
  expect(promiseReason(opened.data,'2026-10-27')).toBeNull();
  expect(promiseLaterChoice(opened.data,'2026-10-26')).toBeNull();
 });
});

describe('the weekly check line',()=>{
 const week=(rows:Record<string,unknown>,reasons:Record<string,string>)=>({...base(rows),promiseReasons:Object.fromEntries(Object.entries(reasons).map(([k,r])=>[k,{reason:r,at:`${k}T13:00:00.000Z`}]))}) as RoutineData;
 test('"2번 · 늦잠 2번" and asks to move 30 minutes later when oversleep is 2 or more',()=>{
  const s=weeklyMissedReasons(week({'2026-11-03':missed('2026-11-03'),'2026-11-05':missed('2026-11-05'),'2026-11-06':kept('2026-11-06')},{'2026-11-03':'oversleep','2026-11-05':'oversleep'}),'2026-11-02');
  expect(s.missed).toBe(2);
  expect(s.value).toBe('2번 · 늦잠 2번');
  expect(s.suggestLater).toBe(true);
 });
 test('the most common reason leads, whatever the order chosen',()=>{
  const s=weeklyMissedReasons(week({'2026-11-02':missed('2026-11-02'),'2026-11-03':missed('2026-11-03'),'2026-11-04':missed('2026-11-04')},{'2026-11-02':'schedule','2026-11-03':'schedule','2026-11-04':'tired'}),'2026-11-02');
  expect(s.value).toBe('3번 · 다른 일정 2번');
  expect(s.suggestLater).toBe(false);
 });
 test('ties go to the reason chosen most recently, not the chip order',()=>{
  const s=weeklyMissedReasons(week({'2026-11-02':missed('2026-11-02'),'2026-11-03':missed('2026-11-03'),'2026-11-04':missed('2026-11-04')},{'2026-11-02':'tired','2026-11-03':'schedule'}),'2026-11-02');
  expect(s.value).toBe('3번 · 다른 일정 1번');
 });
 test('missed with no reasons chosen: a count only, no suggestion',()=>{
  const s=weeklyMissedReasons(week({'2026-11-03':missed('2026-11-03')},{}),'2026-11-02');
  expect(s.value).toBe('1번');
  expect(s.suggestLater).toBe(false);
 });
 test('no missed promise in the week: no row at all',()=>{
  expect(weeklyMissedReasons(week({'2026-11-03':kept('2026-11-03'),'2026-11-10':missed('2026-11-10')},{}),'2026-11-02').value).toBeNull();
 });
 test('a reason left on a day that is not missed is not counted',()=>{
  const s=weeklyMissedReasons(week({'2026-11-03':missed('2026-11-03'),'2026-11-04':kept('2026-11-04')},{'2026-11-03':'oversleep','2026-11-04':'oversleep'}),'2026-11-02');
  expect(s.counts.oversleep).toBe(1);
  expect(s.suggestLater).toBe(false);
 });
});
