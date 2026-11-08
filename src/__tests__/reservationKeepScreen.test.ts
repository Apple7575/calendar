// BL-70 화면: "다음 공부는 언제?"의 A안(잘 지키는 시간대 보기를 맨 위 큰 버튼으로) + 아래 예약 지킴 카드(최근 4주, 숫자 세 개).
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {emptyData} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import type {StudyReservation} from '../lib/studyReservation';

jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:jest.fn()}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text:T,View:V,Pressable}=require('react-native');
 return {
  Page:({children}:any)=>R.createElement(V,null,children),CardView:({children}:any)=>R.createElement(V,null,children),
  Copy:({children}:any)=>R.createElement(T,null,children),Notice:({children}:any)=>R.createElement(T,null,children),
  Link:({label}:any)=>R.createElement(T,null,label),
  Action:({label,secondary,onPress}:any)=>R.createElement(Pressable,{testID:'action',accessibilityLabel:label,secondary:!!secondary,onPress},R.createElement(T,null,label)),
 };
});
jest.mock('../features/routine/experience',()=>({Segments:()=>null}));
jest.mock('../features/routine/PriorityHistoryCard',()=>({PriorityHistoryCard:()=>null}));
jest.mock('../features/routine/HandwritingLog',()=>({HandwritingLog:()=>null}));
const {useRoutine}=jest.requireMock('../features/routine/RoutineProvider');
const renderer=require('react-test-renderer');
const {NextStudyScreen}=require('../features/routine/NextStudyScreen');

const MIN=60000,NOW=new Date(2026,10,9,15,0).getTime();
const t=(d:number,h:number,m=0)=>new Date(2026,10,d,h,m).getTime();
const evening=(id:string,day:number):StudyReservation=>({id,subject:'전기기사',askedAt:t(day,10),choice:'evening',answeredAt:t(day,10),at:t(day,20)});
function dataWith(rows:StudyReservation[],starts:number[]):RoutineData{
 const ask:StudyReservation={id:'now',subject:'전기기사',askedAt:NOW-MIN};
 return {...emptyData(),studyReservations:[...rows,ask],bookSessions:starts.map((s,i)=>({id:'s'+i,startedAt:new Date(s).toISOString()})) as never} as RoutineData;
}
async function render(data:RoutineData){
 useRoutine.mockReturnValue({data,update:jest.fn()});
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(NextStudyScreen,{navigation:{goBack:jest.fn()},route:{params:{id:'now'}}} as any));});
 const actions=tree.root.findAll((n:any)=>n.props.testID==='action'&&typeof n.props.onPress==='function').map((n:any)=>({label:n.props.accessibilityLabel,secondary:n.props.secondary}));
 const text=tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().filter((c:unknown)=>typeof c==='string').join('')).join(' | ');
 await renderer.act(async()=>tree.unmount());
 return {actions,text};
}

beforeAll(()=>{jest.useFakeTimers({now:NOW,doNotFake:['setTimeout','setInterval','setImmediate','clearTimeout','clearInterval','queueMicrotask','nextTick']});});
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
afterAll(()=>jest.useRealTimers());

it('저녁을 잘 지켰으면 "저녁 8시"가 맨 위 큰 버튼이고 "잘 지키는 시간" 표시, 나머지는 보조 버튼',async()=>{
 const {actions,text}=await render(dataWith([evening('e1',3),evening('e2',4),evening('e3',5)],[t(3,20),t(4,20,5),t(5,19,55)]));
 expect(actions[0]).toMatchObject({label:'저녁 8시 · 20:00 · 잘 지키는 시간',secondary:false});
 expect(actions.slice(1).every((a:any)=>a.secondary)).toBe(true);
 expect(actions.map((a:any)=>a.label)).toContain('오늘은 끝');
 expect(text).toContain('예약 지킴 · 최근 4주');
 expect(text).toContain('지킨 비율 100%');
 expect(text).toContain('잘 지키는 시간대 저녁(18~21시)');
});
it('기록이 적으면 표시도 순서 바꿈도 없고(예전 그대로), 카드는 "아직 기록이 적어요"',async()=>{
 const {actions,text}=await render(dataWith([evening('e1',3)],[t(3,20)]));
 expect(actions.map((a:any)=>a.label)).toEqual(['10분 뒤 · 15:10','30분 뒤 · 15:30','저녁 8시 · 20:00','오늘은 끝']);
 expect(actions.filter((a:any)=>!a.secondary)).toHaveLength(3);
 expect(text).not.toContain('잘 지키는 시간 ');
 expect(text).toContain('잘 지키는 시간대는 아직 기록이 적어요');
});
it('처음 묻는 사람(지난 기록 0)에게는 카드가 없다(지금 답하는 질문은 세지 않음)',async()=>{
 const {text,actions}=await render(dataWith([],[]));
 expect(text).not.toContain('예약 지킴');
 expect(actions).toHaveLength(4);
});
describe('Mason 첫인상 ②③⑤ (Felix: merge 전에 고침)',()=>{
 const kept=[evening('e1',3),evening('e2',4),evening('e3',5)],starts=[t(3,20),t(4,20,5),t(5,19,55)];
 it('② 예약한 비율 괄호는 "물어본 N번 중 M번"이다',async()=>{
  const {text}=await render(dataWith(kept,starts));
  expect(text).toContain('(물어본 3번 중 3번)');
 });
 it('⑤ 지킨 비율 괄호에는 숫자만 있고, 기준 설명은 자기 줄이다(390폭에서 "시/작"으로 끊기지 않게)',async()=>{
  const {text}=await render(dataWith(kept,starts));
  expect(text).toContain('(3번 중 3번)');
  expect(text.split(' | ').map((s:string)=>s.trim())).toContain('예약 10분 전~30분 뒤 시작');
 });
 it('③ 물었지만 예약을 고른 적이 없으면(모두 "오늘은 끝") 카드가 없다',async()=>{
  const none:StudyReservation={id:'n1',subject:'전기기사',askedAt:t(3,10),choice:'none',answeredAt:t(3,10)};
  const {text}=await render(dataWith([none],[]));
  expect(text).not.toContain('예약 지킴');
 });
 it('③ 고른 예약이 아직 시간이 안 지났을 뿐이면(결정된 것 0건) 카드가 없다',async()=>{
  const waiting:StudyReservation={id:'p1',subject:'전기기사',askedAt:t(9,10),choice:'evening',answeredAt:t(9,10),at:t(9,20)};
  const {text}=await render(dataWith([waiting],[]));
  expect(text).not.toContain('예약 지킴');
 });
 it('③ 결정된 예약이 하나라도 있으면 지키지 못했어도 카드가 있다',async()=>{
  const {text}=await render(dataWith([evening('e1',3)],[]));
  expect(text).toContain('예약 지킴 · 최근 4주');
  expect(text).toContain('지킨 비율 0%');
 });
});

describe('공부 기록 화면에도 같은 카드(Felix A안, 예시 모드에서 보이는 곳)',()=>{
 const {StudyLogScreen}=require('../features/routine/StudyLogScreen');
 it('집중 탭에 예약 지킴 카드가 있고, 추천 버튼은 없다(그건 다음 공부 화면에서만)',async()=>{
  useRoutine.mockReturnValue({data:dataWith([evening('e1',3),evening('e2',4),evening('e3',5)],[t(3,20),t(4,20,5),t(5,19,55)])});
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(React.createElement(StudyLogScreen,{route:{params:{}}} as any));});
  const text=tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().filter((c:unknown)=>typeof c==='string').join('')).join(' | ');
  expect(text).toContain('예약 지킴 · 최근 4주');
  expect(text).toContain('잘 지키는 시간대 저녁(18~21시)');
  expect(tree.root.findAll((n:any)=>n.props.testID==='action')).toHaveLength(0);
  await renderer.act(async()=>tree.unmount());
 });
 it('예시 기록 모드 데이터로도 카드가 보인다',async()=>{
  const {showcaseData}=require('../lib/showcase');
  useRoutine.mockReturnValue({data:showcaseData(new Date(NOW))});
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(React.createElement(StudyLogScreen,{route:{params:{}}} as any));});
  const text=tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().filter((c:unknown)=>typeof c==='string').join('')).join(' | ');
  expect(text).toContain('잘 지키는 시간대 저녁(18~21시)');
  await renderer.act(async()=>tree.unmount());
 });
});
