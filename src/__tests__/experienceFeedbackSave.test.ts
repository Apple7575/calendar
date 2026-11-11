import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {RoutineProvider,useRoutine} from '../features/routine/RoutineProvider';
import {emptyData,routineDay,type RoutineData} from '../lib/routineModel';
import {subscribePenaltyFeedback} from '../lib/experienceFeedback';
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native',()=>({AppState:{currentState:'active',addEventListener:()=>({remove:jest.fn()})},Platform:{OS:'ios'}}));
jest.mock('../lib/breakAlarm',()=>({breakAlarmAt:()=>null,syncBreakAlarm:async()=>true,prepareBreakAlarm:async()=>null}));
jest.mock('../lib/screenTime',()=>({getScreenTimeStatus:jest.fn(async()=>null),syncRoutineRewards:jest.fn(async()=>{}),syncFocusWindow:jest.fn(async()=>{})}));
jest.mock('../lib/deckCloud',()=>({receiveDecks:async()=>[]}));jest.mock('../lib/learningCloud',()=>({receiveLearningSummaries:async()=>[]}));
jest.mock('../lib/routineBackup',()=>({isCloudAccount:jest.fn(()=>false),latestRoutineBackup:jest.fn(),uploadRoutineBackup:jest.fn()}));
jest.mock('../lib/streakWidgetStorage',()=>({writeStreakWidget:jest.fn()}));jest.mock('../lib/goalWidgetStorage',()=>({writeGoalWidget:jest.fn()}));jest.mock('../lib/appIconSync',()=>({syncAppIcon:jest.fn(async()=>{})}));
jest.mock('../features/routine/useRestAlarmSetting',()=>({useRestAlarmSetting:()=>[false]}));
jest.mock('../features/routine/useHideLockSubject',()=>({useHideLockSubject:()=>[false,()=>{},true]}));
const renderer=require('react-test-renderer'),key='routine.v1.feedback-test',setItem=AsyncStorage.setItem as jest.Mock,original=setItem.getMockImplementation()!;
let value:ReturnType<typeof useRoutine>;
const trees:any[]=[],offs:(()=>void)[]=[];
const listen=(fn:any)=>{const off=subscribePenaltyFeedback(fn);offs.push(off);return off};
afterEach(async()=>{await renderer.act(async()=>{trees.splice(0).forEach(t=>t.unmount())});offs.splice(0).forEach(off=>off())});
function Probe(){value=useRoutine();return null}
const pay=(s:RoutineData)=>s.focusPenalties?.length?s:{...s,focusPenalties:[{id:'penalty:t',timerId:'t',day:routineDay(),at:new Date().toISOString(),minutes:2,won:0}]};
const open=async()=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RoutineProvider,{userId:'feedback-test',children:React.createElement(Probe)}))});trees.push(tree);return tree};
beforeEach(async()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;await AsyncStorage.clear();setItem.mockImplementation(original);require('../lib/routineBackup').isCloudAccount.mockReturnValue(false);await original(key,JSON.stringify(emptyData()))});
test('real saved queue: no receipt before disk; actual new row exactly once after disk',async()=>{
 const received=jest.fn(),off=listen(received),tree=await open();let release!:()=>void;
 setItem.mockImplementation((k:string,v:string)=>k===key?new Promise<void>(r=>{release=()=>{void original(k,v).then(()=>r())}}):original(k,v));
 let save!:Promise<void>;await renderer.act(async()=>{save=value.update(pay,{penaltyReason:'중단'})});
 expect(received).not.toHaveBeenCalled();await renderer.act(async()=>{release();await save});
 expect(received).toHaveBeenCalledTimes(1);expect(received.mock.calls[0][1][0]).toMatchObject({minutes:2,won:0});
 setItem.mockImplementation(original);await renderer.act(async()=>{await value.update(pay,{penaltyReason:'재실행'})});expect(received).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());off();
});
test('rejected save and hydration/import without explicit feedback never announce debit success',async()=>{
 await original(key,JSON.stringify(pay(emptyData())));const received=jest.fn(),off=listen(received),tree=await open();expect(received).not.toHaveBeenCalled();
 setItem.mockImplementation((k:string,v:string)=>k===key?Promise.reject(new Error('disk full')):original(k,v));
 await renderer.act(async()=>{await expect(value.update(s=>({...s,focusPenalties:[...(s.focusPenalties??[]),{id:'penalty:other',timerId:'other',at:new Date().toISOString(),day:routineDay(),minutes:10,won:0}]}),{penaltyReason:'마침'})).rejects.toThrow('disk full')});expect(received).not.toHaveBeenCalled();
 setItem.mockImplementation(original);await renderer.act(async()=>{await value.update(s=>s)});expect(received).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());off();
});
test('optimistic updateNow announces only after its real save promise, never from ahead state',async()=>{
 const received=jest.fn(),off=listen(received),tree=await open();let release!:()=>void;
 setItem.mockImplementation((k:string,v:string)=>k===key?new Promise<void>(r=>{release=()=>{void original(k,v).then(()=>r())}}):original(k,v));
 let save!:Promise<void>;await renderer.act(async()=>{save=value.updateNow(pay,{penaltyReason:'과목 전환'});await new Promise(r=>setTimeout(r,20))});
 expect(value.data.focusPenalties).toHaveLength(1);expect(received).not.toHaveBeenCalled();await renderer.act(async()=>{release();await save});expect(received).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());off();
});
test('a rejected restore does not silence the next genuinely new missed-promise settlement',async()=>{
 jest.useFakeTimers();jest.setSystemTime(new Date(2026,10,11,9,14,59));
 try{
  await original(key,JSON.stringify({...emptyData(),dayPromises:{'2026-11-11':{startAt:'09:00',setAt:new Date(2026,10,10,22).toISOString()}}}));
  const received=jest.fn(),off=listen(received),tree=await open();expect(received).not.toHaveBeenCalled();
  await expect(value.restoreBackup()).rejects.toThrow();
  await renderer.act(async()=>{await jest.advanceTimersByTimeAsync(15000)});
  expect(received).toHaveBeenCalledTimes(1);expect(received.mock.calls[0][1][0]).toMatchObject({source:'promise',minutes:10,won:0});
  await renderer.act(async()=>tree.unmount());off();
 }finally{jest.useRealTimers()}
});

test.each(['aside','cloud'])('late %s restore disk failure leaves the next genuine missed receipt armed',async(kind)=>{
 jest.useFakeTimers();jest.setSystemTime(new Date(2026,10,11,9,14,59));
 try{
  const seed={...emptyData(),dayPromises:{'2026-11-11':{startAt:'09:00',setAt:new Date(2026,10,10,22).toISOString()}}};
  await original(key,JSON.stringify(seed));const received=jest.fn();listen(received);await open();
  if(kind==='cloud'){const cloud=require('../lib/routineBackup');cloud.isCloudAccount.mockReturnValue(true);cloud.latestRoutineBackup.mockResolvedValue({data:seed,createdAt:new Date().toISOString()});}
  setItem.mockImplementation((k:string,v:string)=>k===key?Promise.reject(new Error('restore disk failure')):original(k,v));
  await renderer.act(async()=>{await expect(kind==='cloud'?value.restoreBackup():value.restoreSetAside()).rejects.toThrow('restore disk failure')});
  expect(setItem.mock.calls.some(([k])=>k===key+'.before-restore'+(kind==='aside'?'-aside':''))).toBe(true);
  setItem.mockImplementation(original);await renderer.act(async()=>{await jest.advanceTimersByTimeAsync(15000)});
  expect(value.readSaved().dayPromises?.['2026-11-11']?.outcome?.status).toBe('missed');expect(received).toHaveBeenCalledTimes(1);
 }finally{jest.useRealTimers()}
});

test('a successful imported old outcome stays silent, while the next new deadline still announces',async()=>{
 jest.useFakeTimers();jest.setSystemTime(new Date(2026,10,11,9,14,59));
 try{
  const received=jest.fn();listen(received);await open();
  const cloud=require('../lib/routineBackup');cloud.isCloudAccount.mockReturnValue(true);
  cloud.latestRoutineBackup.mockResolvedValue({data:{...emptyData(),dayPromises:{
   '2026-11-10':{startAt:'09:00',setAt:new Date(2026,10,9,22).toISOString(),outcome:{status:'missed',minutes:10,won:0,at:new Date(2026,10,10,9,15).toISOString(),day:'2026-11-10'}},
   '2026-11-11':{startAt:'09:00',setAt:new Date(2026,10,10,22).toISOString()}
  }},createdAt:new Date().toISOString()});
  await renderer.act(async()=>{await value.restoreBackup()});expect(received).not.toHaveBeenCalled();
  await renderer.act(async()=>{await jest.advanceTimersByTimeAsync(15000)});expect(received).toHaveBeenCalledTimes(1);expect(received.mock.calls[0][1][0].key).toBe('promise:2026-11-11');
 }finally{jest.useRealTimers()}
});

test('a successful no-op set-aside restore does not silence the next genuine deadline',async()=>{
 jest.useFakeTimers();jest.setSystemTime(new Date(2026,10,11,9,14,59));
 try{
  await original(key,JSON.stringify({...emptyData(),dayPromises:{'2026-11-11':{startAt:'09:00',setAt:new Date(2026,10,10,22).toISOString()}}}));
  const received=jest.fn();listen(received);await open();await renderer.act(async()=>{await value.restoreSetAside()});
  await renderer.act(async()=>{await jest.advanceTimersByTimeAsync(15000)});expect(received).toHaveBeenCalledTimes(1);
 }finally{jest.useRealTimers()}
});

test('a late restore from an earlier A-B-A hydration generation cannot mute the current account',async()=>{
 jest.useFakeTimers();jest.setSystemTime(new Date(2026,10,11,9,14,59));
 try{
  const seed={...emptyData(),dayPromises:{'2026-11-11':{startAt:'09:00',setAt:new Date(2026,10,10,22).toISOString()}}};
  await original(key,JSON.stringify(seed));await original('routine.v1.other',JSON.stringify(seed));
  const received=jest.fn();listen(received);const tree=await open();let release!:()=>void,restore!:Promise<void>;
  let heldOnce=false;setItem.mockImplementation((k:string,v:string)=>{if(k===key&&!heldOnce){heldOnce=true;return new Promise<void>(resolve=>{release=()=>{void original(k,v).then(()=>resolve())}})}return original(k,v)});
  await renderer.act(async()=>{restore=value.restoreSetAside().then(()=>undefined);void restore.catch(()=>{})});
  await renderer.act(async()=>tree.update(React.createElement(RoutineProvider,{userId:'other',children:React.createElement(Probe)})));
  await renderer.act(async()=>tree.update(React.createElement(RoutineProvider,{userId:'feedback-test',children:React.createElement(Probe)})));
  setItem.mockImplementation(original);await renderer.act(async()=>{release();await expect(restore).rejects.toThrow('세대')});
  await renderer.act(async()=>{await jest.advanceTimersByTimeAsync(15000)});expect(value.accountId).toBe('feedback-test');expect(received).toHaveBeenCalledTimes(1);
 }finally{jest.useRealTimers()}
});

test('a late fake cloud lookup cannot write the next account snapshot to the former account restore key',async()=>{
 const tree=await open(),cloud=require('../lib/routineBackup');cloud.isCloudAccount.mockReturnValue(true);let release!:(backup:any)=>void,restore!:Promise<void>;
 cloud.latestRoutineBackup.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve}));
 await renderer.act(async()=>{restore=value.restoreBackup();void restore.catch(()=>{})});
 cloud.isCloudAccount.mockReturnValue(false);await original('routine.v1.other',JSON.stringify(emptyData()));
 await renderer.act(async()=>tree.update(React.createElement(RoutineProvider,{userId:'other',children:React.createElement(Probe)})));
 setItem.mockClear();await renderer.act(async()=>{release({data:emptyData(),createdAt:new Date().toISOString()});await expect(restore).rejects.toThrow('세대')});
 expect(setItem.mock.calls.some(([k])=>k===key+'.before-restore')).toBe(false);expect(value.accountId).toBe('other');
});
