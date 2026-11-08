import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {RoutineProvider,useRoutine} from '../features/routine/RoutineProvider';
import {ShowcaseRoutineProvider} from '../features/routine/ShowcaseRoutineProvider';
import {setShowcase,useShowcase} from '../lib/showcase';
import * as screenTime from '../lib/screenTime';
import {uploadRoutineBackup,latestRoutineBackup} from '../lib/routineBackup';
import {emptyData,emptyDay,routineDay} from '../lib/routineModel';

// BL-39: 예시 기록 모드는 실제 기록(routine.v1.*)·백업·스크린타임에 아무 영향이 없어야 한다.
jest.mock('../lib/breakAlarm',()=>({breakAlarmAt:()=>null,syncBreakAlarm:async()=>true,prepareBreakAlarm:async()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native',()=>({AppState:{currentState:'active',addEventListener:()=>({remove:jest.fn()})}}));
jest.mock('../lib/screenTime',()=>({getScreenTimeStatus:jest.fn(async()=>null),syncRoutineRewards:jest.fn(async()=>{}),syncFocusWindow:jest.fn(async()=>{}),syncPriorityGate:jest.fn(async()=>{}),adjustStudyRewards:jest.fn(async()=>{}),runScreenTimeAction:jest.fn(async()=>{})}));
jest.mock('../lib/deckCloud',()=>({receiveDecks:jest.fn(async()=>[])}));
jest.mock('../lib/learningCloud',()=>({receiveLearningSummaries:async()=>[]}));
jest.mock('../lib/routineBackup',()=>({isCloudAccount:()=>false,latestRoutineBackup:jest.fn(),uploadRoutineBackup:jest.fn()}));
const renderer=require('react-test-renderer');

let value:ReturnType<typeof useRoutine>|undefined;
function Probe(){value=useRoutine();return null;}
/** RootNavigator와 같은 갈림: 예시 모드면 메모리 창구, 아니면 실제 RoutineProvider. */
function Root(){
 const on=useShowcase(),probe=React.createElement(Probe);
 return on?React.createElement(ShowcaseRoutineProvider,{key:'showcase',children:probe}):React.createElement(RoutineProvider,{key:'local',userId:'local',children:probe});
}
const REAL_GOAL='실제 목표(개인 기록)';
async function routineKeys(){
 const keys=(await AsyncStorage.getAllKeys()).filter(k=>k.startsWith('routine.v1.')).sort();
 return Object.fromEntries(await AsyncStorage.multiGet(keys));
}
const settle=async()=>{await renderer.act(async()=>{await Promise.resolve();jest.advanceTimersByTime(10);});};

beforeEach(async()=>{
 jest.useFakeTimers();await AsyncStorage.clear();setShowcase(false);(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const key=routineDay(),real=emptyData();
 real.days[key]={...emptyDay(),paid:{morning:10,words:20,gym:0},studySeconds:1800};
 real.goals=[{id:'goal-real',title:REAL_GOAL,weeklyTargetDays:4,createdAt:'2026-11-01T00:00:00.000Z',updatedAt:'2026-11-01T00:00:00.000Z',links:{subjects:[],deckIds:[]}}];
 await AsyncStorage.setItem('routine.v1.local',JSON.stringify(real));
 jest.clearAllMocks();
});
afterEach(()=>{setShowcase(false);jest.useRealTimers();});

test('켜고, 예시에서 이것저것 누르고, 끄면 routine.v1.* 원문이 바이트까지 같고 저장·백업·스크린타임 호출이 0번',async()=>{
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(Root));});
 await settle();
 expect(value!.ready).toBe(true);
 expect(value!.data.goals?.[0].title).toBe(REAL_GOAL);
 const before=await routineKeys();
 const writes=['setItem','removeItem','multiSet','multiRemove','mergeItem','multiMerge','clear'].map(name=>jest.spyOn(AsyncStorage,name as any));
 jest.clearAllMocks();

 await renderer.act(async()=>{setShowcase(true);});
 await settle();
 // 화면은 예시 데이터: 실제 목표는 안 보이고, 기기 연결은 없다.
 expect(value!.data.goals?.map(g=>g.title)).toEqual(['JLPT N3 합격','영어 면접 준비']);
 expect(value!.native).toBeNull();
 expect(value!.accountId).toBeUndefined();
 // 예시에서 기록을 바꾸고, 되돌리고, 백업·복구·덱 받기를 눌러 본다.
 await renderer.act(async()=>{await value!.update(s=>({...s,newLimit:99,goals:[]}));});
 expect(value!.data.newLimit).toBe(99);
 await renderer.act(async()=>{await value!.undoStudy().catch(()=>{});});
 await expect(value!.backupNow()).rejects.toThrow('예시 기록 모드');
 await expect(value!.restoreBackup()).rejects.toThrow('예시 기록 모드');
 await expect(value!.syncDecks()).resolves.toBe(0);
 await value!.refreshNative();
 await settle();

 for(const spy of writes)expect(spy).not.toHaveBeenCalled();
 const native=Object.values(screenTime).filter(f=>typeof f==='function');expect(native.length).toBeGreaterThanOrEqual(6);
 for(const fn of native)expect(fn).not.toHaveBeenCalled();
 expect(uploadRoutineBackup).not.toHaveBeenCalled();
 expect(latestRoutineBackup).not.toHaveBeenCalled();
 expect(await routineKeys()).toEqual(before);

 await renderer.act(async()=>{setShowcase(false);});
 await settle();
 expect(value!.ready).toBe(true);
 expect(value!.data.goals?.[0].title).toBe(REAL_GOAL);
 expect(value!.data.newLimit).not.toBe(99);
 expect(await routineKeys()).toEqual(before);
 await renderer.act(async()=>{tree.unmount();});
});

test('예시 데이터는 다시 켤 때마다 처음부터(앞에서 바꾼 것은 남지 않는다)',async()=>{
 await renderer.act(async()=>{setShowcase(true);});
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(Root));});
 await renderer.act(async()=>{await value!.update(s=>({...s,goals:[]}));});
 expect(value!.data.goals).toEqual([]);
 await renderer.act(async()=>{setShowcase(false);});
 await settle();
 await renderer.act(async()=>{setShowcase(true);});
 expect(value!.data.goals).toHaveLength(2);
 await renderer.act(async()=>{tree.unmount();});
});
