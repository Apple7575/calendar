import React from 'react';
import {Alert,Switch} from 'react-native';
import {RewardUseToggle} from '../features/routine/RewardUseToggle';
import {emptyData,emptyDay,routineDay} from '../lib/routineModel';
import {getScreenTimeStatus,runScreenTimeAction,syncRoutineRewards} from '../lib/screenTime';
import {warmRender,WARM_TIMEOUT} from './warmRender';
let mockContext:any;
const mockNavigate=jest.fn(),mockNavigation={navigate:mockNavigate};
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNavigation}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockContext}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{primary:'#347B50',border:'#ddd',white:'#fff'}})}));
jest.mock('../features/routine/ui',()=>{const React=require('react'),{Text,Pressable}=require('react-native');return {Copy:({children}:any)=>React.createElement(Text,null,children),Link:({label,onPress}:any)=>React.createElement(Pressable,{onPress},React.createElement(Text,null,label)),u:{between:{}}}});
jest.mock('../lib/screenTime',()=>({runScreenTimeAction:jest.fn(),syncRoutineRewards:jest.fn(),getScreenTimeStatus:jest.fn()}));
const renderer=require('react-test-renderer');
function setup(oldMorning:boolean,newMorning:boolean,usingRewards:boolean){
 jest.clearAllMocks();jest.spyOn(Alert,'alert').mockImplementation(()=>{});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const key=routineDay(),data=emptyData();data.days[key]={...emptyDay(),paid:{morning:10,words:20,gym:0},bonus:{order:60}};
 const fresh={supported:true,authorized:true,enabled:true,rewardMode:true,day:key,policyVersion:2,supportsOrderBonus:true,morningComplete:newMorning,grantedMinutes:90,consumedMinutes:0,usingRewards,locked:true,supportsUseGate:true,useGate:true,passMinutesLeft:0};
 mockContext={data,readSaved:()=>data,dayKey:key,accountId:'home-owner',ready:true,refreshNative:jest.fn(async()=>{}),native:{...fresh,morningComplete:oldMorning}};
 (getScreenTimeStatus as jest.Mock).mockImplementation(async()=>({...fresh}));
 (syncRoutineRewards as jest.Mock).mockResolvedValue(undefined);
 (runScreenTimeAction as jest.Mock).mockImplementation(async(action:string)=>{if(action==='startRewardUse')fresh.usingRewards=true});
 return fresh;
}
beforeAll(async()=>{setup(true,true,false);await warmRender(()=>React.createElement(RewardUseToggle))},WARM_TIMEOUT);

test('home uses fresh morning true instead of stale false for both gate intents',async()=>{
 for(const alreadyOn of [true,false]){
  const fresh=setup(false,true,alreadyOn);let tree:any;
  await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{toolbar:true}))});
  const gate=tree.root.findByProps({accessibilityLabel:'입장 체크하기'});expect(gate.props.disabled).toBe(false);
  await renderer.act(async()=>{if(alreadyOn)await gate.props.onPress();else await tree.root.findByType(Switch).props.onValueChange(true)});
  expect(mockNavigate).toHaveBeenCalledWith('UseGate',{homeUse:{restoreOff:!alreadyOn,day:mockContext.dayKey,accountId:'home-owner'}});
  expect(Alert.alert).not.toHaveBeenCalled();expect(mockContext.native.morningComplete).toBe(false);expect(fresh.usingRewards).toBe(true);
  expect(runScreenTimeAction).toHaveBeenCalledTimes(alreadyOn?0:1);
  if(!alreadyOn)expect(runScreenTimeAction).toHaveBeenCalledWith('startRewardUse');
  expect(syncRoutineRewards).toHaveBeenCalledTimes(alreadyOn?0:1);
  await renderer.act(async()=>tree.unmount());
 }
});
test('home refuses fresh morning false despite stale true without starting or navigating',async()=>{
 for(const alreadyOn of [true,false]){
  setup(true,false,alreadyOn);let tree:any;
  await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle,{toolbar:true}))});
  await renderer.act(async()=>{if(alreadyOn)await tree.root.findByProps({accessibilityLabel:'입장 체크하기'}).props.onPress();else await tree.root.findByType(Switch).props.onValueChange(true)});
  expect(mockNavigate).not.toHaveBeenCalled();expect(runScreenTimeAction).not.toHaveBeenCalled();expect(syncRoutineRewards).not.toHaveBeenCalled();
  expect(mockContext.native.morningComplete).toBe(true);
  await renderer.act(async()=>tree.unmount());
 }
});