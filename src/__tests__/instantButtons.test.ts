// BL-130, rendered: the press moves the screen while the save is still stuck.
import React from 'react';
import {Alert} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

const mockState:{value:any}={value:null};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockState.value}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true,useNavigation:()=>({})}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:new Proxy({},{get:()=>'#000'})}),ThemeOverride:({children}:any)=>children}));
jest.mock('../lib/haptics',()=>({tapSuccess:jest.fn()}));
jest.mock('../lib/screenTime',()=>({runScreenTimeAction:jest.fn(),syncRoutineRewards:jest.fn()}));
jest.mock('../features/routine/Celebration',()=>({celebrate:jest.fn()}));
jest.mock('../features/routine/CelebrationHero',()=>({CelebrationHero:()=>null}));
jest.mock('../features/routine/CelebrationSurface',()=>({CelebrationSurface:()=>null}));
jest.mock('../features/routine/useStudyFeedback',()=>({useStudyFeedback:()=>{}}));
jest.mock('../features/routine/useTimerScreenHold',()=>({useTimerScreenHold:()=>({leave:(fn:any)=>fn(),rotate:()=>{}})}));
jest.mock('../features/routine/experience',()=>({Segments:()=>null}));
jest.mock('../features/routine/TimerFace',()=>({TimerFace:({children}:any)=>children}));
jest.mock('../features/routine/ReservationKeepCard',()=>({ReservationKeepCard:()=>null}),{virtual:true});
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View,TextInput}=require('react-native');
 const press=({label,onPress,disabled}:any)=>R.createElement(Text,{testID:'press',press:label,onPress,disabled},label);
 const box=({children}:any)=>R.createElement(View,null,children);
 return {Action:press,Link:press,IconAction:press,Copy:({children}:any)=>R.createElement(Text,null,children),CardView:box,Notice:box,Progress:()=>null,CharacterPeek:()=>null,Field:(p:any)=>R.createElement(TextInput,p),
  Page:({children,footer,right}:any)=>R.createElement(View,null,right,children,footer),u:{row:{},between:{}}};
});

const {emptyData,routineDay}=require('../lib/routineModel');
const {GuidedRoutineScreen}=require('../features/routine/GuidedRoutineScreen');
const {NextStudyScreen}=require('../features/routine/NextStudyScreen');
const {WordMemoEditor}=require('../features/routine/WordMemoEditor');
const renderer=require('react-test-renderer');

const stuck=()=>new Promise<void>(()=>{});
function routine(data:any,updateNow?:any){
 const value:any={data,dayKey:routineDay(),ready:true,native:null,refreshNative:async()=>{},readSaved:()=>value.data,
  update:jest.fn(stuck),
  updateNow:jest.fn(updateNow??((fn:any)=>{value.data=fn(value.data);return stuck();}))};
 mockState.value=value;return value;
}
const tap=async(tree:any,render:()=>any,label:string)=>{
 const b=tree.root.findAll((n:any)=>n.props.testID==='press'&&n.props.press===label&&n.props.onPress)[0];
 if(!b)throw new Error('no '+label);
 await renderer.act(async()=>{b.props.onPress();});
 await renderer.act(async()=>{tree.update(render());});
};
const has=(tree:any,label:string)=>tree.root.findAll((n:any)=>n.props.testID==='press'&&n.props.press===label).length>0;
const flush=()=>renderer.act(async()=>{await Promise.resolve();await Promise.resolve();});

beforeAll(()=>warmRender(()=>React.createElement('View')),WARM_TIMEOUT);
beforeEach(()=>{jest.clearAllMocks();jest.spyOn(Alert,'alert').mockImplementation(()=>{});});

describe('guided routine',()=>{
 test('BL-13: Today exit keeps the started timer and does not complete or pay a step',async()=>{
  const r=routine(emptyData()),navigation={goBack:jest.fn(),replace:jest.fn(),popTo:jest.fn(),navigate:jest.fn(),isFocused:()=>true};
  const make=()=>React.createElement(GuidedRoutineScreen,{route:{params:{slot:'morning'}},navigation} as any);let tree:any;
  await renderer.act(async()=>{tree=renderer.create(make())});
  const start=tree.root.findAll((n:any)=>n.props.testID==='press'&&/루틴 시작/.test(String(n.props.press)))[0];
  await renderer.act(async()=>{start.props.onPress();tree.update(make())});
  const snapshot=JSON.stringify(r.data);
  await tap(tree,make,'오늘로');
  expect(navigation.popTo).toHaveBeenCalledWith('Main',{screen:'Today'});
  expect(navigation.goBack).not.toHaveBeenCalled();expect(JSON.stringify(r.data)).toBe(snapshot);
  expect(r.update).not.toHaveBeenCalled();
  await renderer.act(async()=>tree.unmount());
 });
 const element=()=>React.createElement(GuidedRoutineScreen,{route:{params:{slot:'morning'}},navigation:{goBack:jest.fn(),replace:jest.fn(),popTo:jest.fn(),navigate:jest.fn(),isFocused:()=>true}} as any);
 async function open(){let tree:any;await renderer.act(async()=>{tree=renderer.create(element());});return tree;}
 const startLabel=(tree:any)=>tree.root.findAll((n:any)=>n.props.testID==='press'&&/루틴 시작/.test(String(n.props.press)))[0].props.press;

 test('start and stop move on while nothing has reached the disk',async()=>{
  const r=routine(emptyData());const tree=await open();
  await tap(tree,element,startLabel(tree));
  expect(r.updateNow).toHaveBeenCalledTimes(1);
  expect(r.update).not.toHaveBeenCalled();
  expect(has(tree,'타이머 멈추기')).toBe(true);
  await tap(tree,element,'타이머 멈추기');
  expect(has(tree,'타이머 이어가기')).toBe(true);
  expect(r.update).not.toHaveBeenCalled();
  await renderer.act(async()=>tree.unmount());
 });

 test('choosing a level still waits for the disk, because it can pay',()=>{
  const src=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/GuidedRoutineScreen.tsx'),'utf8');
  expect(src).toContain('const saved=await runSaved(s=>{let next=withDay');
 });
});

describe('next study',()=>{
 const navigation={goBack:jest.fn()};
 const element=()=>React.createElement(NextStudyScreen,{route:{params:{id:'now'}},navigation} as any);
 const asked=()=>({...emptyData(),studyReservations:[{id:'now',subject:'수능',askedAt:Date.now()}]});
 const first=(tree:any)=>tree.root.findAll((n:any)=>n.props.testID==='press'&&n.props.press!=='닫기'&&n.props.onPress)[0];

 test('choosing closes the screen before the save is done, and a double tap closes it once',async()=>{
  const r=routine(asked());let tree:any;await renderer.act(async()=>{tree=renderer.create(element());});
  const b=first(tree);
  await renderer.act(async()=>{b.props.onPress();b.props.onPress();});
  expect(navigation.goBack).toHaveBeenCalledTimes(1);
  expect(r.updateNow).toHaveBeenCalledTimes(1);
  await renderer.act(async()=>tree.unmount());
 });

 test('a refused choice stays on the screen and says why',async()=>{
  routine(asked(),()=>{throw new Error('오늘 알림은 다 썼어요.');});
  let tree:any;await renderer.act(async()=>{tree=renderer.create(element());});
  await renderer.act(async()=>{first(tree).props.onPress();});
  expect(navigation.goBack).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenCalledTimes(1);
  await renderer.act(async()=>tree.unmount());
 });
});

describe('word memo',()=>{
 const word={id:'w',front:'a',back:'b'};
 const element=()=>React.createElement(WordMemoEditor,{word} as any);
 const box=(tree:any)=>tree.root.findByType(require('react-native').TextInput);

 test('closes at once, and a failed save opens the box again with the words still in it',async()=>{
  let fail:(e:Error)=>void=()=>{};
  routine({...emptyData(),words:[word]},()=>new Promise<void>((_,no)=>{fail=no;}));
  let tree:any;await renderer.act(async()=>{tree=renderer.create(element());});
  await tap(tree,element,'메모 쓰기');
  await renderer.act(async()=>{box(tree).props.onChangeText('헷갈림');});
  await tap(tree,element,'메모 저장');
  expect(has(tree,'메모 저장')).toBe(false);
  await renderer.act(async()=>{fail(new Error('disk full'));});
  await flush();
  expect(has(tree,'메모 저장')).toBe(true);
  expect(box(tree).props.value).toBe('헷갈림');
  await renderer.act(async()=>tree.unmount());
 });
});
