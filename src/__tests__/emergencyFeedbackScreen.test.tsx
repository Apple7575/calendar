import React from 'react';
import {EmergencyUnlockScreen} from '../features/routine/EmergencyUnlockScreen';
import {emptyData} from '../lib/routineModel';
const renderer=require('react-test-renderer'),mockValue:{current:any}={current:null};
jest.mock('react-native',()=>({Platform:{OS:'ios'},View:'View'}));
jest.mock('expo-crypto',()=>({randomUUID:()=> 'emergency-test'}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockValue.current}));
jest.mock('../lib/screenTime',()=>({startEmergencyUnlock:jest.fn()}));
jest.mock('../features/routine/GoalVoice',()=>({GoalVoicePlay:()=>null}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{}})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),box=({children}:any)=>R.createElement('box',null,children),button=(p:any)=>R.createElement('button',p,p.label);
 return {Action:button,Link:button,Page:({children,right}:any)=>R.createElement('page',null,right,children),CardView:box,Copy:box,Notice:box,Field:(p:any)=>R.createElement('field',p),Progress:()=>null};
});
const native=require('../lib/screenTime');let tree:any;
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{
 jest.useFakeTimers();jest.setSystemTime(new Date(2026,10,11,22));jest.clearAllMocks();
 const value:any={data:emptyData(),dayKey:'2026-11-11',native:{supportsEmergencyUnlock:true},refreshNative:jest.fn(async()=>{}),update:jest.fn(async(fn:any)=>{value.data=fn(value.data)})};mockValue.current=value;
 native.startEmergencyUnlock.mockResolvedValue({until:Date.now()+900000});
});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null;jest.useRealTimers()});
const open=async()=>{await renderer.act(async()=>{tree=renderer.create(<EmergencyUnlockScreen navigation={{goBack:jest.fn()} as any} route={{} as any}/>)});await renderer.act(async()=>tree.root.findByType('field').props.onChangeText('급한 연락'));await renderer.act(async()=>{jest.advanceTimersByTime(11000)})};
test('actual ready button includes current minutes and zero won; rapid double press opens once',async()=>{
 await open();const b=tree.root.findAllByType('button').find((b:any)=>b.props.variant==='danger');expect(b.props.label).toBe('벌점 30분 · 0원 받고 15분 열기');
 await renderer.act(async()=>{b.props.onPress();b.props.onPress();await Promise.resolve()});expect(native.startEmergencyUnlock).toHaveBeenCalledTimes(1);expect(mockValue.current.data.emergencyUnlocks).toHaveLength(1);
});
test('opened phone plus failed final save shows recovery and disables a new request',async()=>{
 const update=mockValue.current.update.getMockImplementation();let n=0;mockValue.current.update.mockImplementation(async(fn:any)=>{if(++n===2)throw new Error('disk');return update(fn)});
 await open();const b=tree.root.findAllByType('button').find((b:any)=>b.props.variant==='danger');await renderer.act(async()=>{b.props.onPress();await Promise.resolve()});
 expect(JSON.stringify(tree.toJSON())).toContain('기기에서 열렸지만 앱 기록 저장을 확인하지 못했어요');expect(JSON.stringify(tree.toJSON())).not.toContain('열리지 않았고 벌점도 없어요');
 expect(tree.root.findAllByType('button').find((b:any)=>b.props.variant==='danger').props.disabled).toBe(true);expect(native.startEmergencyUnlock).toHaveBeenCalledTimes(1);expect(mockValue.current.update).toHaveBeenCalledTimes(2);
});
