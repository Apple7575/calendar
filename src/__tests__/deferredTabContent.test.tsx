import React from 'react';
import {Text} from 'react-native';
import {DeferredTabContent} from '../navigation/DeferredTabContent';

let mockFocused=true;
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>mockFocused}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
const renderer=require('react-test-renderer');
const frames=new Map<number,FrameRequestCallback>();
let frameId=0;
const nextFrame=()=>renderer.act(()=>{
 const pending=[...frames.values()];frames.clear();pending.forEach(callback=>callback(frameId));
});
const element=()=> <DeferredTabContent name="Study"><Text>학습 본문</Text></DeferredTabContent>;

beforeEach(()=>{
 mockFocused=true;frames.clear();frameId=0;
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 jest.spyOn(globalThis,'requestAnimationFrame').mockImplementation(callback=>{frames.set(++frameId,callback);return frameId});
 jest.spyOn(globalThis,'cancelAnimationFrame').mockImplementation(id=>{frames.delete(id)});
});
afterEach(()=>jest.restoreAllMocks());

test('shows the skeleton across the first paint and keeps an opened tab mounted',()=>{
 let tree:any;renderer.act(()=>{tree=renderer.create(element())});
 expect(JSON.stringify(tree.toJSON())).toContain('loading-skeleton');
 nextFrame();expect(JSON.stringify(tree.toJSON())).not.toContain('학습 본문');
 nextFrame();expect(JSON.stringify(tree.toJSON())).toContain('학습 본문');
 mockFocused=false;renderer.act(()=>tree.update(element()));
 expect(JSON.stringify(tree.toJSON())).toContain('학습 본문');
 renderer.act(()=>tree.unmount());
});

test('cancels an unfinished first mount when the user switches away',()=>{
 let tree:any;renderer.act(()=>{tree=renderer.create(element())});nextFrame();
 mockFocused=false;renderer.act(()=>tree.update(element()));nextFrame();
 expect(JSON.stringify(tree.toJSON())).not.toContain('학습 본문');
 mockFocused=true;renderer.act(()=>tree.update(element()));nextFrame();nextFrame();
 expect(JSON.stringify(tree.toJSON())).toContain('학습 본문');
 renderer.act(()=>tree.unmount());
});
