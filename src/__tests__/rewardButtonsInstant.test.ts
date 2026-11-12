// Decision #78: "이 행동 마쳤어요" and "공부 시작" move on at once. Real RoutineProvider: the phone is paid only from the disk, once.
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Alert} from 'react-native';
import {RoutineProvider,useRoutine} from '../features/routine/RoutineProvider';
import {GuidedRoutineScreen} from '../features/routine/GuidedRoutineScreen';
import {PriorityMissionCard} from '../features/routine/PriorityMissionCard';
import {emptyData,getDay,routineDay} from '../lib/routineModel';
import {savePriorityDay} from '../lib/priorityPlan';
import {getScreenTimeStatus,syncRoutineRewards} from '../lib/screenTime';

const mockNav={navigate:jest.fn(),popTo:jest.fn()};
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native',()=>({AppState:{currentState:'active',addEventListener:()=>({remove:jest.fn()})},Platform:{OS:'ios'},Alert:{alert:jest.fn()},View:'View',Text:'Text',Switch:'Switch',Modal:'Modal',Pressable:'Pressable',ScrollView:'ScrollView',useWindowDimensions:()=>({width:390,height:844,fontScale:1})}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true,useNavigation:()=>mockNav}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('expo-crypto',()=>({randomUUID:()=>'id'}));jest.mock('expo-document-picker',()=>({}));jest.mock('expo-file-system',()=>({File:class{}}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:new Proxy({},{get:()=>'#000'})}),ThemeOverride:({children}:any)=>children}));
jest.mock('../lib/haptics',()=>({tapSuccess:jest.fn()}));
jest.mock('../lib/breakAlarm',()=>({breakAlarmAt:()=>null,syncBreakAlarm:async()=>true,prepareBreakAlarm:async()=>null}));
jest.mock('../lib/screenTime',()=>({getScreenTimeStatus:jest.fn(),syncRoutineRewards:jest.fn(async()=>{}),syncFocusWindow:jest.fn(async()=>{}),syncRestWindow:jest.fn(async()=>{}),adjustStudyRewards:jest.fn(async()=>{}),runScreenTimeAction:jest.fn()}));
jest.mock('../lib/deckCloud',()=>({receiveDecks:async()=>[]}));jest.mock('../lib/learningCloud',()=>({receiveLearningSummaries:async()=>[]}));
jest.mock('../lib/routineBackup',()=>({isCloudAccount:()=>false,latestRoutineBackup:jest.fn(),uploadRoutineBackup:jest.fn()}));
jest.mock('../lib/streakWidgetStorage',()=>({writeStreakWidget:jest.fn()}));jest.mock('../lib/goalWidgetStorage',()=>({writeGoalWidget:jest.fn()}));jest.mock('../lib/appIconSync',()=>({syncAppIcon:jest.fn(async()=>{})}));
jest.mock('../features/routine/useRestAlarmSetting',()=>({useRestAlarmSetting:()=>[false]}));
jest.mock('../features/routine/useHideLockSubject',()=>({useHideLockSubject:()=>[false,()=>{},true]}));
jest.mock('../features/routine/AccountConnection',()=>({AccountConnection:()=>null}));
jest.mock('../features/routine/Celebration',()=>({celebrate:jest.fn()}));
jest.mock('../features/routine/CelebrationHero',()=>({CelebrationHero:()=>null}));
jest.mock('../features/routine/CelebrationSurface',()=>({CelebrationSurface:()=>null}));
jest.mock('../features/routine/useStudyFeedback',()=>({useStudyFeedback:()=>{}}));
jest.mock('../features/routine/useTimerScreenHold',()=>({useTimerScreenHold:()=>({leave:(fn:any)=>fn(),rotate:()=>{}})}));
jest.mock('../features/routine/experience',()=>({Segments:()=>null}));
jest.mock('../features/routine/StepHowToSheet',()=>({StepHowToSheet:()=>null}));
jest.mock('../features/routine/TimerFace',()=>({TimerFace:({children}:any)=>children}));
jest.mock('../features/routine/FriendNudgeBubble',()=>({FriendNudgeBubble:()=>null,useNudgeClosed:()=>({closed:[],close:()=>{}})}));
jest.mock('../features/routine/QuitAsk',()=>({QuitAsk:()=>null,useQuitQuestion:()=>null}));
jest.mock('../features/routine/PriorityMissionView',()=>({PriorityMissionView:(p:any)=>{(globalThis as any).mission=p;return null;}}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),press=({label,onPress,disabled}:any)=>R.createElement('Text',{testID:'press',press:label,onPress,disabled},label),box=({children}:any)=>R.createElement('View',null,children);
 return {Action:press,Link:press,IconAction:press,Copy:box,CardView:box,Notice:box,Progress:()=>null,CharacterPeek:()=>null,Page:({children,footer}:any)=>R.createElement('View',null,children,footer),u:{row:{},between:{}}};
});

const renderer=require('react-test-renderer'),uid='reward-now',storage=`routine.v1.${uid}`;
const g=globalThis as any,setItem=AsyncStorage.setItem as jest.Mock,realSetItem=setItem.getMockImplementation()!;
const gate={held:false,fail:false,waiting:[] as (()=>void)[]};
let value:ReturnType<typeof useRoutine>;
function Probe(){value=useRoutine();return null;}
const navigation={goBack:jest.fn(),replace:jest.fn(),popTo:jest.fn(),navigate:jest.fn(),isFocused:()=>true};
const guided=()=>React.createElement(GuidedRoutineScreen,{key:'g',route:{params:{slot:'morning'}},navigation} as any);
async function mount(extra:React.ReactElement=guided()){let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RoutineProvider,{userId:uid,children:[React.createElement(Probe,{key:'p'}),extra]}));});return tree;}
const disk=async()=>JSON.parse((await AsyncStorage.getItem(storage))!);
const advance=(ms=500)=>renderer.act(async()=>{jest.advanceTimersByTime(ms);});
const release=()=>renderer.act(async()=>{const go=gate.waiting.splice(0);go.forEach(f=>f());});
const settle=async()=>{for(let i=0;i<4;i++){await advance(1);await release();}};
const buttons=(tree:any,test:RegExp)=>tree.root.findAll((n:any)=>n.props.testID==='press'&&test.test(String(n.props.press))&&n.props.onPress);
const press=async(tree:any,test:RegExp)=>{const b=buttons(tree,test)[0];if(!b)throw new Error('no button '+test);await renderer.act(async()=>{b.props.onPress();});};
const today=()=>getDay(value.data,value.dayKey);
const phoneMorning=()=>(syncRoutineRewards as jest.Mock).mock.calls.map(c=>c[1]?.morning??0);
const DONE=/이 행동 마쳤어요/,START=/루틴 시작/;
const stepsLeft=()=>{const d=today();return d.morning.filter(Boolean).length;};
async function finishAll(tree:any){let guard=0;await press(tree,START);while(buttons(tree,DONE).length&&guard++<12){await advance();await press(tree,DONE);await advance();}}

let clockStep=0;
beforeEach(async()=>{
 jest.useFakeTimers();jest.setSystemTime(Date.now()+60_000*++clockStep);await AsyncStorage.clear();jest.clearAllMocks();g.IS_REACT_ACT_ENVIRONMENT=true;
 gate.held=false;gate.fail=false;gate.waiting=[];
 setItem.mockImplementation((k:string,v:string)=>{if(gate.fail&&k===storage)return Promise.reject(new Error('disk full'));if(gate.held&&k===storage)return new Promise<void>(res=>gate.waiting.push(()=>{void realSetItem(k,v).then(()=>res());}));return realSetItem(k,v);});
 (getScreenTimeStatus as jest.Mock).mockResolvedValue({policyVersion:2,enabled:true,authorized:true,rewardMode:true});
 await realSetItem(storage,JSON.stringify(emptyData()));
});
afterEach(()=>{setItem.mockImplementation(realSetItem);jest.useRealTimers();});

describe('이 행동 마쳤어요',()=>{
 test('the next step shows while the disk has not moved',async()=>{
  const tree=await mount();await settle();await press(tree,START);await settle();
  gate.held=true;
  await press(tree,DONE);
  expect(stepsLeft()).toBe(1);
  expect(getDay(await disk(),value.dayKey).morning.filter(Boolean).length).toBe(0);
  await settle();
  expect(getDay(await disk(),value.dayKey).morning.filter(Boolean).length).toBe(1);
  await renderer.act(async()=>tree.unmount());
 });

 test('a double tap finishes one step, not two',async()=>{
  const tree=await mount();await settle();await press(tree,START);await settle();
  await press(tree,DONE);await press(tree,DONE);
  expect(stepsLeft()).toBe(1);
  await renderer.act(async()=>tree.unmount());
 });

 test('the last step: nothing reaches the phone and no reward screen until the disk has it, then once',async()=>{
  const tree=await mount();await settle();
  gate.held=true;(syncRoutineRewards as jest.Mock).mockClear();
  await finishAll(tree);
  const paid=today().paid.morning;
  expect(paid).toBeGreaterThan(0);
  expect(Math.max(0,...phoneMorning())).toBe(0);
  expect(navigation.replace).not.toHaveBeenCalled();
  await settle();await advance();
  expect(getDay(await disk(),value.dayKey).paid.morning).toBe(paid);
  expect(navigation.replace.mock.calls.filter(c=>c[0]==='RoutineReward')).toHaveLength(1);
  expect(navigation.replace.mock.calls[0][1].added).toBe(paid);
  expect(Math.max(...phoneMorning())).toBe(paid);
  await renderer.act(async()=>tree.unmount());
 });

 test('a failed save takes the step and the minutes back and says so; the phone hears nothing',async()=>{
  const tree=await mount();await settle();await press(tree,START);await settle();
  (syncRoutineRewards as jest.Mock).mockClear();gate.fail=true;
  await press(tree,DONE);
  expect(stepsLeft()).toBe(1);
  await settle();
  expect(stepsLeft()).toBe(0);
  expect(Alert.alert).toHaveBeenCalledTimes(1);
  expect(Math.max(0,...phoneMorning())).toBe(0);
  await renderer.act(async()=>tree.unmount());
 });

 test('killed before the write: nothing was paid, and doing it again pays once',async()=>{
  const first=await mount();await settle();
  gate.held=true;(syncRoutineRewards as jest.Mock).mockClear();
  await finishAll(first);
  const paid=today().paid.morning;expect(paid).toBeGreaterThan(0);
  await renderer.act(async()=>first.unmount());
  gate.waiting=[];gate.held=false;
  expect(getDay(await disk(),routineDay()).paid.morning).toBe(0);
  expect(Math.max(0,...phoneMorning())).toBe(0);
  const second=await mount();await settle();
  expect(today().paid.morning).toBe(0);
  await finishAll(second);await settle();await advance();
  expect(today().paid.morning).toBe(paid);
  expect(getDay(await disk(),value.dayKey).paid.morning).toBe(paid);
  expect(Math.max(...phoneMorning())).toBe(paid);
  await renderer.act(async()=>second.unmount());
 });

 test('killed after the write, before the phone heard: the same total is sent after opening, never more',async()=>{
  const first=await mount();await settle();
  await finishAll(first);await settle();await advance();
  const paid=today().paid.morning;
  await renderer.act(async()=>first.unmount());
  (syncRoutineRewards as jest.Mock).mockClear();
  const second=await mount();await settle();
  expect(today().paid.morning).toBe(paid);
  expect(new Set(phoneMorning())).toEqual(new Set([paid]));
  await renderer.act(async()=>second.unmount());
 });
});

describe('공부 시작',()=>{
 const task=(id:string)=>({id,subject:'수능',action:'기출 1번',preparation:'',target:'',minimum:120});
 const seed=async()=>{const key=routineDay();await realSetItem(storage,JSON.stringify(savePriorityDay(emptyData(),key,[task('a')] as any)));};
 const card=()=>React.createElement(PriorityMissionCard,{key:'m'});
 const start=()=>renderer.act(async()=>{g.mission.onStart('a');});

 test('the timer opens on the press, with the timer already there, while the disk has not moved',async()=>{
  await seed();const tree=await mount(card());await settle();
  gate.held=true;
  await start();
  expect(mockNav.navigate.mock.calls).toEqual([['FocusTimer']]);
  expect(value.data.bookTimer?.phase).toBe('focus');
  expect((await disk()).bookTimer).toBeUndefined();
  await settle();
  expect((await disk()).bookTimer.phase).toBe('focus');
  await renderer.act(async()=>tree.unmount());
 });

 test('a double tap opens one timer',async()=>{
  await seed();const tree=await mount(card());await settle();
  await renderer.act(async()=>{g.mission.onStart('a');g.mission.onStart('a');});
  expect(mockNav.navigate.mock.calls).toEqual([['FocusTimer']]);
  await renderer.act(async()=>tree.unmount());
 });

 test('a failed save takes the timer back, leaves the timer screen and says so',async()=>{
  await seed();const tree=await mount(card());await settle();
  gate.fail=true;
  await start();
  expect(value.data.bookTimer?.phase).toBe('focus');
  await settle();
  expect(value.data.bookTimer).toBeUndefined();
  expect(mockNav.popTo).toHaveBeenCalledWith('Main',{screen:'Today'});
  expect(Alert.alert).toHaveBeenCalledTimes(1);
  await renderer.act(async()=>tree.unmount());
 });

 test('the reward screen comes only after the save, over the timer already open',async()=>{
  await seed();const tree=await mount(card());await settle();
  gate.held=true;
  await start();
  const reward=mockNav.navigate.mock.calls.filter(c=>c[0]==='EarnedReward');
  expect(reward).toEqual([]);
  await settle();
  for(const c of mockNav.navigate.mock.calls.filter(n=>n[0]==='EarnedReward'))expect(c[1].continueTo).toBe('FocusTimer');
  expect(mockNav.navigate.mock.calls[0][0]).toBe('FocusTimer');
  await renderer.act(async()=>tree.unmount());
 });
});
