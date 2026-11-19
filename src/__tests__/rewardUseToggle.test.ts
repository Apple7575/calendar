import React from 'react';
import {Alert,Switch} from 'react-native';
import {RewardUseToggle} from '../features/routine/RewardUseToggle';
import {emptyData,emptyDay,routineDay} from '../lib/routineModel';
import {getScreenTimeStatus,runScreenTimeAction,syncRoutineRewards} from '../lib/screenTime';
import {warmRender,WARM_TIMEOUT} from './warmRender';
let mockContext:any;
const mockNavigate=jest.fn();
const mockNavigation={navigate:mockNavigate};
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNavigation}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockContext}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{primary:'#347B50',border:'#ddd',white:'#fff'}})}));
jest.mock('../features/routine/ui',()=>{const React=require('react'),{Text,Pressable}=require('react-native');return {Copy:({children}:any)=>React.createElement(Text,null,children),Link:({label,onPress}:any)=>React.createElement(Pressable,{onPress},React.createElement(Text,null,label)),u:{between:{}}}});
jest.mock('../lib/screenTime',()=>({runScreenTimeAction:jest.fn(async()=>{}),syncRoutineRewards:jest.fn(async()=>{}),getScreenTimeStatus:jest.fn(async()=>mockContext.native)}));
const renderer=require('react-test-renderer');
function setup(){jest.clearAllMocks();jest.spyOn(Alert,'alert').mockImplementation(()=>{});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;const key=routineDay(),data=emptyData();data.days[key]={...emptyDay(),paid:{morning:10,words:20,gym:0},bonus:{order:60}};mockContext={data,readSaved:()=>mockContext.saved??mockContext.data,dayKey:key,ready:true,refreshNative:jest.fn(async()=>{}),native:{supported:true,authorized:true,enabled:true,rewardMode:true,day:key,policyVersion:2,supportsOrderBonus:true,morningComplete:true,grantedMinutes:90,consumedMinutes:0,usingRewards:false,locked:true}};}
beforeAll(async()=>{setup();await warmRender(()=>React.createElement(RewardUseToggle))},WARM_TIMEOUT);
beforeEach(()=>{setup();mockContext.accountId='home-owner';(runScreenTimeAction as jest.Mock).mockReset().mockResolvedValue(undefined);(syncRoutineRewards as jest.Mock).mockReset().mockResolvedValue(undefined);(getScreenTimeStatus as jest.Mock).mockReset().mockImplementation(async()=>mockContext.native)});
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

// 11/19: 관문(입장 체크)을 숨긴 빌드(GATE_ENABLED=false). 폰에 예전 관문 값이 남아 있어도 화면·켜기는 관문 없이 동작한다.
test.each([{}, {inline:true}, {toolbar:true}])('ON never shows a gate waiting status or pass line, with the total balance kept: %j',async props=>{
 Object.assign(mockContext.native,{usingRewards:true,supportsUseGate:true,useGate:true,passMinutesLeft:0});
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,props))});
 const text=JSON.stringify(tree.toJSON());
 expect(text).not.toContain('입장 체크');expect(text).not.toContain('입장권');expect(text).toContain('남은 총 시간');
 expect(tree.root.findByType(Switch).props.value).toBe(true);
 expect(runScreenTimeAction).not.toHaveBeenCalled();expect(syncRoutineRewards).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('home toolbar has no gate action; its switch still pauses',async()=>{
 Object.assign(mockContext.native,{usingRewards:true,supportsUseGate:true,useGate:true,passMinutesLeft:0});
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{toolbar:true}))});
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='입장 체크하기')).toHaveLength(0);
 await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(false));expect(runScreenTimeAction).toHaveBeenCalledWith('pauseRewardUse');
 expect(mockNavigate).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});

test('home OFF to ON is a plain start: no gate, and a still-locked phone is not turned back off (no "toggle twice")',async()=>{
 Object.assign(mockContext.native,{usingRewards:false,supportsUseGate:true,useGate:true,passMinutesLeft:0});
 (runScreenTimeAction as jest.Mock).mockImplementation(async action=>{if(action==='startRewardUse')mockContext.native={...mockContext.native,usingRewards:true,locked:true}});
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{toolbar:true}))});
 await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));
 expect(runScreenTimeAction).toHaveBeenCalledWith('startRewardUse');expect(runScreenTimeAction).not.toHaveBeenCalledWith('pauseRewardUse');
 expect(mockNavigate).not.toHaveBeenCalledWith('UseGate',expect.anything());
 expect(tree.root.findByType(Switch).props.value).toBe(true);expect(JSON.stringify(tree.toJSON())).not.toContain('입장 체크');
 await renderer.act(async()=>tree.unmount());
});

test('an unconfirmed native start never navigates to the gate or paints a successful ON',async()=>{
 Object.assign(mockContext.native,{usingRewards:false,supportsUseGate:true,useGate:true,passMinutesLeft:0});
 (runScreenTimeAction as jest.Mock).mockImplementation(async()=>{});
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{toolbar:true}))});
 await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));
 expect(mockNavigate).not.toHaveBeenCalledWith('UseGate',expect.anything());expect(tree.root.findByType(Switch).props.value).toBe(false);
 await renderer.act(async()=>tree.unmount());
});

test('the wallet switch-only variant shows just the name and the switch',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{switchOnly:true}))});
 const text=JSON.stringify(tree.toJSON());expect(text).toContain('시간 사용');expect(text).not.toContain('남은 총 시간');
 await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));expect(runScreenTimeAction).toHaveBeenCalledWith('startRewardUse');
 await renderer.act(async()=>tree.unmount());
});

test('home fresh zero-balance snapshot blocks preparation even while the provider still has credit',async()=>{
 Object.assign(mockContext.native,{usingRewards:false,supportsUseGate:true,useGate:true,passMinutesLeft:0});
 (getScreenTimeStatus as jest.Mock).mockImplementation(async()=>({...mockContext.native,consumedMinutes:90}));
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{toolbar:true}))});
 await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));
 expect(runScreenTimeAction).not.toHaveBeenCalled();expect(mockNavigate).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});

test('home read failure replaces the old ON control with an explicit retry state',async()=>{
 Object.assign(mockContext.native,{usingRewards:true,supportsUseGate:true,useGate:true,passMinutesLeft:0});
 (getScreenTimeStatus as jest.Mock).mockRejectedValue(Error('status unavailable'));
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{toolbar:true}))});
 expect(tree.root.findAllByType(Switch)).toHaveLength(0);expect(JSON.stringify(tree.toJSON())).toContain('확인 필요');
 expect(JSON.stringify(tree.toJSON())).toContain('상태 다시 확인');expect(runScreenTimeAction).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('a successful explicit retry clears the old read error without toggling native use',async()=>{
 (getScreenTimeStatus as jest.Mock).mockRejectedValue(Error('status unavailable'));
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{toolbar:true}))});
 expect(JSON.stringify(tree.toJSON())).toContain('기기 상태를 확인하지 못했어요');
 (getScreenTimeStatus as jest.Mock).mockImplementation(async()=>mockContext.native);
 const retry=tree.root.findByProps({label:'상태 다시 확인'});
 await renderer.act(async()=>retry.props.onPress());
 expect(tree.root.findAllByType(Switch)).toHaveLength(1);expect(JSON.stringify(tree.toJSON())).not.toContain('기기 상태를 확인하지 못했어요');
 expect(runScreenTimeAction).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});

test('account A to B to A while reward sync is pending invalidates the original home start',async()=>{
 Object.assign(mockContext.native,{usingRewards:false,supportsUseGate:true,useGate:true,passMinutesLeft:0});
 let release!:()=>void;const pending=new Promise<void>(r=>release=r);(syncRoutineRewards as jest.Mock).mockReturnValue(pending);
 let tree:any,request:Promise<void>;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{toolbar:true}))});
 await renderer.act(async()=>{request=tree.root.findByType(Switch).props.onValueChange(true);for(let i=0;i<8;i++)await Promise.resolve()});
 mockContext.accountId='other-owner';await renderer.act(async()=>tree.update(React.createElement(RewardUseToggle,{toolbar:true})));
 mockContext.accountId='home-owner';await renderer.act(async()=>tree.update(React.createElement(RewardUseToggle,{toolbar:true})));
 await renderer.act(async()=>{release();await request!;for(let i=0;i<8;i++)await Promise.resolve()});
 expect(runScreenTimeAction).not.toHaveBeenCalled();expect(mockNavigate).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});
test('a zero balance can still show the last ON setting but cannot start use or invite a gate pass',async()=>{
 Object.assign(mockContext.native,{usingRewards:true,supportsUseGate:true,useGate:true,passMinutesLeft:10,consumedMinutes:90});
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});
 const text=JSON.stringify(tree.toJSON());expect(text).toContain('잔액 0분 · 제한 앱 잠김');expect(text).not.toContain('입장 체크 · 잔액');
 expect(tree.root.findByType(Switch).props.value).toBe(true);
 await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(false));
 expect(runScreenTimeAction).toHaveBeenCalledWith('pauseRewardUse');
 await renderer.act(async()=>tree.unmount());
});

// 11/19 오늘 홈 한 줄 요약: 연속·시간·돈 값(leading) 오른쪽 끝에 같은 스위치. 설명 글은 없고, 켜기 규칙·거절 안내는 그대로다.
test('summary line: values on the left, the same switch at the right end, no captions',async()=>{
 const {Text}=require('react-native');
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{toolbar:true,leading:React.createElement(Text,null,'12일 25분 3,200원')}))});
 const text=JSON.stringify(tree.toJSON());
 expect(text).toContain('12일 25분 3,200원');expect(text).not.toContain('남은 총 시간');expect(text).not.toContain('사용 설정 켜짐');expect(text).not.toContain('사용 설정 꺼짐');
 expect(tree.root.findAll((n:any)=>n.props.testID==='home-summary-line'&&typeof n.type==='string')).toHaveLength(1);
 expect(tree.root.findAllByType(Switch)).toHaveLength(1);
 await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));
 expect(runScreenTimeAction).toHaveBeenCalledWith('startRewardUse');
 await renderer.act(async()=>tree.unmount());
});
test('summary line keeps the refusal alert (morning not done) and does not unlock',async()=>{
 const {Text}=require('react-native');mockContext.native.morningComplete=false;
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{toolbar:true,leading:React.createElement(Text,null,'values')}))});
 await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(true));
 expect(Alert.alert).toHaveBeenCalledWith('아침 루틴을 먼저 마쳐 주세요',expect.any(String),expect.any(Array));
 expect(runScreenTimeAction).not.toHaveBeenCalledWith('startRewardUse');
 await renderer.act(async()=>tree.unmount());
});
