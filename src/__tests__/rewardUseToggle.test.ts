import React from 'react';
import {Alert,Switch} from 'react-native';
import {RewardUseToggle} from '../features/routine/RewardUseToggle';
import {emptyData,emptyDay,routineDay} from '../lib/routineModel';
import {runScreenTimeAction,syncRoutineRewards} from '../lib/screenTime';
import {warmRender,WARM_TIMEOUT} from './warmRender';
let mockContext:any;
const mockNavigate=jest.fn();
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate})}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockContext}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{primary:'#347B50',border:'#ddd',white:'#fff'}})}));
jest.mock('../features/routine/ui',()=>{const React=require('react'),{Text,Pressable}=require('react-native');return {Copy:({children}:any)=>React.createElement(Text,null,children),Link:({label,onPress}:any)=>React.createElement(Pressable,{onPress},React.createElement(Text,null,label)),u:{between:{}}}});
jest.mock('../lib/screenTime',()=>({runScreenTimeAction:jest.fn(async()=>{}),syncRoutineRewards:jest.fn(async()=>{})}));
const renderer=require('react-test-renderer');
function setup(){jest.clearAllMocks();jest.spyOn(Alert,'alert').mockImplementation(()=>{});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const key=routineDay(),data=emptyData();data.days[key]={...emptyDay(),paid:{morning:10,words:20,gym:0},bonus:{order:60}};mockContext={data,readSaved:()=>mockContext.saved??mockContext.data,dayKey:key,ready:true,refreshNative:jest.fn(async()=>{}),native:{supported:true,authorized:true,enabled:true,rewardMode:true,day:key,policyVersion:2,supportsOrderBonus:true,morningComplete:true,grantedMinutes:90,consumedMinutes:0,usingRewards:false,locked:true}};}
beforeAll(async()=>{setup();await warmRender(()=>React.createElement(RewardUseToggle))},WARM_TIMEOUT);
beforeEach(setup);
test('home starts only reward use, syncing the cap and separate order credit',async()=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});const control=tree.root.findByType(Switch);expect(control.props.disabled).toBe(false);await renderer.act(async()=>control.props.onValueChange(true));expect(syncRoutineRewards).toHaveBeenCalledWith(mockContext.dayKey,{morning:10,words:20,gym:0,book:0,extra:0,quick:0,wordDailyCap:0,order:60});expect(runScreenTimeAction).toHaveBeenCalledWith('startRewardUse');expect(mockContext.refreshNative).toHaveBeenCalledTimes(1);await renderer.act(async()=>tree.unmount());});
test.each(['morning','sleep','focus','permission','zero'])('%s state explains a blocked tap without unlocking apps',async state=>{if(state==='morning')mockContext.native.morningComplete=false;if(state==='sleep')mockContext.native.sleepLocked=true;if(state==='focus')mockContext.native.focusUntil=Date.now()+60000;if(state==='permission')mockContext.native.authorized=false;if(state==='zero')mockContext.native.consumedMinutes=90;let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});const control=tree.root.findByType(Switch);expect(control.props.disabled).toBe(false);await renderer.act(async()=>control.props.onValueChange(true));expect(Alert.alert).toHaveBeenCalled();expect(runScreenTimeAction).not.toHaveBeenCalled();expect(syncRoutineRewards).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());});

test('a paused focus timer explains the preserved 15-minute balance and opens its existing controls',async()=>{
 mockContext.native.grantedMinutes=65;mockContext.native.consumedMinutes=50;mockContext.native.focusUntil=Date.now()+86400000;
 mockContext.data.bookTimer={id:'focus',subject:'수능',phase:'focus',running:false,remaining:900,endsAt:Date.now(),startedAt:new Date().toISOString()};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));
 const call=(Alert.alert as jest.Mock).mock.calls.at(-1);expect(call[1]).toContain('잔액 15분');expect(call[1]).toContain('일시정지');expect(call[1]).toContain('타이머를 종료');
 await renderer.act(async()=>call[2][1].onPress());expect(mockNavigate).toHaveBeenCalledWith('BookStudy');expect(runScreenTimeAction).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});

test('native errors are also surfaced as an alert and leave use off',async()=>{
 (runScreenTimeAction as jest.Mock).mockRejectedValueOnce(new Error('기기에서 시작하지 못했어요.'));let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));expect(Alert.alert).toHaveBeenCalledWith('시간 사용을 변경하지 못했어요','기기에서 시작하지 못했어요.',expect.any(Array));expect(tree.root.findByType(Switch).props.value).toBe(false);await renderer.act(async()=>tree.unmount());
});
test('pause remains possible while focus blocks actual use, and never disables the app restriction service',async()=>{mockContext.native.usingRewards=true;mockContext.native.focusUntil=Date.now()+60000;let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});const control=tree.root.findByType(Switch);expect(control.props.disabled).toBe(false);await renderer.act(async()=>control.props.onValueChange(false));expect(runScreenTimeAction).toHaveBeenCalledWith('pauseRewardUse');expect(syncRoutineRewards).not.toHaveBeenCalled();expect(runScreenTimeAction).not.toHaveBeenCalledWith('disable');await renderer.act(async()=>tree.unmount());});
test('free study uses its own native ledger instead of inflating capped word or focus amounts',async()=>{mockContext.native.supportsFreeStudyRewards=true;mockContext.data.days[mockContext.dayKey].bonus.freeStudy=35;let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));expect(syncRoutineRewards).toHaveBeenCalledWith(mockContext.dayKey,expect.objectContaining({words:20,book:0,order:60,wordDailyCap:0,freeStudy:35}));await renderer.act(async()=>tree.unmount());});


test('a focus lock explains that a rest opens the apps',async()=>{
 mockContext.native.focusUntil=Date.now()+86400000;
 mockContext.data.bookTimer={id:'focus',subject:'수능',phase:'focus',running:true,remaining:900,endsAt:Date.now()+900000,startedAt:new Date().toISOString()};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));
 const call=(Alert.alert as jest.Mock).mock.calls.at(-1);expect(call[0]).toBe('집중 중에는 사용할 수 없어요');expect(call[1]).toContain('휴식을 시작');
 expect(runScreenTimeAction).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});
test('during a rest the switch starts reward use',async()=>{
 mockContext.native.focusUntil=0;
 mockContext.data.bookTimer={id:'focus',subject:'수능',phase:'break',running:true,remaining:200,endsAt:Date.now()+200000,startedAt:new Date().toISOString()};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));
 expect(runScreenTimeAction).toHaveBeenCalledWith('startRewardUse');await renderer.act(async()=>tree.unmount());
});
test('the switch pays from the saved record while a word answer is still saving',async()=>{const key=mockContext.dayKey;mockContext.saved={...mockContext.data,days:{...mockContext.data.days,[key]:{...mockContext.data.days[key],paid:{morning:10,words:15,gym:0}}}};let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));expect((syncRoutineRewards as jest.Mock).mock.calls[0][1].words).toBe(15);await renderer.act(async()=>tree.unmount());});

test.each([{}, {inline:true}, {toolbar:true}])('ON shows a separate gate waiting status and preserved total balance: %j',async props=>{
 Object.assign(mockContext.native,{usingRewards:true,supportsUseGate:true,useGate:true,passMinutesLeft:0});
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,props))});
 const text=JSON.stringify(tree.toJSON());
 expect(text).toContain('관문 대기 · 제한 앱 잠김');expect(text).toContain('남은 총 시간');
 expect(tree.root.findByType(Switch).props.value).toBe(true);
 expect(runScreenTimeAction).not.toHaveBeenCalled();expect(syncRoutineRewards).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});
test('a zero balance can still show the last ON setting but cannot start use or invite a gate pass',async()=>{
 Object.assign(mockContext.native,{usingRewards:true,supportsUseGate:true,useGate:true,passMinutesLeft:10,consumedMinutes:90});
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});
 const text=JSON.stringify(tree.toJSON());expect(text).toContain('잔액 0분 · 제한 앱 잠김');expect(text).not.toContain('관문 지나기');
 expect(tree.root.findByType(Switch).props.value).toBe(true);
 await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(false));
 expect(runScreenTimeAction).toHaveBeenCalledWith('pauseRewardUse');
 await renderer.act(async()=>tree.unmount());
});
