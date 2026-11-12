import React from 'react';
import {NudgeToastRoot,useNudgeToast,useToastBlock,useToastSource} from '../features/routine/NudgeToast';
import {FriendNudgeBubble} from '../features/routine/FriendNudgeBubble';
import {QuitAsk} from '../features/routine/QuitAsk';
let mockFocused=true,mockNativeBusy=false,mockStateListener:((s:string)=>void)|undefined;
jest.mock('react-native',()=>({View:'view',Text:'text',Platform:{OS:'ios'},StyleSheet:{absoluteFill:{}},AppState:{currentState:'active',addEventListener:(_event:string,fn:(s:string)=>void)=>{mockStateListener=fn;return {remove:()=>{mockStateListener=undefined}}}}}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>mockFocused}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:47,bottom:34,left:0,right:0})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#111',card:'#fff',border:'#ddd'}})}));
jest.mock('../features/routine/ExperienceNativeModal',()=>({useNativeModalOccupancy:()=>({busy:mockNativeBusy})}));
jest.mock('../features/routine/RoutineProvider',()=>({useOptionalRoutine:()=>({dayKey:'2026-11-12'})}));
jest.mock('../features/routine/PriorityUI',()=>({PriorityButton:(p:any)=>require('react').createElement('action',p)}));
jest.mock('../features/routine/ui',()=>({Action:(p:any)=>require('react').createElement('action',p)}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const renderer=require('react-test-renderer'),DAY='2026-11-12';let tree:any;
beforeEach(()=>{mockFocused=true;mockNativeBusy=false;jest.useFakeTimers();(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
afterEach(async()=>{await renderer.act(async()=>tree?.unmount());jest.useRealTimers()});
const toast=()=>tree.root.findAllByProps({testID:'nudge-toast'});
const render=(children:React.ReactNode,account='a')=><NudgeToastRoot account={account}>{children}</NudgeToastRoot>;

test('friend text uses four-second non-interactive toast, preserves fallback action and never calls onClose',async()=>{
 const close=jest.fn(),go=jest.fn(),nudge={slot:'evening',title:'저녁이에요',detail:'오늘 공부는 아직이에요',action:'A32'} as const;
 await renderer.act(async()=>{tree=renderer.create(render(<FriendNudgeBubble nudge={nudge} onClose={close} action={{label:'시작',onPress:go}}/>))});
 expect(toast()).toHaveLength(1);expect(toast()[0].props.pointerEvents).toBe('none');expect(tree.root.findAllByType('action')).toHaveLength(1);
 await renderer.act(async()=>jest.advanceTimersByTime(4000));expect(toast()).toHaveLength(0);expect(close).not.toHaveBeenCalled();
 tree.root.findByType('action').props.onPress();expect(go).toHaveBeenCalledTimes(1);
});

test('toast sits at the top under the status bar (lead 11/12), not at the bottom',async()=>{
 const nudge={slot:'evening',title:'저녁이에요',detail:'오늘 공부는 아직이에요',action:'A32'} as const;
 await renderer.act(async()=>{tree=renderer.create(render(<FriendNudgeBubble nudge={nudge} onClose={()=>{}} action={{label:'시작',onPress:()=>{}}}/>))});
 const style=toast()[0].props.style;
 expect(style.top).toBe(47+8);expect(style.bottom).toBeUndefined();expect(style.position).toBe('absolute');
});

test('quit question timeout removes only text; continue and penalty go callbacks remain',async()=>{
 const stay=jest.fn(),go=jest.fn();
 await renderer.act(async()=>{tree=renderer.create(render(<QuitAsk question="일론 머스크라면?" onStay={stay} go={{label:'중단 · 벌점 10분',onPress:go}}/>))});
 await renderer.act(async()=>jest.advanceTimersByTime(4000));expect(toast()).toHaveLength(0);
 const actions=tree.root.findAllByType('action');expect(actions.map((a:any)=>a.props.label)).toEqual(['계속 공부','중단 · 벌점 10분']);
 actions[0].props.onPress();actions[1].props.onPress();expect(stay).toHaveBeenCalledTimes(1);expect(go).toHaveBeenCalledTimes(1);
});

test('route blur, source unmount and background discard displayed rewards; old tokens die across foreground and ABA',async()=>{
 let api!:ReturnType<typeof useToastSource>;
 function Probe(){api=useToastSource();useNudgeToast({text:'질문',day:DAY});return null}
 await renderer.act(async()=>{tree=renderer.create(render(<Probe/>))});
 const token=api.capture(DAY)!;expect(token).not.toBeNull();
 await renderer.act(async()=>{expect(api.reward(token,{eventKey:'visible',day:DAY,text:'+1초',savedDeltaSeconds:1})).toBe('shown')});
 await renderer.act(async()=>{mockFocused=false;tree.update(render(<Probe/>))});expect(toast()).toHaveLength(0);
 expect(api.reward(token,{eventKey:'r',day:DAY,text:'+1초',savedDeltaSeconds:1})).toBe('discarded');
 await renderer.act(async()=>{mockFocused=true;tree.update(render(<Probe/>));mockStateListener?.('background')});expect(toast()).toHaveLength(0);
 await renderer.act(async()=>mockStateListener?.('active'));expect(toast()).toHaveLength(0);
 const beforeABA=api.capture(DAY)!;
 await renderer.act(async()=>tree.update(render(<Probe/>,'b')));await renderer.act(async()=>tree.update(render(<Probe/>,'a')));
 expect(api.reward(beforeABA,{eventKey:'r2',day:DAY,text:'+1초',savedDeltaSeconds:1})).toBe('discarded');
 await renderer.act(async()=>{api.reward(api.capture(DAY),{eventKey:'unmount',day:DAY,text:'+1초',savedDeltaSeconds:1})});expect(toast()).toHaveLength(1);
 await renderer.act(async()=>tree.update(render(null)));expect(toast()).toHaveLength(0);
});

test('existing medium/fullscreen occupancy suppresses motivation and covered reward adds no second popup',async()=>{
 let api!:ReturnType<typeof useToastSource>;
 function Probe(){api=useToastSource();useToastBlock(true,'wordStep');useNudgeToast({text:'동기',day:DAY});return null}
 await renderer.act(async()=>{tree=renderer.create(render(<Probe/>))});expect(toast()).toHaveLength(0);
 expect(api.reward(api.capture(DAY),{eventKey:'reps1',day:DAY,text:'+1초',savedDeltaSeconds:1,coveredByExistingFeedback:true})).toBe('covered');expect(toast()).toHaveLength(0);
 await renderer.act(async()=>{mockNativeBusy=true;tree.update(render(<Probe/>))});expect(toast()).toHaveLength(0);
});
