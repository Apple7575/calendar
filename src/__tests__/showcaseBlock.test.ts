import React from 'react';
import {Alert,Switch,Text} from 'react-native';
import {RewardUseToggle} from '../features/routine/RewardUseToggle';
import {showcaseLayout} from '../features/routine/ShowcaseViews';
import {isShowcase,setShowcase} from '../lib/showcase';
import {emptyData,emptyDay,routineDay} from '../lib/routineModel';
import {runScreenTimeAction,syncRoutineRewards} from '../lib/screenTime';
import {warmRender,WARM_TIMEOUT} from './warmRender';

// BL-39: 예시 기록 모드에서는 큰 타이머·잠금 관련 버튼을 눌러도 아무 일이 없어야 한다(Paul 요청).
let mockContext:any;
const mockNavigate=jest.fn();
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate})}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockContext}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{primary:'#347B50',primarySoft:'#eef',border:'#ddd',white:'#fff',text:'#111',background:'#fff'}})}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('../features/routine/ui',()=>{const React=require('react'),{Text,Pressable}=require('react-native');const button=({label,onPress}:any)=>React.createElement(Pressable,{onPress,accessibilityLabel:label},React.createElement(Text,null,label));return {Copy:({children}:any)=>React.createElement(Text,null,children),Link:button,Action:button,u:{between:{}}}});
jest.mock('../lib/screenTime',()=>({runScreenTimeAction:jest.fn(async()=>{}),syncRoutineRewards:jest.fn(async()=>{})}));
const renderer=require('react-test-renderer');

/** 평소라면 시간 사용을 바로 켤 수 있는 상태(아침 끝, 잔액 90분, 집중 아님). 예시 모드가 막는지 가장 나쁜 경우로 본다. */
function setup(){
 jest.clearAllMocks();setShowcase(false);jest.spyOn(Alert,'alert').mockImplementation(()=>{});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const key=routineDay(),data=emptyData();data.days[key]={...emptyDay(),paid:{morning:10,words:20,gym:0},bonus:{order:60}};
 mockContext={data,readSaved:()=>data,dayKey:key,ready:true,refreshNative:jest.fn(async()=>{}),native:{supported:true,authorized:true,enabled:true,rewardMode:true,day:key,policyVersion:2,supportsOrderBonus:true,morningComplete:true,grantedMinutes:90,consumedMinutes:0,usingRewards:false,locked:true}};
}
beforeAll(async()=>{setup();await warmRender(()=>React.createElement(RewardUseToggle))},WARM_TIMEOUT);
beforeEach(setup);
afterAll(()=>setShowcase(false));

async function flip(value:boolean){
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RewardUseToggle))});
 await renderer.act(async()=>tree.root.findByType(Switch).props.onValueChange(value));
 await renderer.act(async()=>tree.unmount());
}

test('대조: 예시 모드가 아니면 같은 상태에서 시간 사용이 실제로 켜진다',async()=>{
 await flip(true);
 expect(runScreenTimeAction).toHaveBeenCalledWith('startRewardUse');
});

test('예시 모드: 시간 사용 켜기(잠금 풀기)를 눌러도 기기에 아무것도 보내지 않는다',async()=>{
 setShowcase(true);
 await flip(true);
 expect(runScreenTimeAction).not.toHaveBeenCalled();
 expect(syncRoutineRewards).not.toHaveBeenCalled();
 expect(mockContext.refreshNative).not.toHaveBeenCalled();
 expect(Alert.alert).not.toHaveBeenCalled();
});

test('예시 모드: 시간 사용 끄기(다시 잠그기)도 기기에 보내지 않는다',async()=>{
 mockContext.native.usingRewards=true;setShowcase(true);
 await flip(false);
 expect(runScreenTimeAction).not.toHaveBeenCalled();
});

const BLOCKED=['FocusTimer','BookStudy','GuidedRoutine','EmergencyUnlock','RoutineScreenTime','ScreenTimeTest','TimeWallet','NextStudy','PriorityPause','RoutineBackup'];
test.each(BLOCKED)('예시 모드: %s 화면은 그려지지 않고, 막는 화면만 나온다',async route=>{
 setShowcase(true);
 const drawn=jest.fn(()=>null),navigation={canGoBack:jest.fn(()=>true),goBack:jest.fn(),popToTop:jest.fn()};
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(showcaseLayout({route:{name:route},navigation,children:React.createElement(drawn)}))});
 expect(drawn).not.toHaveBeenCalled();
 expect(tree.root.findAll((n:any)=>n.props.testID==='showcase-blocked:'+route).length).toBeGreaterThan(0);
 const press=(label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function')[0].props.onPress();
 await renderer.act(async()=>press('돌아가기'));
 expect(navigation.goBack).toHaveBeenCalledTimes(1);
 expect(mockNavigate).not.toHaveBeenCalled();
 await renderer.act(async()=>press('예시 모드 끄기'));
 expect(isShowcase()).toBe(false);
 await renderer.act(async()=>tree.unmount());
});

test('허용한 화면(탭 묶음)은 그대로 그린다',async()=>{
 const navigation={canGoBack:()=>false,goBack:jest.fn(),popToTop:jest.fn()};
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(showcaseLayout({route:{name:'Main'},navigation,children:React.createElement(Text,null,'탭')}))});
 expect(tree.root.findByType(Text).props.children).toBe('탭');
 await renderer.act(async()=>tree.unmount());
});
