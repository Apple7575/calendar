// 오늘의 영상 Task 7: 재생 중인 초만 세어 1분마다 스크린타임 지갑에 '앱 안 영상'으로 보낸다.
import React from 'react';
const renderer=require('react-test-renderer');

const mockStore:Record<string,string>={};
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:jest.fn(async(k:string)=>mockStore[k]??null),setItem:jest.fn(async(k:string,v:string)=>{mockStore[k]=v}),removeItem:jest.fn(async(k:string)=>{delete mockStore[k]})}}));
const mockRefresh=jest.fn(async()=>{});
let mockNative:any=null;
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({native:mockNative,refreshNative:mockRefresh})}));
jest.mock('../lib/screenTime',()=>({setScreenTimeVideoUse:jest.fn(async()=>{})}));

import {nextMeter,useVideoMeter} from '../lib/videos/useVideoMeter';
import {setScreenTimeVideoUse} from '../lib/screenTime';

const day='2026-11-15';
const send=setScreenTimeVideoUse as jest.Mock;

describe('nextMeter',()=>{
 test('only playing seconds count',()=>{
  expect(nextMeter({seconds:10,sentMinutes:0},false)).toEqual({seconds:10,sentMinutes:0,send:null});
  expect(nextMeter({seconds:0,sentMinutes:0},true)).toEqual({seconds:1,sentMinutes:0,send:null});
 });
 test('sends the whole minutes once each minute fills',()=>{
  expect(nextMeter({seconds:58,sentMinutes:0},true)).toEqual({seconds:59,sentMinutes:0,send:null});
  expect(nextMeter({seconds:59,sentMinutes:0},true)).toEqual({seconds:60,sentMinutes:1,send:1});
  expect(nextMeter({seconds:60,sentMinutes:1},true)).toEqual({seconds:61,sentMinutes:1,send:null});
  expect(nextMeter({seconds:119,sentMinutes:1},true)).toEqual({seconds:120,sentMinutes:2,send:2});
 });
 test('catches up when the native side holds fewer minutes than the seconds say',()=>{
  expect(nextMeter({seconds:300,sentMinutes:3},true)).toEqual({seconds:301,sentMinutes:5,send:5});
 });
});

type Meter=ReturnType<typeof useVideoMeter>;
let meter:Meter,tree:any;
function Probe(){meter=useVideoMeter(day);return null;}
const mount=async()=>{await renderer.act(async()=>{tree=renderer.create(React.createElement(Probe))});};
const tick=async(playing:boolean,n=1)=>{for(let i=0;i<n;i++)await renderer.act(async()=>meter.tick(playing));};

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{jest.clearAllMocks();for(const k of Object.keys(mockStore))delete mockStore[k];mockNative=null;});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null;});

describe('useVideoMeter',()=>{
 test('stores playing seconds for the day and sends a minute after 60 of them',async()=>{
  mockStore[`videoUseSeconds:${day}`]='58';
  mockNative={enabled:true,rewardMode:true,grantedMinutes:60,consumedMinutes:0};
  await mount();
  await tick(false,5);
  expect(mockStore[`videoUseSeconds:${day}`]).toBe('58');
  await tick(true);
  expect(send).not.toHaveBeenCalled();
  await tick(true);
  expect(mockStore[`videoUseSeconds:${day}`]).toBe('60');
  expect(send).toHaveBeenCalledWith(day,1);
  expect(mockRefresh).toHaveBeenCalled();
 });
 test('seeds from the larger of local seconds and native minutes, so it never sends less',async()=>{
  mockStore[`videoUseSeconds:${day}`]='30';
  mockNative={enabled:true,rewardMode:true,grantedMinutes:60,consumedMinutes:10,videoUseMinutes:4,videoUseByDay:{[day]:4}};
  await mount();
  await tick(true,59);
  expect(send).not.toHaveBeenCalled();
  await tick(true);
  expect(send).toHaveBeenCalledWith(day,5);
  expect(send.mock.calls.every(([,m]:any)=>m>=4)).toBe(true);
 });
 test('native minutes that arrive after the start also raise the seconds',async()=>{
  mockNative={enabled:true,rewardMode:true,grantedMinutes:60,consumedMinutes:10};
  await mount();
  await tick(true);
  mockNative={enabled:true,rewardMode:true,grantedMinutes:60,consumedMinutes:10,videoUseMinutes:4,videoUseByDay:{[day]:4}};
  await renderer.act(async()=>tree.update(React.createElement(Probe)));
  await tick(true,59);
  expect(send).not.toHaveBeenCalled();
  await tick(true);
  expect(send).toHaveBeenCalledWith(day,5);
 });
 test('native minutes of yesterday are not carried into a new day',async()=>{
  // 날이 바뀐 직후: 네이티브의 오늘은 아직 어제라 videoUseMinutes(30)는 어제 값이다.
  mockNative={enabled:true,rewardMode:true,grantedMinutes:60,consumedMinutes:0,day:'2026-11-14',videoUseMinutes:30,videoUseByDay:{'2026-11-14':30}};
  await mount();
  await tick(true,59);
  expect(send).not.toHaveBeenCalled();
  await tick(true);
  expect(send).toHaveBeenCalledWith(day,1);
  expect(send.mock.calls.some(([,m]:any)=>m>=30)).toBe(false);
 });
 test('native minutes count when the native day is this day',async()=>{
  mockNative={enabled:true,rewardMode:true,grantedMinutes:60,consumedMinutes:0,day,videoUseMinutes:3,videoUseByDay:{}};
  await mount();
  await tick(true,59);
  expect(send).not.toHaveBeenCalled();
  await tick(true);
  expect(send).toHaveBeenCalledWith(day,4);
 });
 test('seconds are not counted while reward mode is off, so turning it on later charges nothing for them',async()=>{
  mockNative={enabled:true,rewardMode:false,grantedMinutes:0,consumedMinutes:0};
  await mount();
  await tick(true,120);
  expect(send).not.toHaveBeenCalled();
  expect(mockStore[`videoUseSeconds:${day}`]).toBeUndefined();
  mockNative={enabled:true,rewardMode:true,grantedMinutes:60,consumedMinutes:0};
  await renderer.act(async()=>tree.update(React.createElement(Probe)));
  await tick(true,60);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith(day,1);
 });
 test('remaining is granted minus consumed only in reward mode',async()=>{
  mockNative={enabled:true,rewardMode:true,grantedMinutes:60,consumedMinutes:15};
  await mount();
  expect(meter.remaining).toBe(45);expect(meter.exhausted).toBe(false);
  await renderer.act(async()=>tree.unmount());
  mockNative={enabled:true,rewardMode:true,grantedMinutes:20,consumedMinutes:20};
  await mount();
  expect(meter.remaining).toBe(0);expect(meter.exhausted).toBe(true);
  await renderer.act(async()=>tree.unmount());
  mockNative={enabled:true,rewardMode:false,grantedMinutes:0,consumedMinutes:20};
  await mount();
  expect(meter.remaining).toBeNull();expect(meter.exhausted).toBe(false);
  await renderer.act(async()=>tree.unmount());
  mockNative=null;
  await mount();
  expect(meter.remaining).toBeNull();expect(meter.exhausted).toBe(false);
 });
});
