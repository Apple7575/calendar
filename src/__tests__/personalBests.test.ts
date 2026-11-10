// BL-87 (아이디어 #68): 최근 8주 안의 내 최고 기록 셋. 가짜 기록만 쓴다.
jest.mock('../lib/supabase',()=>({supabase:{}}));
import {emptyData,type RoutineData} from '../lib/routineModel';
import {personalBests} from '../lib/personalBests';

const NOW=new Date(2026,10,11,12).getTime();
let n=0;
function s(month:number,day:number,hour:number,minute:number,minutes:number){
 const t=new Date(2026,month,day,hour,minute).getTime();
 return {id:`s${++n}`,subject:'수능',startedAt:new Date(t).toISOString(),completedAt:new Date(t+minutes*60000).toISOString(),seconds:minutes*60,note:'',next:''};
}
const data=(...sessions:ReturnType<typeof s>[]):RoutineData=>({...emptyData(),bookSessions:sessions});

test('no study at all has no bests and nothing to beat',()=>{
 expect(personalBests(emptyData(),NOW)).toEqual({
  study:{best:null,week:null,thisWeek:0,remaining:null,broken:false,weeks:0},
  streak:{best:0,current:0,broken:false},
  earliest:{best:null,day:null,today:null,broken:false},
 });
});

describe('the most studied week',()=>{
 test('is the biggest finished week, with the minutes left this week',()=>{
  const b=personalBests(data(s(9,26,10,0,30),s(9,27,10,0,30),s(10,2,10,0,40),s(10,9,10,0,20)),NOW).study;
  expect(b).toEqual({best:60,week:'2026-10-26',thisWeek:20,remaining:40,broken:false,weeks:2});
 });
 test('looks back eight finished weeks and no further',()=>{
  const inside=personalBests(data(s(8,14,10,0,50)),NOW).study,outside=personalBests(data(s(8,7,10,0,500)),NOW).study;
  expect(inside.week).toBe('2026-09-14');
  expect(outside.best).toBeNull();
 });
 test('the week in progress does not set the best; passing it is broken',()=>{
  const b=personalBests(data(s(10,2,10,0,40),s(10,9,10,0,50)),NOW).study;
  expect(b.best).toBe(40);expect(b.thisWeek).toBe(50);expect(b.remaining).toBe(0);expect(b.broken).toBe(true);
 });
 test('matching the best is not breaking it',()=>{
  const b=personalBests(data(s(10,2,10,0,40),s(10,9,10,0,40)),NOW).study;
  expect(b.remaining).toBe(0);expect(b.broken).toBe(false);
 });
});

describe('the longest run of study days',()=>{
 test('counts neighbouring days in the finished weeks',()=>{
  const b=personalBests(data(s(9,26,10,0,5),s(9,27,10,0,5),s(9,28,10,0,5),s(9,29,10,0,5),s(10,2,10,0,5),s(10,3,10,0,5)),NOW).streak;
  expect(b.best).toBe(4);expect(b.current).toBe(0);expect(b.broken).toBe(false);
 });
 test('today not studied yet keeps the run through yesterday alive',()=>{
  expect(personalBests(data(s(10,9,10,0,5),s(10,10,10,0,5)),NOW).streak.current).toBe(2);
 });
 test('a run longer than the best is broken',()=>{
  const b=personalBests(data(s(10,2,10,0,5),s(10,9,10,0,5),s(10,10,10,0,5),s(10,11,10,0,5)),NOW).streak;
  expect(b).toEqual({best:1,current:3,broken:true});
 });
 test('a study after midnight belongs to the day before',()=>{
  const b=personalBests(data(s(10,3,10,0,5),s(10,5,2,0,5)),NOW).streak;
  expect(b.best).toBe(2);
 });
});

describe('the earliest first start',()=>{
 test('uses each day\'s first start only',()=>{
  const b=personalBests(data(s(9,28,9,0,5),s(9,28,6,40,5),s(9,29,7,0,5)),NOW).earliest;
  expect(b).toEqual({best:'06:40',day:'2026-10-28',today:null,broken:false});
 });
 test('a start before 4 am is the late end of the day before, not an early record',()=>{
  const b=personalBests(data(s(9,29,7,0,5),s(10,3,3,50,5)),NOW).earliest;
  expect(b.best).toBe('07:00');
 });
 test('an earlier first start today is broken',()=>{
  const b=personalBests(data(s(9,29,7,0,5),s(10,11,6,30,5)),NOW).earliest;
  expect(b.today).toBe('06:30');expect(b.broken).toBe(true);
 });
 test('a later first start today is not broken',()=>{
  expect(personalBests(data(s(9,29,7,0,5),s(10,11,8,0,5)),NOW).earliest.broken).toBe(false);
 });
});

test('reads without changing the record, and a broken row is skipped',()=>{
 const d=data(s(10,2,10,0,40)) as any;
 d.bookSessions.push({id:'x',startedAt:'nope',completedAt:'nope',seconds:60});
 const before=JSON.stringify(d);
 expect(personalBests(d,NOW).study.best).toBe(40);
 expect(JSON.stringify(d)).toBe(before);
});
