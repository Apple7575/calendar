import React from 'react';
import {beginTabMeasurement,cancelTabMeasurement,finishTabMeasurement,pendingTabMeasurement,tabPerformanceLines} from '../lib/tabPerformance';
const mockFocus={value:true};
const mockLifecycle={listeners:new Set<(state:string)=>void>()};
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>mockFocus.value}));
jest.mock('react-native',()=>({Platform:{OS:'ios'},AppState:{currentState:'active',addEventListener:(_event:string,listener:(state:string)=>void)=>{mockLifecycle.listeners.add(listener);return {remove:()=>mockLifecycle.listeners.delete(listener)}}},View:'View'}));
import {AppState} from 'react-native';
import {MeasuredTabScreen} from '../navigation/MeasuredTabScreen';
const renderer=require('react-test-renderer');

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
test('rapid taps only finish the latest target and keep at most 20 metadata samples',()=>{
 beginTabMeasurement('Today','Study');const old=pendingTabMeasurement('Study')!;
 beginTabMeasurement('Today','Records');
 finishTabMeasurement('Study',old);
 expect(pendingTabMeasurement('Records')).not.toBeNull();
 finishTabMeasurement('Records',pendingTabMeasurement('Records')!);
 for(let i=0;i<25;i++){
  beginTabMeasurement('Today','Study');finishTabMeasurement('Study',pendingTabMeasurement('Study')!);
 }
 expect(tabPerformanceLines()).toHaveLength(21);
 expect(tabPerformanceLines().join('\n')).toContain('네이티브 표시 보장 아님');
 beginTabMeasurement('user-entered-private-text','Study');
 expect(pendingTabMeasurement('Study')).toBeNull();
 expect(tabPerformanceLines().join('\n')).not.toContain('user-entered-private-text');
});

test('cold tab waits for layout; warm tab samples again on focus, blur cancels frames',()=>{
 let serial=0;const frames=new Map<number,FrameRequestCallback>();
 const request=jest.spyOn(globalThis,'requestAnimationFrame').mockImplementation(cb=>{frames.set(++serial,cb);return serial});
 const cancel=jest.spyOn(globalThis,'cancelAnimationFrame').mockImplementation(id=>{frames.delete(id)});
 const tick=()=>{const work=[...frames.values()];frames.clear();renderer.act(()=>work.forEach(cb=>cb(0)))};
 let tree:any;
 beginTabMeasurement('Today','Study');
 renderer.act(()=>{tree=renderer.create(React.createElement(MeasuredTabScreen,{name:'Study',children:null}))});
 expect(frames.size).toBe(0);
 renderer.act(()=>tree.root.findByType('View').props.onLayout());
 tick();expect(pendingTabMeasurement('Study')).not.toBeNull();
 tick();expect(pendingTabMeasurement('Study')).toBeNull();
 mockFocus.value=false;renderer.act(()=>tree.update(React.createElement(MeasuredTabScreen,{name:'Study',children:null})));
 renderer.act(()=>beginTabMeasurement('Records','Study'));mockFocus.value=true;
 renderer.act(()=>tree.update(React.createElement(MeasuredTabScreen,{name:'Study',children:null})));
 expect(frames.size).toBe(1);
 mockFocus.value=false;renderer.act(()=>tree.update(React.createElement(MeasuredTabScreen,{name:'Study',children:null})));
 expect(frames.size).toBe(0);
 expect(pendingTabMeasurement('Study')).toBeNull();
 renderer.act(()=>tree.unmount());request.mockRestore();cancel.mockRestore();
});

test.each([
 ['inactive',false],['inactive',true],['background',false],['background',true],
] as const)('discards a measurement interrupted by %s after first frame=%s, then measures a fresh tap', (state,afterFirstFrame)=>{
 let now=100,serial=0;mockFocus.value=true;(AppState as any).currentState='active';
 const frames=new Map<number,FrameRequestCallback>();
 const clock=jest.spyOn(performance,'now').mockImplementation(()=>now);
 const request=jest.spyOn(globalThis,'requestAnimationFrame').mockImplementation(cb=>{frames.set(++serial,cb);return serial});
 const cancel=jest.spyOn(globalThis,'cancelAnimationFrame').mockImplementation(id=>{frames.delete(id)});
 const tick=()=>{const work=[...frames.values()];frames.clear();renderer.act(()=>work.forEach(cb=>cb(now)))};
 const change=(next:string)=>renderer.act(()=>{(AppState as any).currentState=next;mockLifecycle.listeners.forEach(listener=>listener(next))});
 const before=tabPerformanceLines();let tree:any;
 try{
  beginTabMeasurement('Today','Study');
  renderer.act(()=>{tree=renderer.create(React.createElement(MeasuredTabScreen,{name:'Study',children:null}))});
  renderer.act(()=>tree.root.findByType('View').props.onLayout());
  if(afterFirstFrame)tick();
  now=120;change(state);
  // Native animation frames can stop while the application is inactive/backgrounded.
  now=5100;change('active');tick();tick();
  expect(tabPerformanceLines()).toEqual(before);
  expect(pendingTabMeasurement('Study')).toBeNull();
  expect(frames.size).toBe(0);
  mockFocus.value=false;renderer.act(()=>tree.update(React.createElement(MeasuredTabScreen,{name:'Study',children:null})));
  renderer.act(()=>beginTabMeasurement('Records','Study'));mockFocus.value=true;
  renderer.act(()=>tree.update(React.createElement(MeasuredTabScreen,{name:'Study',children:null})));
  now+=32;tick();tick();
  expect(tabPerformanceLines().at(-1)).toContain('Records→Study: 32ms');
 }finally{
  if(tree)renderer.act(()=>tree.unmount());
  clock.mockRestore();request.mockRestore();cancel.mockRestore();
 }
 expect(mockLifecycle.listeners.size).toBe(0);
});

test('a rapid away-and-back request finishes the newest ID even if focus stays true',()=>{
 let serial=0;mockFocus.value=true;(AppState as any).currentState='active';
 const frames=new Map<number,FrameRequestCallback>();
 const request=jest.spyOn(globalThis,'requestAnimationFrame').mockImplementation(cb=>{frames.set(++serial,cb);return serial});
 const cancel=jest.spyOn(globalThis,'cancelAnimationFrame').mockImplementation(id=>{frames.delete(id)});
 const tick=()=>{const work=[...frames.values()];frames.clear();renderer.act(()=>work.forEach(cb=>cb(0)))};
 let tree:any;
 renderer.act(()=>{tree=renderer.create(React.createElement(MeasuredTabScreen,{name:'Study',children:null}))});
 renderer.act(()=>tree.root.findByType('View').props.onLayout());
 renderer.act(()=>{beginTabMeasurement('Study','Records');beginTabMeasurement('Records','Study')});
 const latest=pendingTabMeasurement('Study');expect(latest).not.toBeNull();
 tick();tick();expect(pendingTabMeasurement('Study')).toBeNull();
 renderer.act(()=>tree.unmount());request.mockRestore();cancel.mockRestore();
});

test.each([false,true])('mounted blur cancels its request and rejects a dequeued RAF; after first frame=%s',afterFirstFrame=>{
 let serial=0;mockFocus.value=true;(AppState as any).currentState='active';
 const frames=new Map<number,FrameRequestCallback>();
 const request=jest.spyOn(globalThis,'requestAnimationFrame').mockImplementation(cb=>{frames.set(++serial,cb);return serial});
 const cancel=jest.spyOn(globalThis,'cancelAnimationFrame').mockImplementation(id=>{frames.delete(id)});
 const tick=()=>{const work=[...frames.values()];frames.clear();renderer.act(()=>work.forEach(cb=>cb(0)))};
 const before=tabPerformanceLines();let tree:any;
 renderer.act(()=>{beginTabMeasurement('Today','Study');tree=renderer.create(React.createElement(MeasuredTabScreen,{name:'Study',children:null}))});
 renderer.act(()=>tree.root.findByType('View').props.onLayout());
 if(afterFirstFrame)tick();
 const late=[...frames.values()][0];expect(typeof late).toBe('function');
 mockFocus.value=false;renderer.act(()=>tree.update(React.createElement(MeasuredTabScreen,{name:'Study',children:null})));
 expect(frames.size).toBe(0);expect(pendingTabMeasurement('Study')).toBeNull();
 renderer.act(()=>late(0));expect(frames.size).toBe(0);expect(tabPerformanceLines()).toEqual(before);
 // An old callback/cleanup must not erase a newer request for another route.
 renderer.act(()=>beginTabMeasurement('Today','Records'));const latest=pendingTabMeasurement('Records');
 renderer.act(()=>late(0));renderer.act(()=>tree.unmount());expect(pendingTabMeasurement('Records')).toBe(latest);
 renderer.act(()=>finishTabMeasurement('Records',latest!));
 request.mockRestore();cancel.mockRestore();
});

test('request-id cancellation cannot clear a newer request for the same target',()=>{
 beginTabMeasurement('Today','Study');const old=pendingTabMeasurement('Study')!;
 beginTabMeasurement('Records','Study');const latest=pendingTabMeasurement('Study')!;
 cancelTabMeasurement('Study',old);expect(pendingTabMeasurement('Study')).toBe(latest);
 finishTabMeasurement('Study',latest);
});
