// BL-97: the gate sends the routine card when the step changes, not on every render, again when the app comes back,
// and takes it away while focus is on.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

const D='2026-11-09',at=Date.now();
const mockRoutine:{ready:boolean;data:any;dayKey:string}={ready:true,data:{},dayKey:D};
const {emptyData}=jest.requireActual('../lib/routineModel');
const {startGuidedStep,pauseGuidedStep}=jest.requireActual('../lib/dailyPlan');
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockSync=jest.fn(async(_p:string|null)=>{});
jest.mock('../lib/routineStepActivity',()=>{const real=jest.requireActual('../lib/routineStepActivity');return {...real,syncRoutineStepActivity:(p:string|null)=>mockSync(p)}});
const {RoutineStepActivityGate}=require('../features/routine/RoutineStepActivityGate');
const renderer=require('react-test-renderer');
const {AppState}=require('react-native');

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
const base={...emptyData(),morningSteps:[{id:'a',title:'씻기',detail:'',minimum:true,minutes:10},{id:'b',title:'복약 확인',detail:'',minimum:true,minutes:1}]};
const started=startGuidedStep(base,D,'morning','a',at);
const focus={id:'t',subject:'수능',startedAt:new Date(at).toISOString(),phase:'focus',endsAt:at+60000,remaining:60,running:true,targetSeconds:60,focusElapsed:0,focusResumedAt:at};

test('sends on mount, again only on a change, hides for focus, comes back, ends with null',async()=>{
 let change:((s:string)=>void)|undefined;
 const spy=jest.spyOn(AppState,'addEventListener').mockImplementation((_:any,fn:any)=>{change=fn;return {remove:()=>{}} as any});
 const render=async()=>renderer.act(async()=>{tree.update(React.createElement(RoutineStepActivityGate))});
 mockRoutine.data=started;
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RoutineStepActivityGate))});
 expect(mockSync).toHaveBeenCalledTimes(1);
 expect(JSON.parse(mockSync.mock.calls[0][0]!)).toMatchObject({slot:'morning',step:'씻기',next:'복약 확인'});
 await render();
 expect(mockSync).toHaveBeenCalledTimes(1);
 mockRoutine.data=pauseGuidedStep(started,D,at+1000);
 await render();
 expect(JSON.parse(mockSync.mock.calls[1][0]!)).toMatchObject({running:false});
 await renderer.act(async()=>{change!('active')});
 expect(mockSync).toHaveBeenCalledTimes(3);
 mockRoutine.data={...started,bookTimer:focus};
 await render();
 expect(mockSync.mock.calls.at(-1)![0]).toBeNull();
 mockRoutine.data=started;
 await render();
 expect(JSON.parse(mockSync.mock.calls.at(-1)![0]!)).toMatchObject({step:'씻기',running:true});
 mockRoutine.data=base;
 await render();
 expect(mockSync.mock.calls.at(-1)![0]).toBeNull();
 spy.mockRestore();
 await renderer.act(async()=>tree.unmount());
});

const lock=require('../lib/lockScreenSubject');
const AsyncStorage=require('@react-native-async-storage/async-storage');
const mount=async()=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RoutineStepActivityGate))});return tree};

test('opening the app takes away a card left from a finished routine or an earlier day',async()=>{
 for(const [data,dayKey] of [[base,D],[started,'2026-11-10']] as const){
  mockSync.mockClear();mockRoutine.data=data;mockRoutine.dayKey=dayKey;
  const tree=await mount();
  expect(mockSync.mock.calls).toEqual([[null]]);
  await renderer.act(async()=>tree.unmount());
 }
 mockRoutine.dayKey=D;
});

test('with the BL-45 switch on the card carries no step name; a timer still running on the same day keeps its card',async()=>{
 mockSync.mockClear();mockRoutine.data=started;
 await lock.setHideLockSubject(true);
 let tree=await mount();
 expect(JSON.parse(mockSync.mock.calls[0][0]!)).toMatchObject({step:'루틴 단계',next:'루틴 단계'});
 await renderer.act(async()=>tree.unmount());
 mockSync.mockClear();
 await lock.setHideLockSubject(false);
 tree=await mount();
 expect(JSON.parse(mockSync.mock.calls[0][0]!)).toMatchObject({step:'씻기'});
 await renderer.act(async()=>tree.unmount());
});

test('sends nothing until the BL-45 switch is read',async()=>{
 mockSync.mockClear();mockRoutine.data=started;
 lock.resetHideLockSubjectForTest();
 AsyncStorage.getItem.mockImplementationOnce(()=>new Promise(()=>{}));
 const tree=await mount();
 expect(mockSync).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
 lock.resetHideLockSubjectForTest();
});

test('sends nothing before the data is ready',async()=>{
 mockSync.mockClear();
 mockRoutine.ready=false;mockRoutine.data=started;
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RoutineStepActivityGate))});
 expect(mockSync).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
 mockRoutine.ready=true;
});
