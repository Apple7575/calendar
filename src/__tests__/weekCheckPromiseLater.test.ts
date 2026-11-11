// BL-82: the weekly check's missed-promise row and the one-time "30 minutes later" card.
import React from 'react';
import {Text,Pressable} from 'react-native';
import {emptyData,type RoutineData} from '../lib/routineModel';
import {warmRender,WARM_TIMEOUT} from './warmRender';

const mockRoutine:{data:RoutineData;update:jest.Mock}={data:emptyData(),update:jest.fn(async()=>{})};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:mockRoutine.data,dayKey:'2026-11-09',ready:true,error:null,update:mockRoutine.update})}));
jest.mock('../features/routine/Celebration',()=>({celebrate:()=>{}}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({isDark:false,colors:{primary:'#3E6A2A'}})}));
jest.mock('../lib/weeklyTrends',()=>({clockLabel:()=>'',weekTrends:()=>({studyDays4w:[1,2,3,4],firstStartMedian:null,firstStartDays:0,savedKnownDays:0,savedTenDays:0})}));
jest.mock('../lib/weeklyReview',()=>({RULE_OPTIONS:[],ruleLabel:()=>'',weeklyReviews:()=>({}),wonLabel:(n:number)=>`${n}원`,weeklySummary:()=>({empty:false,studySeconds:0,studyDays:1,earnedMinutes:0,earnedWon:0,penaltyMinutes:0,penaltyWon:0,emergencies:[],interestWon:0,stake:null})}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Pressable:P,Text:T,View:V}=require('react-native');const box=({children}:{children?:React.ReactNode})=>R.createElement(V,null,children);
 return {Page:({children}:{children?:React.ReactNode})=>R.createElement(V,null,children),CardView:box,Notice:({children}:{children?:React.ReactNode})=>R.createElement(T,null,children),LoadingState:()=>null,Field:()=>null,u:{between:{}},
  Copy:({children}:{children?:React.ReactNode})=>R.createElement(T,null,children),Icon:()=>null,Link:()=>null,
  Action:({label,onPress}:{label:string;onPress:()=>void})=>R.createElement(P,{onPress,accessibilityLabel:label},R.createElement(T,null,label)),Choice:()=>null};});
const renderer=require('react-test-renderer');
const nav={canGoBack:()=>true,goBack:()=>{},navigate:()=>{}};
beforeAll(()=>{const {WeekCheckScreen}=require('../features/routine/WeekCheckScreen');return warmRender(()=>React.createElement(WeekCheckScreen,{navigation:nav,route:{}}));},WARM_TIMEOUT);
void Pressable;

const missed=(day:string)=>({startAt:'08:30',setAt:'x',outcome:{status:'missed',at:'x',day,minutes:10,won:0}});
const week=(reasons:Record<string,string>,extra:object={})=>({...emptyData(),dayPromises:{'2026-11-03':missed('2026-11-03'),'2026-11-05':missed('2026-11-05')},promiseReasons:Object.fromEntries(Object.entries(reasons).map(([k,r])=>[k,{reason:r,at:`${k}T13:00:00.000Z`}])),...extra}) as unknown as RoutineData;
const twoOversleeps={'2026-11-03':'oversleep','2026-11-05':'oversleep'};

async function open(data:RoutineData){
 mockRoutine.data=data;mockRoutine.update=jest.fn(async()=>{});
 const {WeekCheckScreen}=require('../features/routine/WeekCheckScreen');let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(WeekCheckScreen,{navigation:nav,route:{}}))});
 const texts=()=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
 const press=async(label:string)=>{const n=tree.root.findAll((x:any)=>x.props.accessibilityLabel===label&&x.props.onPress)[0];await renderer.act(async()=>n.props.onPress());};
 return {tree,texts,press,close:()=>renderer.act(async()=>tree.unmount())};
}

test('two oversleeps: the row, the card, and "later" saves for last week',async()=>{
 const s=await open(week(twoOversleeps));
 expect(s.texts()).toEqual(expect.arrayContaining(['놓친 약속','2번 · 늦잠 2번','늦잠으로 2번 놓쳤어요','30분 늦추기','그대로 두기']));
 await s.press('30분 늦추기');
 const saved=mockRoutine.update.mock.calls[0][0](week(twoOversleeps));
 expect(saved.promiseLater['2026-11-02'].choice).toBe('later');
 await s.close();
});

test('answered "later": a success line instead of the card',async()=>{
 const s=await open(week(twoOversleeps,{promiseLater:{'2026-11-02':{choice:'later',at:'x'}}}));
 expect(s.texts()).toContain('다음 주 밤 돌아보기에 미리 골라 둘 시각을 30분 늦췄어요.');
 expect(s.texts()).not.toContain('30분 늦추기');
 await s.close();
});

test('answered "keep": the card is gone and not asked again',async()=>{
 const s=await open(week(twoOversleeps,{promiseLater:{'2026-11-02':{choice:'keep',at:'x'}}}));
 expect(s.texts()).not.toContain('30분 늦추기');
 expect(s.texts()).not.toContain('다음 주 밤 돌아보기에 미리 골라 둘 시각을 30분 늦췄어요.');
 await s.close();
});

test('actual pending update reveals a task notice, then failure clears it and allows retry',async()=>{
 const s=await open(week(twoOversleeps));
 jest.useFakeTimers();
 let fail!:(error:Error)=>void;
 mockRoutine.update.mockImplementation(()=>new Promise<void>((_resolve,reject)=>{fail=reject;}));
 try{
  await s.press('30분 늦추기');
  await renderer.act(async()=>jest.advanceTimersByTime(199));
  expect(s.texts()).not.toContain('다음 주 약속 시각을 저장하고 있어요');
  await renderer.act(async()=>jest.advanceTimersByTime(1));
  expect(s.texts()).toContain('다음 주 약속 시각을 저장하고 있어요');
  await renderer.act(async()=>{fail(new Error('검수용 저장 실패'));});
  expect(s.texts()).not.toContain('다음 주 약속 시각을 저장하고 있어요');
  expect(s.texts()).toContain('검수용 저장 실패');
  mockRoutine.update.mockResolvedValue(undefined);
  await s.press('그대로 두기');
  expect(mockRoutine.update).toHaveBeenCalledTimes(2);
  expect(s.texts()).not.toContain('다음 주 약속 시각을 저장하고 있어요');
 }finally{
  // Native renderer also schedules animation timers; leaf-owned cleanup is covered separately.
  try{await s.close();}finally{jest.clearAllTimers();jest.useRealTimers();}
 }
});

test('no reasons chosen: the count only and no card; no missed promise: no row',async()=>{
 const s=await open(week({}));
 expect(s.texts()).toContain('2번');
 expect(s.texts()).not.toContain('30분 늦추기');
 await s.close();
 const none=await open(emptyData());
 expect(none.texts()).not.toContain('놓친 약속');
 await none.close();
});
