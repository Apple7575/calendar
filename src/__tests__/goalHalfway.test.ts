// BL-83 (idea #66): one card once a goal's period is half over.
import React from 'react';
import {Text} from 'react-native';
import {emptyData,type RoutineData} from '../lib/routineModel';
import {goalHalfway,setGoalHalfwayChoice} from '../lib/goalHalfway';
import type {Goal} from '../lib/routineGoals';
import {makeBackup,openBackup} from '../lib/routineBackup';
import {warmRender,WARM_TIMEOUT} from './warmRender';

const mockRoutine:{data:RoutineData;update:jest.Mock}={data:emptyData(),update:jest.fn(async()=>{})};
const mockNavigate=jest.fn();
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate})}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:mockRoutine.data,update:mockRoutine.update,updateNow:mockRoutine.update})}));
jest.mock('../features/routine/FeatureBoundary',()=>({FeatureBoundary:({children}:{children:React.ReactNode})=>children}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#000',textMuted:'#666',inputBg:'#eee',primary:'#080',primarySoft:'#cfc'}})}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Pressable:P,Text:T,View:V}=require('react-native');
 return {CardView:({children}:{children?:React.ReactNode})=>R.createElement(V,null,children),Notice:({children}:{children?:React.ReactNode})=>R.createElement(T,null,children),u:{between:{}},
  Copy:({children}:{children?:React.ReactNode})=>R.createElement(T,null,children),
  Action:({label,accessibilityLabel,onPress}:{label:string;accessibilityLabel?:string;onPress:()=>void})=>R.createElement(P,{onPress,accessibilityLabel:accessibilityLabel??label},R.createElement(T,null,label))};});
const renderer=require('react-test-renderer');

const key=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const plus=(day:string,n:number)=>{const [y,m,d]=day.split('-').map(Number);return key(new Date(y,m-1,d+n));};
const noon=(day:string)=>{const [y,m,d]=day.split('-').map(Number);return new Date(y,m-1,d,12).toISOString();};
const START='2026-09-28',DUE='2026-12-20',HALF='2026-11-09'; // Monday start, 84 days, day 43 is a Monday with 42 days left
const goal=(over:Partial<Goal>={}):Goal=>({id:'g1',title:'일본어 N2 합격',dueDate:DUE,weeklyTargetDays:5,createdAt:noon(START),updatedAt:noon(START),links:{subjects:['일본어'],deckIds:[]},...over});
const session=(day:string,i:number)=>({id:`s${day}${i}`,subject:'일본어',startedAt:noon(day),completedAt:noon(day),seconds:1500,note:'적음',next:''});
/** counts[i] days studied in week i after `from`. */
const study=(counts:number[],from=START)=>counts.flatMap((n,w)=>Array.from({length:n},(_,d)=>session(plus(from,w*7+d),d)));
const data=(counts:number[],g=goal(),extra:object={})=>({...emptyData(),goals:[g],bookSessions:study(counts),...extra}) as unknown as RoutineData;
const AT=Date.parse('2026-11-09T13:00:00.000Z');

describe('when the card shows',()=>{
 test('from the day the period is half over, not the day before',()=>{
  expect(goalHalfway(data([3]),goal(),plus(HALF,-1))).toBeNull();
  expect(goalHalfway(data([3]),goal(),HALF)).not.toBeNull();
 });
 test('keeps showing until answered, up to the due date, then stops',()=>{
  expect(goalHalfway(data([3]),goal(),DUE)).not.toBeNull();
  expect(goalHalfway(data([3]),goal(),plus(DUE,1))).toBeNull();
 });
 test('not for a goal with no date, no links, or that is finished',()=>{
  const {dueDate:_d,...noDate}=goal();
  expect(goalHalfway(data([3]),noDate as Goal,HALF)).toBeNull();
  expect(goalHalfway(data([3]),goal({links:{subjects:[],deckIds:[]}}),HALF)).toBeNull();
  expect(goalHalfway(data([3]),goal({completedAt:noon(HALF)}),HALF)).toBeNull();
 });
 test('any answer ends it for that goal only',()=>{
  const two=data([3],goal(),{goals:[goal(),goal({id:'g2'})]});
  for(const choice of ['keep','week','date'] as const){
   const d=setGoalHalfwayChoice(two,'g1',choice,AT);
   expect(goalHalfway(d,goal(),HALF)).toBeNull();
   expect(goalHalfway(d,goal({id:'g2'}),HALF)).not.toBeNull();
  }
 });
 test('no finished week yet: nothing to compare, no card',()=>{
  const wed='2026-11-04',g=goal({createdAt:noon(wed),dueDate:plus(wed,7)}); // the start week is cut short and the next is the current one
  expect(goalHalfway(data([]),g,plus(wed,5))).toBeNull();
 });
});

describe('the numbers',()=>{
 test("the design's example: 6 weeks left, 약 18일 against 30일",()=>{
  expect(goalHalfway(data([3,2,4,3,2,4]),goal(),HALF)).toMatchObject({days:84,remainingLabel:'남은 6주',pace:3,projected:18,targetDays:5,targetProjected:30,weeks:[{n:1,days:3},{n:2,days:2},{n:3,days:4},{n:4,days:3},{n:5,days:2},{n:6,days:4}]});
 });
 test('a pace with a fraction keeps one decimal',()=>{
  expect(goalHalfway(data([5,6,5,5,6,5]),goal(),HALF)).toMatchObject({pace:5.3,projected:32});
 });
 test('no study yet: no pace, the target still shows',()=>{
  expect(goalHalfway(data([]),goal(),HALF)).toMatchObject({pace:null,projected:null,targetProjected:30});
 });
 test('a first week cut short by the start date and the current week are not counted',()=>{
  const wed='2026-09-30',g=goal({createdAt:noon(wed)});
  // Wed–Sun of the first week studied every day, then 2 days a week. This week (from 11/9) also studied.
  const sessions=[...[0,1,2,3,4].map(i=>session(plus(wed,i),i)),...study([2,2,2,2,2],'2026-10-05'),session('2026-11-09',0),session('2026-11-10',0),session('2026-11-11',0)];
  const r=goalHalfway({...emptyData(),goals:[g],bookSessions:sessions} as unknown as RoutineData,g,'2026-11-11')!;
  expect(r.pace).toBe(2);
  expect(r.weeks.map(w=>w.days)).toEqual([2,2,2,2,2]);
 });
 test('days left that are not whole weeks are said in days',()=>{
  expect(goalHalfway(data([3]),goal(),plus(HALF,1))).toMatchObject({remainingLabel:'남은 41일'});
 });
 test('only the last 6 weeks are drawn, but the pace uses all of them',()=>{
  const longDue=plus(START,8*7*2-1),g=goal({dueDate:longDue}),at=plus(START,8*7);
  const r=goalHalfway(data([7,7,1,1,1,1,1,1],g),g,at)!;
  expect(r.weeks.map(w=>w.n)).toEqual([3,4,5,6,7,8]);
  expect(r.pace).toBe(2.5);
 });
 test('reading saves nothing',()=>{
  const d=data([3]),copy=JSON.stringify(d);goalHalfway(d,goal(),HALF);expect(JSON.stringify(d)).toBe(copy);
 });
});

describe('saving the answer',()=>{
 test('an unknown goal or answer throws',()=>{
  expect(()=>setGoalHalfwayChoice(data([3]),'nope','keep',AT)).toThrow();
  expect(()=>setGoalHalfwayChoice(data([3]),'g1','later' as never,AT)).toThrow();
 });
 test('rows of deleted goals are dropped; broken rows read as unanswered',()=>{
  const d=setGoalHalfwayChoice(data([3],goal(),{goalHalfway:{gone:{choice:'keep',at:'x'}}}),'g1','keep',AT);
  expect(Object.keys(d.goalHalfway!)).toEqual(['g1']);
  expect(goalHalfway(data([3],goal(),{goalHalfway:{g1:{choice:'soon',at:'x'}}}),goal(),HALF)).not.toBeNull();
 });
 test('only the new key changes',()=>{
  const before=data([3]),{goalHalfway:_row,...rest}=setGoalHalfwayChoice(before,'g1','week',AT);
  expect(rest).toEqual(before);
 });
 test('the answer survives a backup and opening it',()=>{
  const USER='11111111-1111-4111-8111-111111111111',saved=setGoalHalfwayChoice(data([3]),'g1','date',AT);
  expect(openBackup(JSON.parse(JSON.stringify(makeBackup(saved,USER))),USER).data.goalHalfway).toEqual(saved.goalHalfway);
 });
});

describe('the card',()=>{
 const {GoalHalfwayCard}=require('../features/routine/GoalHalfwayCard');
 beforeAll(()=>warmRender(()=>React.createElement(GoalHalfwayCard,{goal:goal(),today:HALF})),WARM_TIMEOUT);
 beforeEach(()=>mockNavigate.mockClear());
 async function open(d:RoutineData,g=goal()){
  mockRoutine.data=d;mockRoutine.update=jest.fn(async()=>{});let tree:any;
  await renderer.act(async()=>{tree=renderer.create(React.createElement(GoalHalfwayCard,{goal:g,today:HALF}))});
  return {tree,
   texts:()=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join('')),
   press:async(label:string)=>{const n=tree.root.findAll((x:any)=>x.props.accessibilityLabel===label&&x.props.onPress)[0];await renderer.act(async()=>n.props.onPress());},
   close:()=>renderer.act(async()=>tree.unmount())};
 }
 test("shows the design's lines; the goal name is only for screen readers",async()=>{
  const s=await open(data([3,2,4,3,2,4]));
  expect(s.texts()).toEqual(expect.arrayContaining(['기간의 절반이 지났어요','2026년 9월 28일 ~ 2026년 12월 20일 · 84일','남은 6주 동안 공부하게 될 날','지금 속도면','약 18일','주 3일 꼴','주 5일이면','30일','처음 정한 주 목표','지난 6주 공부한 날','점선은 주 목표 5일','그대로 가기','주 목표 바꾸기','날짜 다시 정하기']));
  expect(s.texts().some((t:string)=>t.includes('일본어 N2'))).toBe(false);
  expect(s.tree.root.findAll((n:any)=>n.props.accessibilityLabel==='일본어 N2 합격 기간의 절반이 지났어요').length).toBeGreaterThan(0);
  expect(s.tree.root.findAll((n:any)=>n.props.accessibilityLabel==='지난 6주 공부한 날 3, 2, 4, 3, 2, 4일, 주 목표 5일').length).toBeGreaterThan(0);
  await s.close();
 });
 test('no study yet: the left cell says so',async()=>{
  const s=await open(data([]));
  expect(s.texts()).toEqual(expect.arrayContaining(['아직 없어요','공부 기록이 쌓이면 보여요']));
  await s.close();
 });
 test('그대로 가기 saves and stays on the goal tab',async()=>{
  const s=await open(data([3]));
  await s.press('그대로 가기');
  expect(mockRoutine.update.mock.calls[0][0](data([3])).goalHalfway.g1.choice).toBe('keep');
  expect(mockNavigate).not.toHaveBeenCalled();
  await s.close();
 });
 test.each([['주 목표 일수 바꾸기','week'],['날짜 다시 정하기','date']])('%s saves and opens the goal edit screen',async(label,choice)=>{
  const s=await open(data([3]));
  await s.press(label);
  expect(mockRoutine.update.mock.calls[0][0](data([3])).goalHalfway.g1.choice).toBe(choice);
  expect(mockNavigate).toHaveBeenCalledWith('GoalDetail',{goalId:'g1',open:'edit'});
  await s.close();
 });
 test('BL-130: a save refused at once stays here and says why',async()=>{
  const alert=jest.spyOn(require('react-native').Alert,'alert').mockImplementation(()=>{});
  const s=await open(data([3]));
  mockRoutine.update.mockImplementationOnce(()=>{throw new Error('저장 실패');});
  await s.press('주 목표 일수 바꾸기');
  expect(alert.mock.calls[0][1]).toBe('저장 실패');
  expect(mockNavigate).not.toHaveBeenCalled();
  alert.mockRestore();
  await s.close();
 });
});
