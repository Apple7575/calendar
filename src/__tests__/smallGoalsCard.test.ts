// BL-131: the small-goal card draws each state, adds one, finishes one, and only adds while the big goal is active.
import React from 'react';
import {Text} from 'react-native';
import {addSmallGoal,readSmallGoals,settleSmallGoals} from '../lib/smallGoals';
import {emptyData,earned,getDay,type RoutineData} from '../lib/routineModel';
import {readGoals,saveGoal} from '../lib/routineGoals';

const NOW=new Date(2026,10,10,12).getTime(),DAY='2026-11-10';
let mockFontScale=1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions',()=>({__esModule:true,default:()=>({width:390,height:844,scale:3,fontScale:mockFontScale})}));
const mockRoutine:{data:RoutineData;update:(fn:(d:RoutineData)=>RoutineData)=>Promise<void>}={data:emptyData(),update:async()=>{}};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:mockRoutine.data,dayKey:'2026-11-10',update:mockRoutine.update,now:new Date(2026,10,10,12)})}));
jest.mock('../features/routine/SmallGoalDueInput',()=>({SmallGoalDueInput:()=>null}));
jest.mock('../lib/haptics',()=>({tapSuccess:()=>{}}));
jest.mock('../features/routine/motion',()=>{const R=require('react'),{Text:T}=require('react-native');return {CountUp:({value,prefix,suffix}:{value:number;prefix:string;suffix:string})=>R.createElement(T,{testID:'count-up'},`${prefix}${value}${suffix}`)};});
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Pressable:P,Text:T,View:V}=require('react-native');const box=({children}:{children?:React.ReactNode})=>R.createElement(V,null,children);
 return {CardView:box,Notice:({children}:{children?:React.ReactNode})=>R.createElement(T,null,children),Progress:()=>null,Icon:()=>null,
  Copy:({children}:{children?:React.ReactNode})=>R.createElement(T,null,children),
  Link:({label,onPress}:{label:string;onPress:()=>void})=>R.createElement(P,{onPress,accessibilityLabel:label},R.createElement(T,null,label)),
  Action:({label,accessibilityLabel,onPress,disabled}:{label:string;accessibilityLabel?:string;onPress:()=>void;disabled?:boolean})=>R.createElement(P,{onPress,disabled,accessibilityLabel:accessibilityLabel??label},R.createElement(T,null,label)),
  Field:({label,value,onChangeText,error}:{label:string;value:string;onChangeText:(v:string)=>void;error?:string})=>R.createElement(V,{testID:'field',label,value,onChangeText},error?R.createElement(T,null,error):null)};});
const renderer=require('react-test-renderer');

function setup(dues:number[]=[]){
 const start=saveGoal(emptyData(),{title:'일본어 책',why:'',dueDate:'',weeklyTargetDays:3},undefined,new Date(2026,10,1));
 const goal=readGoals(start).goals[0];
 const data=dues.reduce((s,due,i)=>addSmallGoal(s,goal.id,{title:`할 일 ${i+1}`,dueAt:new Date(due).toISOString()},NOW-86400000+i),start);
 return {data,goal};
}
async function open(data:RoutineData,goal:ReturnType<typeof setup>['goal']){
 mockRoutine.data=data;
 mockRoutine.update=async fn=>{mockRoutine.data=fn(mockRoutine.data);};
 const {SmallGoalsCard}=require('../features/routine/SmallGoalsCard');let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(SmallGoalsCard,{goal}))});
 const texts=()=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
 const press=async(label:string)=>{const n=tree.root.findAll((x:any)=>x.props.accessibilityLabel===label&&x.props.onPress)[0];await renderer.act(async()=>n.props.onPress());};
 return {tree,texts,press};
}

jest.setTimeout(30000);
beforeEach(()=>{jest.spyOn(Date,'now').mockReturnValue(NOW);});
afterEach(()=>{jest.restoreAllMocks();});
test('with none yet the form is open, and an empty name is said at the field',async()=>{
 const {data,goal}=setup(),s=await open(data,goal);
 expect(s.texts()).toContain('이번 주 면제권 1장');
 await s.press('추가');
 expect(s.texts()).toContain('작은 목표 이름을 적어 주세요.');
 expect(readSmallGoals(mockRoutine.data)).toHaveLength(0);
});
test('adds what was typed, with the default deadline',async()=>{
 const {data,goal}=setup(),s=await open(data,goal);
 await renderer.act(async()=>s.tree.root.findAll((x:any)=>x.props.testID==='field')[0].props.onChangeText('5쪽 읽기'));
 await s.press('추가');
 expect(readSmallGoals(mockRoutine.data).map(r=>r.title)).toEqual(['5쪽 읽기']);
});
test('shows each row with its line, and finishing pays into the day',async()=>{
 const {data,goal}=setup([NOW+3600000,NOW+3*86400000]),s=await open(data,goal);
 expect(s.texts()).toEqual(expect.arrayContaining(['완료 0/2','할 일 1','1시간 남음']));
 await s.press('할 일 1 완료');
 expect(earned(getDay(mockRoutine.data,DAY))).toBe(5);
 expect(readSmallGoals(mockRoutine.data)[0].rewardMinutes).toBe(5);
 expect(s.tree.root.findAll((x:any)=>x.props.testID==='count-up').length).toBeGreaterThan(0);
 expect(s.texts()).not.toContain('기한 안에 끝냈어요. +5분 받았어요');
 const again=await open(mockRoutine.data,goal);
 expect(again.tree.root.findAll((x:any)=>x.props.testID==='count-up')).toHaveLength(0);
 expect(again.texts()).toContain('기한 안에 끝냈어요. +5분 받았어요');
});
test('a row made just now warns first, then records without paying or counting up',async()=>{
 const {data,goal}=setup();
 const fresh=addSmallGoal(data,goal.id,{title:'방금 만든 일',dueAt:new Date(NOW+3600000).toISOString()},NOW-600000),s=await open(fresh,goal);
 expect(s.texts()).toContain('만든 지 30분이 지난 뒤 완료하면 +5분이에요');
 await s.press('방금 만든 일 완료');
 expect(readSmallGoals(mockRoutine.data)[0].doneAt).toBeTruthy();
 expect(earned(getDay(mockRoutine.data,DAY))).toBe(0);
 expect(s.tree.root.findAll((x:any)=>x.props.testID==='count-up')).toHaveLength(0);
 const again=await open(mockRoutine.data,goal);
 expect(again.texts()).toContain('기한 안에 끝냈어요. 만든 지 30분이 안 돼 시간 보상은 없어요');
 expect(again.texts()).not.toContain('만든 지 30분이 지난 뒤 완료하면 +5분이에요');
});
test('a missed row offers a late finish that pays nothing and counts nothing up',async()=>{
 const {data,goal}=setup([NOW-7200000,NOW-3600000]);
 const settled=settleSmallGoals(data,NOW),s=await open(settled,goal);
 expect(s.texts()).toEqual(expect.arrayContaining(['면제권을 썼어요 · 시간은 그대로예요','놓침 · 내일 이후 앱을 열면 최대 5분 줄어요','이번 주 면제권 0장']));
 await s.press('할 일 2 완료');
 expect(earned(getDay(mockRoutine.data,DAY))).toBe(0);
 expect(readSmallGoals(mockRoutine.data)[1].doneAt).toBeTruthy();
 expect(s.tree.root.findAll((x:any)=>x.props.testID==='count-up')).toHaveLength(0);
});
test('at large text the finish button drops below the row text',async()=>{
 const {data,goal}=setup([NOW+3600000]);
 const direction=async()=>{const s=await open(data,goal);return s.tree.root.findAll((x:any)=>x.type==='View'&&x.props.style?.flexDirection&&x.props.style?.gap===12&&x.props.style?.alignItems!==undefined).map((x:any)=>x.props.style.flexDirection);};
 mockFontScale=1;
 expect(await direction()).toContain('row');
 mockFontScale=1.5;
 const large=await direction();
 mockFontScale=1;
 expect(large).toContain('column');
});
test('deleting an open one warns that the deadline still counts',async()=>{
 const {data,goal}=setup([NOW+3600000]),s=await open(data,goal);
 await s.press('할 일 1, 1시간 남음');
 await s.press('지우기');
 expect(s.texts()).toContain('지워도 마감이 지나면 놓친 것으로 계산해요.');
});
test('a finished big goal with none draws nothing, and with some offers no add',async()=>{
 const none=setup(),a=await open(none.data,{...none.goal,completedAt:new Date(NOW).toISOString()});
 expect(a.tree.toJSON()).toBeNull();
 const some=setup([NOW+3600000]),b=await open(some.data,{...some.goal,completedAt:new Date(NOW).toISOString()});
 expect(b.texts()).toContain('할 일 1');
 expect(b.texts()).not.toContain('작은 목표 추가');
});
