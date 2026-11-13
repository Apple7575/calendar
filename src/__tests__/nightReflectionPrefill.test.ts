// BL-29: 밤 돌아보기의 내일 약속 칸이 평소 시작 시각으로 미리 골라지고, 바꿀 수 있고, 저장은 예전 약속 그대로다.
import React from 'react';
import {Text,Pressable} from 'react-native';
import {emptyData,type RoutineData} from '../lib/routineModel';
import {warmRender,WARM_TIMEOUT} from './warmRender';

const mockRoutine:{data:RoutineData;update:jest.Mock;ready:boolean}={data:emptyData(),update:jest.fn(async()=>{}),ready:true};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:mockRoutine.data,dayKey:'2026-11-06',ready:mockRoutine.ready,error:null,update:mockRoutine.update,updateNow:mockRoutine.update,native:null,now:new Date(2026,10,6,21)})}));
jest.mock('../features/routine/Celebration',()=>({celebrate:()=>{}}));
jest.mock('../features/routine/StartTimeMap',()=>({StartTimeMap:()=>null}));
jest.mock('../features/routine/DeskPhoto',()=>({DeskPhotoNightCard:()=>null}));
// 종이 루틴 카드(사진·AsyncStorage)는 자기 테스트가 있다. 여기서는 약속 칸만 본다.
jest.mock('../features/paperRoutine/PaperRoutineCard',()=>({PaperRoutineCard:()=>null}));
jest.mock('../lib/dailyTimeline',()=>({dailyTimeline:()=>({totals:{studySeconds:0,playSeconds:null,earnedMinutes:0}}),durationLabel:()=>'0분'}));
jest.mock('../features/routine/experience',()=>{const R=require('react'),{Pressable:P,Text:T,View:V}=require('react-native');return {Segments:({items,onChange}:{items:{id:string;label:string}[];onChange:(v:string)=>void})=>R.createElement(V,null,items.map((i:{id:string;label:string})=>R.createElement(P,{key:i.id,onPress:()=>onChange(i.id),accessibilityLabel:i.label},R.createElement(T,null,i.label))))};});
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Pressable:P,Text:T,View:V}=require('react-native');const box=({children}:{children?:React.ReactNode})=>R.createElement(V,null,children);
 return {Page:({children,footer}:{children?:React.ReactNode;footer?:React.ReactNode})=>R.createElement(V,null,children,footer),CardView:box,Notice:box,LoadingState:()=>null,Progress:()=>null,u:{between:{}},
  Copy:({children}:{children?:React.ReactNode})=>R.createElement(T,null,children),Link:({label,onPress}:{label:string;onPress:()=>void})=>R.createElement(P,{onPress,accessibilityLabel:label},R.createElement(T,null,label)),
  Action:({label,onPress,disabled}:{label:string;onPress:()=>void;disabled?:boolean})=>R.createElement(P,{onPress,disabled,accessibilityLabel:'action'},R.createElement(T,null,label)),
  Choice:({label,onPress,selected}:{label:string;onPress:()=>void;selected?:boolean})=>R.createElement(P,{onPress,accessibilityLabel:label,accessibilityState:{selected}},R.createElement(T,null,label))};});
const renderer=require('react-test-renderer');
beforeAll(()=>{const {NightReflectionScreen}=require('../features/routine/NightReflectionScreen');return warmRender(()=>React.createElement(NightReflectionScreen,{navigation:{canGoBack:()=>true,goBack:()=>{},navigate:()=>{}},route:{}}));},WARM_TIMEOUT);

const at=(day:string,h:number,m=0)=>{const [y,mo,d]=day.split('-').map(Number);return new Date(y,mo-1,d,h,m).toISOString();};
// 내일 = 2026-11-07(토). 지난 토요일 3번: 8:00, 9:10, 9:20 → 가운데 9:10 → 9:15
const sessions=['2026-10-17','2026-10-24','2026-10-31'].map((d,i)=>({id:'s'+i,subject:'일본어',startedAt:at(d,[8,9,9][i],[0,10,20][i]),completedAt:at(d,10),seconds:1500,note:'',next:''}));
const nav={canGoBack:()=>true,goBack:()=>{},navigate:()=>{}};
async function open(data:RoutineData){
 mockRoutine.data=data;mockRoutine.update=jest.fn(async()=>{});
 const {NightReflectionScreen}=require('../features/routine/NightReflectionScreen');let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(NightReflectionScreen,{navigation:nav,route:{}}))});
 const texts=()=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
 const press=async(label:string)=>{const n=tree.root.findAll((x:any)=>x.props.accessibilityLabel===label&&x.props.onPress)[0];await renderer.act(async()=>n.props.onPress());};
 return {tree,texts,press};
}

test('prefilled with the usual time, one plain line, and the button says so',async()=>{
 const s=await open({...emptyData(),bookSessions:sessions});
 expect(s.texts()).toContain('평소 시각에 맞춰 9:15로 골라 뒀어요. 바꿔도 돼요.');
 expect(s.texts()).toContain('이 시각으로 약속 · 내일 9:15');
 await s.press('action');
 expect(mockRoutine.update).toHaveBeenCalledTimes(1);
 const clock=jest.spyOn(Date,'now').mockReturnValue(new Date(2026,10,6,21).getTime());
 let saved:any;try{saved=mockRoutine.update.mock.calls[0][0]({...emptyData(),bookSessions:sessions});}finally{clock.mockRestore();}
 expect(saved.dayPromises['2026-11-07'].startAt).toBe('09:15');
 await renderer.act(async()=>s.tree.unmount());
});

test('the lead can change it; the button then reads as a normal promise',async()=>{
 const s=await open({...emptyData(),bookSessions:sessions});
 await s.press('오전 7시');
 expect(s.texts()).toContain('내일 7:15에 시작하기');
 await s.press('30분');
 expect(s.texts()).toContain('내일 7:30에 시작하기');
 await renderer.act(async()=>s.tree.unmount());
});

test("last week's 'later' answer moves the prefilled time; the lead can still pick another",async()=>{
 const s=await open({...emptyData(),bookSessions:sessions,promiseLater:{'2026-10-26':{choice:'later',at:'x'}}});
 expect(s.texts()).toContain('지난주에 고른 대로 30분 늦춰 9:45로 골라 뒀어요. 바꿔도 돼요.');
 expect(s.texts()).toContain('이 시각으로 약속 · 내일 9:45');
 await s.press('오전 7시');
 expect(s.texts()).toContain('내일 7:45에 시작하기');
 await renderer.act(async()=>s.tree.unmount());
});

describe('BL-82 reason chips',()=>{
 const missedToday=(extra:object={})=>({...emptyData(),dayPromises:{'2026-11-06':{startAt:'08:30',setAt:'x',outcome:{status:'missed',at:'x',day:'2026-11-06',minutes:10,won:1000}}},...extra}) as unknown as RoutineData;
 test('shown only on a missed day, in the order from the design',async()=>{
  const s=await open(missedToday());
  const labels=['늦잠','피곤','잊음','다른 일정','그냥'],all=s.texts();
  expect(all).toContain('어떤 이유였나요? (선택)');
  expect(labels.map(l=>all.indexOf(l))).toEqual([...labels.map(l=>all.indexOf(l))].sort((a,b)=>a-b));
  await renderer.act(async()=>s.tree.unmount());
  const none=await open(emptyData());
  expect(none.texts()).not.toContain('어떤 이유였나요? (선택)');
  await renderer.act(async()=>none.tree.unmount());
 });
 test('tapping saves the reason; tapping the chosen one clears it; no thank-you line',async()=>{
  const s=await open(missedToday());
  await s.press('늦잠');
  const saved=mockRoutine.update.mock.calls[0][0](missedToday());
  expect(saved.promiseReasons['2026-11-06'].reason).toBe('oversleep');
  expect(mockRoutine.update.mock.calls[0][0](saved).promiseReasons).toBeUndefined();
  expect(s.texts().some((t:string)=>t.includes('고마워요'))).toBe(false);
  await renderer.act(async()=>s.tree.unmount());
 });
});

test('too few starts: nothing is picked, as before',async()=>{
 const s=await open({...emptyData(),bookSessions:sessions.slice(0,1)});
 expect(s.texts()).toContain('내일 시작 시각을 골라 주세요');
 expect(s.texts().some((t:string)=>t.startsWith('평소 시각에'))).toBe(false);
 await renderer.act(async()=>s.tree.unmount());
});
