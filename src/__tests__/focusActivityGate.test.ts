// BL-34: the gate sends the card when the timer changes, not on every render, and again when the app comes back.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import type {BookTimer} from '../lib/bookStudy';

const at=1_700_000_000_000;
const mockRoutine:{ready:boolean;data:any}={ready:true,data:{}};
const {emptyData}=jest.requireActual('../lib/routineModel');
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const mockSync=jest.fn(async(_p:string|null)=>{});
jest.mock('../lib/focusActivity',()=>{const real=jest.requireActual('../lib/focusActivity');return {...real,syncFocusActivity:(p:string|null)=>mockSync(p)}});
const {FocusActivityGate}=require('../features/routine/FocusActivityGate');
const renderer=require('react-test-renderer');
const {AppState}=require('react-native');

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
const timer=(over:Partial<BookTimer>={}):BookTimer=>({id:'t',subject:'수능',startedAt:new Date(at).toISOString(),phase:'focus',endsAt:at+60000,remaining:60,running:true,...over});

test('sends on mount, again only when the card changes, and null when the timer ends',async()=>{
 let change:((s:string)=>void)|undefined;
 const spy=jest.spyOn(AppState,'addEventListener').mockImplementation((_:any,fn:any)=>{change=fn;return {remove:()=>{}} as any});
 mockRoutine.data={...emptyData(),bookTimer:timer()};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(FocusActivityGate))});
 expect(mockSync).toHaveBeenCalledTimes(1);
 expect(JSON.parse(mockSync.mock.calls[0][0]!)).toMatchObject({subject:'수능',phase:'focus'});
 await renderer.act(async()=>{tree.update(React.createElement(FocusActivityGate))});
 expect(mockSync).toHaveBeenCalledTimes(1);
 mockRoutine.data={...emptyData(),bookTimer:timer({running:false,remaining:42,focusElapsed:0,focusResumedAt:at})};
 await renderer.act(async()=>{tree.update(React.createElement(FocusActivityGate))});
 expect(JSON.parse(mockSync.mock.calls[1][0]!)).toMatchObject({running:false,remaining:42});
 await renderer.act(async()=>{change!('active')});
 expect(mockSync).toHaveBeenCalledTimes(3);
 mockRoutine.data={...emptyData(),bookTimer:timer({phase:'idle'})};
 await renderer.act(async()=>{tree.update(React.createElement(FocusActivityGate))});
 expect(mockSync.mock.calls.at(-1)![0]).toBeNull();
 spy.mockRestore();
 await renderer.act(async()=>tree.unmount());
});

test('before the data is loaded nothing is sent (a card is not ended by a half-loaded app)',async()=>{
 mockSync.mockClear();mockRoutine.ready=false;mockRoutine.data=emptyData();
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(FocusActivityGate))});
 expect(mockSync).not.toHaveBeenCalled();
 mockRoutine.ready=true;
 await renderer.act(async()=>tree.unmount());
});
