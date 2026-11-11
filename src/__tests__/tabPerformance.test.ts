import React from 'react';
import {beginTabMeasurement,finishTabMeasurement,pendingTabMeasurement,tabPerformanceLines} from '../lib/tabPerformance';
const mockFocus={value:true};
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>mockFocus.value}));
jest.mock('react-native',()=>({Platform:{OS:'ios'},AppState:{currentState:'active'},View:'View'}));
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
 beginTabMeasurement('Records','Study');mockFocus.value=true;
 renderer.act(()=>tree.update(React.createElement(MeasuredTabScreen,{name:'Study',children:null})));
 expect(frames.size).toBe(1);
 mockFocus.value=false;renderer.act(()=>tree.update(React.createElement(MeasuredTabScreen,{name:'Study',children:null})));
 expect(frames.size).toBe(0);
 renderer.act(()=>tree.unmount());request.mockRestore();cancel.mockRestore();
});
