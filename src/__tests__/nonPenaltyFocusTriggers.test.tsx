const mockFeedback={show:jest.fn(()=>true),dismiss:jest.fn(),active:false,block:()=>()=>{}};
const mockNav={navigate:jest.fn(),replace:jest.fn(),popTo:jest.fn()};
let mockData:any,mockFail=false,mockHeld=false,mockPending:Array<()=>void>=[],mockClockProps:any;
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../features/routine/ExperienceFeedbackProvider',()=>({useExperienceFeedback:()=>mockFeedback}));
jest.mock('react-native',()=>({View:'View',Text:'Text',useWindowDimensions:()=>({width:390,height:844,fontScale:1})}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNav,useIsFocused:()=>true}));
jest.mock('expo-crypto',()=>({randomUUID:()=>`id-${mockNextId++}`}));let mockNextId=0;
jest.mock('expo-status-bar',()=>({StatusBar:()=>null}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#fff',background:'#000',primary:'#aaf',border:'#aaa',card:'#222'}})}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:mockData,dayKey:'2026-11-11',ready:true,readSaved:()=>mockData,update:(fn:any)=>new Promise<void>((resolve,reject)=>{
 const save=()=>{if(mockFail){reject(Error('disk'));return;}try{mockData=fn(mockData);resolve();}catch(e){reject(e);}};if(mockHeld)mockPending.push(save);else save();
})})}));
jest.mock('../features/routine/ui',()=>{const R=require('react');const Box=({children}:any)=>R.createElement('View',null,children);return {Action:(p:any)=>R.createElement('Action',p),CardView:Box,CharacterPeek:()=>null,Choice:()=>null,Copy:Box,Field:()=>null,Link:()=>null,Notice:Box};});
jest.mock('../features/routine/MascotBubble',()=>({MascotBubble:()=>null}));
jest.mock('../features/routine/FeatureBoundary',()=>({FeatureBoundary:({children}:any)=>children}));
jest.mock('../features/routine/FocusParking',()=>({ParkingStudyCard:()=>null}));
jest.mock('../features/routine/DeskPhoto',()=>({DeskPhotoMorningRow:()=>null}));
jest.mock('../lib/focusQuestions',()=>({loadFocusQuestions:async()=>{},takeFocusQuestion:()=>null}));
jest.mock('../features/routine/useTimerScreenHold',()=>({useTimerScreenHold:()=>({rotate:()=>{},leave:(fn:any)=>fn()})}));
jest.mock('../lib/focusNoiseScreen',()=>({setFocusTimerInFront:()=>{}}));
jest.mock('../features/routine/useRestAlarmSetting',()=>({useRestAlarmSetting:()=>[false,()=>{}]}));
jest.mock('../features/routine/useRestAlarmRinging',()=>({useRestAlarmRinging:()=>false}));
jest.mock('../lib/restAlarmState',()=>({stopRingingRestAlarm:()=>{}}));
jest.mock('../features/routine/FocusClock',()=>({FocusClock:(p:any)=>{mockClockProps=p;return null;}}));
jest.mock('../features/routine/RewardUseToggle',()=>({useRewardUse:()=>({busy:false,on:false,wallet:{balance:0},native:null,change:async()=>{}})}));
jest.mock('../features/routine/FocusMascot',()=>({FocusMascot:()=>null}));
jest.mock('../features/routine/useStudyFeedback',()=>({useStudyFeedback:()=>{}}));
jest.mock('../lib/useGate',()=>({GATE_ENABLED:false,gateTimerButton:()=>null,loadPassMinutes:async()=>{},onPassMinutes:()=>()=>{},passMinutes:()=>0}));
import React from 'react';
import {emptyData} from '../lib/routineModel';
import {saveFocusPlan,startBookTimer} from '../lib/bookStudy';
import {FocusStart} from '../features/routine/FocusRampStart';
import {FocusTimerScreen} from '../features/routine/FocusTimerScreen';
const renderer=require('react-test-renderer');
const at=new Date('2026-11-11T09:00:00+09:00').getTime();
beforeEach(()=>{jest.useFakeTimers();jest.setSystemTime(at);(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;jest.clearAllMocks();mockFeedback.active=false;mockNextId=0;mockFail=false;mockHeld=false;mockPending=[];mockData=saveFocusPlan(emptyData(),'plan','일본어','기출 한 문제 읽기',at);});
afterEach(()=>jest.useRealTimers());
async function mount(type:any){let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(type,{navigation:mockNav,route:{}}));});return tree;}
const click=async(fn:any)=>renderer.act(async()=>{fn();});
const flush=async()=>renderer.act(async()=>{mockPending.splice(0).forEach(fn=>fn());});
test('actual focus start button waits for saved timer and immediate close never mutates data',async()=>{
 const tree=await mount(FocusStart);mockHeld=true;
 const begin=tree.root.findAllByType('Action').find((n:any)=>n.props.label.includes('집중 시작')).props.onPress;await click(()=>{begin();begin();});
 expect(mockFeedback.show).not.toHaveBeenCalled();await flush();expect(mockFeedback.show).toHaveBeenCalledTimes(1);
 const event=(mockFeedback.show.mock.calls as any)[0][0];expect(event).toMatchObject({kind:'focus-start',key:'focus-start:'+mockData.bookTimer.id,result:'기출 한 문제 읽기'});
 const before=JSON.stringify(mockData);event.next.onPress();expect(JSON.stringify(mockData)).toBe(before);await renderer.act(async()=>tree.unmount());
});
test('failed focus start does not show success',async()=>{
 const tree=await mount(FocusStart);mockFail=true;await click(tree.root.findAllByType('Action').find((n:any)=>n.props.label.includes('집중 시작')).props.onPress);
 expect(mockFeedback.show).not.toHaveBeenCalled();expect(mockData.bookTimer).toBeUndefined();await renderer.act(async()=>tree.unmount());
});
function earnedFocus(){mockData=startBookTimer(mockData,'timer','일본어',at,120);jest.setSystemTime(at+121000);}
test('actual rest button shows one persisted transition even when pressed twice',async()=>{
 earnedFocus();const tree=await mount(FocusTimerScreen);expect(mockClockProps.onBreak).toBeDefined();mockHeld=true;
 await click(()=>{mockClockProps.onBreak();mockClockProps.onBreak();});expect(mockFeedback.show).not.toHaveBeenCalled();await flush();
 expect(mockData.bookTimer.phase).toBe('break');expect(mockFeedback.show).toHaveBeenCalledTimes(1);
 const event=(mockFeedback.show.mock.calls as any)[0][0];expect(event).toMatchObject({kind:'focus-rest',key:'focus-rest:timer',result:expect.stringContaining('쉬는 시간')});
 const before=JSON.stringify(mockData);event.next.onPress();expect(JSON.stringify(mockData)).toBe(before);await renderer.act(async()=>tree.unmount());
});
test('failed rest and leaving before its save show no rest result',async()=>{
 earnedFocus();let tree=await mount(FocusTimerScreen);mockFail=true;await click(mockClockProps.onBreak);expect(mockFeedback.show).not.toHaveBeenCalled();expect(mockData.bookTimer.phase).toBe('focus');await renderer.act(async()=>tree.unmount());
 mockFail=false;tree=await mount(FocusTimerScreen);mockHeld=true;await click(mockClockProps.onBreak);await renderer.act(async()=>tree.unmount());await flush();expect(mockFeedback.show).not.toHaveBeenCalled();
});

test('reopening the active focus only opens its timer without another introduction',async()=>{
 mockData=startBookTimer(mockData,'active','일본어',at,120);const tree=await mount(FocusStart);
 await click(tree.root.findAllByType('Action').find((n:any)=>n.props.label==='큰 타이머 열기').props.onPress);
 expect(mockFeedback.show).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});

test('the focus timer does not mount its background Lottie while an experience is active',async()=>{
 earnedFocus();mockFeedback.active=true;const tree=await mount(FocusTimerScreen);expect(mockClockProps.character(200)).toBeNull();await renderer.act(async()=>tree.unmount());
});
