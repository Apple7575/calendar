// BL-89 (#63): 새벽 4시 뒤 처음 열 때 어제 숫자를 기록과 맞춰 본다. 안 맞으면 이상해요 목록에 숫자만 한 줄. 돈·보상은 읽기만.
import React from 'react';
import {emptyData,getDay,type Day,type RoutineData} from '../lib/routineModel';
import {PROPOSED_MONEY_RATES,reconcileMoneyRewards,startMoneyRewards} from '../lib/moneyRewards';
import {loadInbox} from '../lib/strangeInbox';
import {reconcileDay,reconcileNote,reconcileStatusLine,loadReconcileStatus,runNightReconcile} from '../lib/nightReconcile';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const AsyncStorage=require('@react-native-async-storage/async-storage');
const mockRoutine:{ready:boolean;accountId?:string;dayKey:string;data:RoutineData}={ready:false,accountId:'me',dayKey:'2026-11-09',data:emptyData()};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const renderer=require('react-test-renderer');

const KEY='2026-11-08',NOW=new Date(2026,10,9,5,0);
const session=(seconds:number)=>({id:'b'+seconds,subject:'전기기사',seconds,startedAt:new Date(2026,10,8,20,0).toISOString(),completedAt:new Date(2026,10,8,20,30).toISOString(),note:''});
function dayData(paid:Partial<ReturnType<typeof getDay>['paid']>,sessions:ReturnType<typeof session>[]=[]):RoutineData{
 const base=emptyData(),day=getDay(base,KEY);
 return {...base,days:{...base.days,[KEY]:{...day,paid:{...day.paid,...paid}}},bookSessions:sessions as never};
}
/** 진짜 돈 함수로 만든 지갑: 아침 전체(500+500원). */
function paidWallet(){
 const start=startMoneyRewards(emptyData(),KEY,'w1',PROPOSED_MONEY_RATES,new Date(2026,10,8,6,0));
 const day=getDay(start,KEY),after={...start,days:{...start.days,[KEY]:{...day,paid:{...day.paid,morning:10}}}};
 return reconcileMoneyRewards(start,after,KEY,new Date(2026,10,8,7,0));
}

beforeEach(async()=>{await AsyncStorage.clear();});

describe('맞춰 보기',()=>{
 it('공부·시간·연속·돈이 다 맞는 날은 아무것도 없다',()=>{
  const wallet=paidWallet();
  expect(reconcileDay({...wallet,bookSessions:[session(137)] as never},KEY,NOW)).toEqual([]);
 });
 it('여러 기록이 섞인 예시 데이터의 지난 7일에도 잘못 울리지 않는다',()=>{
  const {showcaseData}=require('../lib/showcase');
  const sample=showcaseData(NOW);
  const days=[1,2,3,4,5,6,7].map(n=>`2026-11-0${9-n}`);
  expect(days.flatMap(key=>reconcileDay(sample,key,NOW).map(m=>({key,...m})))).toEqual([]);
 });
 it('오늘 탭이 쓰는 공부 판정이 기록과 갈라지면 잡는다(BL-104: 친구 말풍선·아이콘이 읽는 값)',()=>{
  expect(reconcileDay(dayData({},[session(137)]),KEY,NOW,{studied:()=>false})).toEqual([{id:'tabStudy',records:1,shown:0}]);
 });
 it('오늘 탭 시간 숫자가 모은 시간과 갈라지면 잡는다',()=>{
  expect(reconcileDay(dayData({morning:10}),KEY,NOW,{tabEarned:()=>7})).toEqual([{id:'tabTime',records:10,shown:7}]);
 });
 it('오늘 탭의 진짜 계산은 기록과 같다: 공부 기록 있는 날·보상 받은 날에 울리지 않는다',()=>{
  expect(reconcileDay(dayData({morning:10,gym:30},[session(137)]),KEY,NOW).map(m=>m.id)).not.toEqual(expect.arrayContaining(['tabStudy','tabTime']));
 });
 it('아무 기록 없는 날도 아무것도 없다',()=>{
  expect(reconcileDay(emptyData(),KEY,NOW)).toEqual([]);
 });
 it('화면 쪽 공부 계산이 기록과 갈라지면 잡는다(두 쪽이 같은 기록을 읽어서, 갈라졌을 때만 울린다)',()=>{
  expect(reconcileDay(dayData({},[session(137)]),KEY,NOW,{timelineSeconds:()=>0})).toEqual([{id:'study',records:2,shown:0}]);
 });
 it('지난 사고(11/8 제보): 시간 보관함 목록 합이 모은 시간과 다르면 잡는다',()=>{
  expect(reconcileDay(dayData({morning:10}),KEY,NOW,{rows:()=>[['아침 루틴',4]]})).toEqual([{id:'wallet',records:10,shown:4}]);
 });
 it('목록의 빼기 줄(벌점)은 합에 넣지 않는다',()=>{
  expect(reconcileDay(dayData({morning:10}),KEY,NOW,{rows:()=>[['아침 루틴',10],['오늘 벌점',-5]]})).toEqual([]);
 });
 it('보상을 받은 날인데 연속 실천에 안 세면 잡는다',()=>{
  expect(reconcileDay(dayData({gym:30}),KEY,NOW,{completedDays:()=>[]})).toEqual([{id:'streak',records:1,shown:0}]);
 });
 it('새 단어 보상만 받은 날은 연속 실천 기준이 달라서 안 세도 울리지 않는다(Theo 재현)',()=>{
  const data=dayData({words:5}),day=getDay(data,KEY);
  const withRewards={...data,days:{...data.days,[KEY]:{...day,wordRewards:{rounds:1}}}} as unknown as RoutineData;
  expect(reconcileDay(withRewards,KEY,NOW,{completedDays:()=>[]})).toEqual([]);
 });
 it('옛날 형식 날(wordRewards 없음)은 단어 보상도 연속 실천과 같은 기준이라 안 세면 잡는다',()=>{
  expect(reconcileDay(dayData({words:20}),KEY,NOW,{completedDays:()=>[]})).toEqual([{id:'streak',records:1,shown:0}]);
 });
 it('보상이 없는 날을 연속 실천에 안 세는 건 정상이다',()=>{
  expect(reconcileDay(dayData({}),KEY,NOW,{completedDays:()=>[]})).toEqual([]);
 });
 it('돈 장부에서 그날 보상 줄이 사라지면 잡는다',()=>{
  const wallet=paidWallet();
  const broken={...wallet,money:{...wallet.money!,entries:[]}};
  expect(reconcileDay(broken,KEY,NOW).map(m=>m.id)).toEqual(['money']);
 });
 it('지갑을 켜기 전에 이미 한 일은(0원 기준선) 어긋남이 아니다',()=>{
  const base=dayData({morning:10});
  expect(reconcileDay(startMoneyRewards(base,KEY,'w1',PROPOSED_MONEY_RATES,new Date(2026,10,8,9,0)),KEY,NOW)).toEqual([]);
 });
});

describe('한 줄',()=>{
 it('숫자만 담고 140자 안의 한 줄이다. 돈은 금액을 쓰지 않는다',()=>{
  const note=reconcileNote(KEY,[{id:'study',records:2,shown:0},{id:'wallet',records:10,shown:4},{id:'streak',records:1,shown:0},{id:'money',records:1000,shown:0},{id:'tabStudy',records:1,shown:0},{id:'tabTime',records:10,shown:7}]);
  expect(note).toContain('공부 기록 2분, 화면 0분');
  expect(note).toContain('합계 10분, 목록 4분');
  expect(note).toContain('오늘 탭');
  expect(note).not.toContain('1000');
  expect(note).not.toContain('\n');
  expect([...note].length).toBeLessThanOrEqual(140);
 });
});

describe('언제 도는가',()=>{
 const broken=()=>dayData({morning:10});
 const deps={rows:(day:Day):readonly (readonly [string,number])[]=>day.paid.morning?[['아침 루틴',4]]:[]};
 it('어긋나면 목록에 한 줄 남기고, 같은 날 다시 열면 또 남기지 않는다',async()=>{
  await expect(runNightReconcile(broken(),NOW,deps)).resolves.toBe(true);
  await expect(runNightReconcile(broken(),new Date(2026,10,9,9,0),deps)).resolves.toBe(false);
  const list=await loadInbox();
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({id:'reconcile:2026-11-08',state:'local',where:'reconcile'});
  expect(list[0].note).toContain('합계 10분, 목록 4분');
 });
 it('새벽 3시는 아직 그 전날이라 그저께를 본다',async()=>{
  await runNightReconcile(broken(),new Date(2026,10,9,3,0),deps);
  expect(await loadInbox()).toEqual([]);
 });
 it('다 맞으면 목록에 남기지 않고, 그날은 다시 보지 않는다',async()=>{
  const rows=jest.fn(()=>[['아침 루틴',10]] as const);
  await runNightReconcile(broken(),NOW,{rows});
  await runNightReconcile(broken(),NOW,{rows});
  expect(await loadInbox()).toEqual([]);
  expect(rows).toHaveBeenCalledTimes(1);
 });
 it('맞춰 보다 오류가 나도 앱을 멈추지 않고, 표시하지 않아 다음에 다시 본다',async()=>{
  await expect(runNightReconcile(broken(),NOW,{rows:()=>{throw new Error('x');}})).resolves.toBe(false);
  await expect(runNightReconcile(broken(),NOW,deps)).resolves.toBe(true);
 });
 it('기록을 다 불러오기 전이나 로그인 전에는 돌지 않고, 불러온 뒤에 돈다',async()=>{
  const {NightReconcile}=require('../features/routine/NightReconcile');
  const wallet=paidWallet();
  const realNow=jest.spyOn(Date,'now').mockReturnValue(NOW.getTime());
  jest.useFakeTimers({now:NOW,doNotFake:['setTimeout','setInterval','setImmediate','clearTimeout','clearInterval','queueMicrotask','nextTick']});
  try{
   Object.assign(mockRoutine,{ready:false,accountId:'me',data:{...wallet,money:{...wallet.money!,entries:[]}}});
   let tree:any;
   (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
   await renderer.act(async()=>{tree=renderer.create(React.createElement(NightReconcile));});
   expect(await loadInbox()).toEqual([]);
   Object.assign(mockRoutine,{ready:true,accountId:undefined});
   await renderer.act(async()=>{tree.update(React.createElement(NightReconcile));});
   expect(await loadInbox()).toEqual([]);
   Object.assign(mockRoutine,{accountId:'me'});
   await renderer.act(async()=>{tree.update(React.createElement(NightReconcile));});
   expect((await loadInbox()).map(e=>e.id)).toEqual(['reconcile:2026-11-08']);
   await renderer.act(async()=>tree.unmount());
  }finally{jest.useRealTimers();realNow.mockRestore();}
 });
 it('돈·보상 기록은 바꾸지 않는다',async()=>{
  const data=paidWallet(),before=JSON.stringify(data);
  await runNightReconcile(data,NOW,deps);
  expect(JSON.stringify(data)).toBe(before);
 });
});

describe('마지막 검사 시각·오류 횟수(BL-104)',()=>{
 const deps={rows:()=>[['아침 루틴',10]] as const};
 it('아직 안 돈 기기는 "아직 검사 전"이라고 한다',async()=>{
  expect(await loadReconcileStatus()).toEqual({at:null,errors:0});
  expect(reconcileStatusLine({at:null,errors:0},NOW)).toBe('숫자 맞춰 보기: 아직 검사 전이에요 · 오류 0번');
 });
 it('맞춰 본 시각을 남기고, 어긋나도 맞아도 같다. 같은 날 다시 열면 시각을 바꾸지 않는다',async()=>{
  await runNightReconcile(dayData({morning:10}),NOW,deps);
  await runNightReconcile(dayData({morning:10}),new Date(2026,10,9,9,0),deps);
  expect(await loadReconcileStatus()).toEqual({at:NOW.getTime(),errors:0});
  expect(reconcileStatusLine({at:NOW.getTime(),errors:0},new Date(2026,10,9,9,0))).toBe('숫자 맞춰 보기: 마지막 검사 오늘 05:00 · 오류 0번');
 });
 it('검사가 오류로 끝날 때마다 횟수가 늘고, 그래도 앱은 멈추지 않는다',async()=>{
  const boom={rows:()=>{throw new Error('x');}};
  await expect(runNightReconcile(dayData({morning:10}),NOW,boom)).resolves.toBe(false);
  await expect(runNightReconcile(dayData({morning:10}),NOW,boom)).resolves.toBe(false);
  expect(await loadReconcileStatus()).toEqual({at:null,errors:2});
  await runNightReconcile(dayData({morning:10}),NOW,deps);
  expect(await loadReconcileStatus()).toEqual({at:NOW.getTime(),errors:2});
  expect(reconcileStatusLine({at:NOW.getTime(),errors:2},new Date(2026,10,10,9,0))).toBe('숫자 맞춰 보기: 마지막 검사 어제 05:00 · 오류 2번');
 });
 it('상태 저장이 깨져 있어도 읽기는 0으로 돌아온다',async()=>{
  await AsyncStorage.setItem('strange.reconcile.status.v1','{망가짐');
  expect(await loadReconcileStatus()).toEqual({at:null,errors:0});
 });
});
