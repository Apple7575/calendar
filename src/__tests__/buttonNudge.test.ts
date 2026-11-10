import React from 'react';
import {AccessibilityInfo,Animated,AppState} from 'react-native';
import {blockButtonNudge,holdButtonNudge,NUDGE,nudgeWait,resetButtonNudge,timerKeepsButtonsStill} from '../lib/raisedButton';

let mockFocused=true,mockMotion=true;
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>mockFocused}));
jest.mock('expo-linear-gradient',()=>({LinearGradient:'LinearGradient'}));
jest.mock('../lib/experiencePreferences',()=>({useExperiencePreferences:()=>({motion:mockMotion})}));
const {ActionNudge,MotionProvider}=require('../features/routine/motion');
const {act,create}=require('react-test-renderer');

const stop=jest.fn();
let sequence:jest.SpyInstance,timing:jest.SpyInstance;
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;(AppState as any).currentState='active'});
beforeEach(()=>{
 mockFocused=true;mockMotion=true;stop.mockClear();resetButtonNudge();
 jest.useFakeTimers({doNotFake:['nextTick','setImmediate']});jest.setSystemTime(new Date(2026,10,10,9));
 jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(false);
 timing=jest.spyOn(Animated,'timing');
 sequence=jest.spyOn(Animated,'sequence').mockReturnValue({start:jest.fn(),stop,reset:jest.fn()} as any);
});
afterEach(()=>{jest.useRealTimers();jest.restoreAllMocks()});

async function show(){
 const offset=new Animated.Value(0);let tree:any;
 await act(async()=>{tree=create(React.createElement(MotionProvider,null,React.createElement(ActionNudge,{offset,depth:6,colors:['#0000','#fff','#fff','#fff','#0000']})))});
 await act(async()=>{tree.root.findByProps({testID:'action-sheen'}).props.onLayout({nativeEvent:{layout:{width:300}}})});
 return tree;
}
const pass=(ms:number)=>act(async()=>{jest.advanceTimersByTime(ms)});

test('two presses then one light, repeating every 3 seconds with no daily limit',async()=>{
 const tree=await show();
 expect(sequence).not.toHaveBeenCalled();
 await pass(NUDGE.firstMs);
 expect(sequence).toHaveBeenCalledTimes(1);
 expect(sequence.mock.calls[0][0]).toHaveLength(6);// down, up, gap, down, up, light
 expect(timing.mock.calls.filter(([,c]:any)=>c.toValue===4)).toHaveLength(2);expect(timing.mock.calls.some(([,c]:any)=>c.toValue===6)).toBe(false);
 await pass(NUDGE.cycleMs);expect(sequence).toHaveBeenCalledTimes(2);
 await pass(NUDGE.cycleMs*10);expect(sequence).toHaveBeenCalledTimes(12);
 expect((NUDGE.downMs+NUDGE.upMs)*2+NUDGE.gapMs+NUDGE.sheenMs).toBeLessThan(NUDGE.cycleMs);
 act(()=>tree.unmount());
});
test('a touch or scroll stops the motion at once and it starts again after a quiet moment',async()=>{
 const tree=await show();
 await pass(NUDGE.firstMs);
 act(()=>holdButtonNudge());
 expect(stop).toHaveBeenCalledTimes(1);
 await pass(NUDGE.quietMs-200);
 expect(sequence).toHaveBeenCalledTimes(1);
 await pass(NUDGE.cycleMs+NUDGE.recheckMs);
 expect(sequence).toHaveBeenCalledTimes(2);
 act(()=>tree.unmount());
});
test('touching anywhere in the app counts',async()=>{
 const tree=await show();
 await pass(NUDGE.firstMs);
 const root=tree.root.findAll((n:any)=>n.props.onTouchStart)[0];
 act(()=>root.props.onTouchStart());
 expect(stop).toHaveBeenCalledTimes(1);
 act(()=>tree.unmount());
});
test('an open sheet holds it until it closes',async()=>{
 const tree=await show();
 let close:()=>void=()=>{};
 act(()=>{close=blockButtonNudge()});
 expect(nudgeWait()).toBe(Infinity);
 await pass(NUDGE.cycleMs*3);
 expect(sequence).not.toHaveBeenCalled();
 close();close();
 expect(nudgeWait()).toBe(0);
 await pass(NUDGE.recheckMs);
 expect(sequence).toHaveBeenCalledTimes(1);
 act(()=>tree.unmount());
});
test('nothing runs on a screen that is behind another one',async()=>{
 mockFocused=false;
 const tree=await show();
 await pass(NUDGE.cycleMs*3);
 expect(sequence).not.toHaveBeenCalled();
 act(()=>tree.unmount());
});
test('nothing runs with reduced motion',async()=>{
 mockMotion=false;
 const offset=new Animated.Value(0);let tree:any;
 await act(async()=>{tree=create(React.createElement(MotionProvider,null,React.createElement(ActionNudge,{offset,depth:6,colors:['#0000','#fff','#fff','#fff','#0000']})))});
 expect(tree.root.findAllByProps({testID:'action-sheen'})).toHaveLength(0);
 await pass(NUDGE.cycleMs*3);
 expect(sequence).not.toHaveBeenCalled();
 act(()=>tree.unmount());
});
test('leaving the screen stops the motion and no more cycles start',async()=>{
 const tree=await show();
 await pass(NUDGE.firstMs);
 act(()=>tree.unmount());
 expect(stop).toHaveBeenCalledTimes(1);
 await pass(NUDGE.cycleMs*3);
 expect(sequence).toHaveBeenCalledTimes(1);
});
test('the focus timer keeps buttons still, also while it waits for a choice',()=>{
 expect(timerKeepsButtonsStill(undefined)).toBe(false);
 expect(timerKeepsButtonsStill({phase:'idle'})).toBe(false);
 expect(timerKeepsButtonsStill({phase:'focus'})).toBe(true);
 expect(timerKeepsButtonsStill({phase:'idle',awaitingChoice:true})).toBe(true);
});
