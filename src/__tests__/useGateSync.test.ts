// BL-55: the phone's gate follows the '앱 열기 전 관문' switch, once per change, only on a build that knows it.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

const mockSet=jest.fn(async(_on:boolean)=>{});
jest.mock('../lib/screenTime',()=>({setScreenTimeUseGate:(on:boolean)=>mockSet(on)}));
let mockWant=true;
jest.mock('../lib/featureSwitches',()=>({useFeatureSwitches:()=>({useGate:mockWant})}));
const mockRoutine:any={ready:true,native:null,refreshNative:jest.fn(async()=>{})};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const {UseGateSync}=require('../features/routine/UseGateSync');
const renderer=require('react-test-renderer');

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{mockSet.mockClear();mockWant=true});
const mount=async()=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(UseGateSync))});return tree;};

test('an older build or no routine connection: nothing is sent',async()=>{
 mockRoutine.native={enabled:true,rewardMode:true};
 let tree=await mount();expect(mockSet).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
 mockRoutine.native={supportsUseGate:true,enabled:false,rewardMode:true,useGate:false};
 tree=await mount();expect(mockSet).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});
test('the switch on and the phone off: turned on once; already the same: nothing',async()=>{
 mockRoutine.native={supportsUseGate:true,enabled:true,rewardMode:true,useGate:false};
 let tree=await mount();
 await renderer.act(async()=>{tree.update(React.createElement(UseGateSync))});
 expect(mockSet.mock.calls).toEqual([[true]]);
 await renderer.act(async()=>tree.unmount());
 mockSet.mockClear();mockRoutine.native={supportsUseGate:true,enabled:true,rewardMode:true,useGate:true};
 tree=await mount();expect(mockSet).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});
test('the switch turned off: the phone follows',async()=>{
 mockWant=false;mockRoutine.native={supportsUseGate:true,enabled:true,rewardMode:true,useGate:true};
 const tree=await mount();
 expect(mockSet.mock.calls).toEqual([[false]]);
 await renderer.act(async()=>tree.unmount());
});
