import {emptyData,type RoutineData} from '../lib/routineModel';
import {goalWrapUp,startNextGoal} from '../lib/goalWrap';
import {completeGoal,readGoals,type Goal} from '../lib/routineGoals';

jest.mock('../lib/supabase',()=>({supabase:{}}));
// BL-36 목표 끝맺음 한 장: 이미 있는 기록만 읽는다. 저장·보상은 건드리지 않는다.
const at=(day:string,h:number)=>{const [y,m,d]=day.split('-').map(Number);return new Date(y,m-1,d,h).toISOString()};
const session=(id:string,subject:string,day:string,seconds:number)=>({id,subject,startedAt:at(day,10),completedAt:at(day,10),seconds,note:'한 것',next:''});
const goal=(over:Partial<Goal>={}):Goal=>({id:'g',title:'정보처리기사',why:'이직하려고',weeklyTargetDays:3,createdAt:at('2026-10-20',9),updatedAt:at('2026-10-20',9),links:{subjects:['정보'],deckIds:[]},...over});
const data={...emptyData(),bookSessions:[
 session('a','정보','2026-10-21',1800),session('b','정보','2026-10-22',600),
 session('c','정보','2026-10-27',3600),session('d','정보','2026-10-28',1200),
 session('e','영어','2026-10-28',5000),
 session('late','정보','2026-11-05',9000), // 끝낸 뒤 공부: 세지 않는다
]} as unknown as RoutineData;
const TODAY='2026-11-07';

describe('goal wrap-up card',()=>{
 test('a finished goal: its span, study days, total time and best week, up to the day it ended',()=>{
  const w=goalWrapUp(data,goal({completedAt:at('2026-11-01',12)}),TODAY);
  expect(w).toEqual({startedOn:'2026-10-20',endedOn:'2026-11-01',days:13,studiedDays:4,totalSeconds:7200,bestWeek:{weekKey:'2026-10-26',seconds:4800},why:'이직하려고',finished:true});
 });
 test('a goal still going is summed up to today',()=>{
  const w=goalWrapUp(data,goal(),TODAY);
  expect(w.endedOn).toBe(TODAY);
  expect(w.finished).toBe(false);
  expect(w.totalSeconds).toBe(16200);
  expect(w.bestWeek).toEqual({weekKey:'2026-11-02',seconds:9000});
 });
 test('no study yet: zeros and no best week, never an error',()=>{
  const w=goalWrapUp(emptyData(),goal({why:undefined}),TODAY);
  expect(w).toMatchObject({studiedDays:0,totalSeconds:0,bestWeek:null,why:''});
 });
 test('a broken created date gives a one-day card instead of throwing',()=>{
  const w=goalWrapUp(data,goal({createdAt:'망가짐'}),TODAY);
  expect(w).toMatchObject({startedOn:TODAY,endedOn:TODAY,days:1});
 });
 test('reading it changes nothing in the record',()=>{
  const before=JSON.stringify(data);
  goalWrapUp(data,goal({completedAt:at('2026-11-01',12)}),TODAY);
  expect(JSON.stringify(data)).toBe(before);
 });
});

describe('carrying on to the next goal',()=>{
 const now=new Date(at('2026-11-07',12)),input={title:'정보처리기사 실기',why:'필기 붙었으니',weeklyTargetDays:4};
 const finished=(...others:Goal[])=>completeGoal({...emptyData(),goals:[goal({links:{subjects:['정보','영어'],deckIds:['d1']}}),...others]} as RoutineData,'g',now);
 test('the new goal takes the finished goal\'s subjects and decks; the finished goal keeps its own',()=>{
  const next=readGoals(startNextGoal(finished(),input,'g',now)).goals;
  const made=next.find(g=>g.id!=='g')!;
  expect(made).toMatchObject({title:'정보처리기사 실기',weeklyTargetDays:4,links:{subjects:['정보','영어'],deckIds:['d1']}});
  expect(made.completedAt).toBeUndefined();
  expect(next.find(g=>g.id==='g')!.links).toEqual({subjects:['정보','영어'],deckIds:['d1']});
 });
 test('a subject another goal in progress already has is left out instead of blocking the save',()=>{
  const busy=goal({id:'g2',title:'토익',links:{subjects:['영어'],deckIds:[]}});
  const made=readGoals(startNextGoal(finished(busy),input,'g',now)).goals.find(g=>g.id!=='g'&&g.id!=='g2')!;
  expect(made.links).toEqual({subjects:['정보'],deckIds:['d1']});
 });
 test('the usual limits still hold: a fourth goal in progress is refused',()=>{
  const full=finished(goal({id:'a',links:{subjects:[],deckIds:[]}}),goal({id:'b',links:{subjects:[],deckIds:[]}}),goal({id:'c',links:{subjects:[],deckIds:[]}}));
  expect(()=>startNextGoal(full,input,'g',now)).toThrow('진행 중인 목표는 3개까지');
 });
 test('a missing source goal still saves the new goal, with no links',()=>{
  const made=readGoals(startNextGoal(finished(),input,'없음',now)).goals.find(g=>g.id!=='g')!;
  expect(made.links).toEqual({subjects:[],deckIds:[]});
 });
});
