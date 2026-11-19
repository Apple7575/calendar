// #RRUWM: 긴 라디오를 틀어 둔 채 프로그램 소개·목록에 있을 때 문장이 넘어가도 "불러오는 중이에요"가 깜빡이지 않는다.
// #9ULLG: 전체 플레이어 ⏮은 첫 문장에서도 눌리고, 고르는 일(처음부터/이전)은 플레이어의 previousLongRadio가 맡는다.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('expo-blur',()=>{const R=require('react'),{View}=require('react-native');return {BlurView:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('expo-linear-gradient',()=>{const R=require('react'),{View}=require('react-native');return {LinearGradient:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>({isDark:true,colors:{text:'#000',primary:'#0a0',primarySoft:'#cfc',border:'#ccc',card:'#fff',surface:'#fff',textMuted:'#666',background:'#000'}})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 return {Icon:()=>null,CardView:box,Page:({title,children,footer}:any)=>R.createElement(View,null,R.createElement(Text,null,title),children,footer),Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),
  Action:({label,accessibilityLabel,disabled,onPress}:any)=>R.createElement(Text,{testID:'action',accessibilityLabel,disabled,onPress:disabled?undefined:onPress},label),Link:({label,onPress}:any)=>R.createElement(Text,{testID:'link',onPress},label)};
});
jest.mock('../features/routine/RadioShadowing',()=>({RadioShadowing:()=>null}));
jest.mock('../features/routine/experience',()=>{const R=require('react'),{Text}=require('react-native');return {MenuRow:({title,onPress}:any)=>R.createElement(Text,{onPress},title)};});
const mockRoutine:{data:any;dayKey:string}={data:{},dayKey:''};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const snap=(o:any={})=>({status:'idle',index:0,total:51,sentence:null,stalled:false,keepFailed:false,rate:1,endReason:null,...o});
const mockPlayer={listeners:new Set<()=>void>(),emit(){mockPlayer.listeners.forEach(fn=>fn())},state:snap() as any,start:jest.fn(async(..._a:any[])=>{}),seek:jest.fn(async(..._a:any[])=>{}),stop:jest.fn(async()=>{}),pause:jest.fn(async()=>{}),previous:jest.fn(async()=>{})};
jest.mock('../lib/longRadioPlayer',()=>({setLongRadioMediaTitle:()=>{},LONG_RATES:[1,1.25,1.5,1.75,2],longRadioClipFraction:()=>0,longRadioState:()=>mockPlayer.state,subscribeLongRadio:(fn:()=>void)=>{mockPlayer.listeners.add(fn);return()=>{mockPlayer.listeners.delete(fn)}},startLongRadio:(...a:any[])=>mockPlayer.start(...a),seekLongRadio:(...a:any[])=>mockPlayer.seek(...a),stopLongRadio:()=>mockPlayer.stop(),previousLongRadio:()=>mockPlayer.previous(),
 setLongRate:async()=>{},pauseLongRadio:()=>mockPlayer.pause(),playWordSound:async()=>{},resumeLongRadio:async()=>{},fakeLongResolver:()=>null,realLongResolver:()=>null}));
jest.mock('../lib/commuteRadioPlayer',()=>({stopRadio:async()=>{}}));

const AsyncStorage=require('@react-native-async-storage/async-storage');
const {n3Deck}=require('../lib/n3Deck');
const {emptyData,mergePublishedDeck}=require('../lib/routineModel');
const {setSwitchesForTest}=require('../lib/featureSwitches');
const {LongRadioScreen}=require('../features/routine/LongRadioScreen');
const store=require('../features/routine/radio/radioProgressStore');
const {LOADING_SHOW_AFTER_MS}=require('../features/routine/radio/radioLoading');
const renderer=require('react-test-renderer');
const nav={goBack:jest.fn()};
const el=()=>React.createElement(LongRadioScreen,{navigation:nav,route:{}});
const now=new Date('2026-11-10T08:00:00+09:00');
const programs=()=>require('../lib/longRadio').longRadioPrograms();
const ep=()=>programs().find((p:any)=>p.id==='ep01')??programs()[0];

async function mount(e:React.ReactElement){let tree:any;await renderer.act(async()=>{tree=renderer.create(e)});return tree;}
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join('')).join(' ');
const byLabel=(tree:any,label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function').at(-1);
const press=async(node:any)=>renderer.act(async()=>{node.props.onPress()});
const update=async(tree:any,state:any)=>{mockPlayer.state=state;await renderer.act(async()=>{mockPlayer.emit()})};
const wait=(ms:number)=>renderer.act(async()=>{await new Promise(r=>setTimeout(r,ms))});
const playingAt=(p:any,index:number,o:any={})=>snap({status:'playing',sentence:p.sentences[index],index,total:p.sentences.length,loading:false,starting:false,error:null,...o});
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>require('../features/routine/radio/radioSession').resetRadioSessionForTest());
beforeEach(async()=>{await AsyncStorage.clear();store.resetRadioProgressForTest();setSwitchesForTest({});mockPlayer.state=snap();[mockPlayer.start,mockPlayer.seek,mockPlayer.stop,mockPlayer.pause,mockPlayer.previous].forEach(f=>f.mockClear());mockRoutine.data=mergePublishedDeck(emptyData(),n3Deck,now);mockRoutine.dayKey='2026-11-10';});

test('프로그램 소개: 문장에서 문장으로 넘어가는 loading은 "불러오는 중"을 그리지 않는다',async()=>{
 const tree=await mount(el());
 await press(byLabel(tree,'일본어 긴 라디오 · N2 프로그램 소개'));
 const p=ep();await update(tree,playingAt(p,0));
 const before=texts(tree);expect(before).not.toContain('불러오는 중');
 // 문장 끝 → 다음 문장 불러오는 동안(플레이어 loading=true, 시작 아님)
 await update(tree,playingAt(p,0,{loading:true}));expect(texts(tree)).not.toContain('불러오는 중');
 await wait(LOADING_SHOW_AFTER_MS+80);expect(texts(tree)).not.toContain('불러오는 중');
 await update(tree,playingAt(p,1,{loading:true}));expect(texts(tree)).not.toContain('불러오는 중');
 await update(tree,playingAt(p,1));expect(texts(tree)).not.toContain('불러오는 중');
 await renderer.act(async()=>tree.unmount());
});

test('회차 시작 불러오기는 잠깐이면 안 보이고, 400ms 넘게 걸릴 때만 보인다',async()=>{
 const tree=await mount(el());
 await press(byLabel(tree,'일본어 긴 라디오 · N2 프로그램 소개'));
 const p=ep();await update(tree,playingAt(p,0,{loading:true,starting:true}));
 expect(texts(tree)).not.toContain('불러오는 중'); // 바로는 안 보임(빠른 시작은 깜빡임 없음)
 await wait(LOADING_SHOW_AFTER_MS+80);expect(texts(tree)).toContain('불러오는 중이에요');
 await update(tree,playingAt(p,0));expect(texts(tree)).not.toContain('불러오는 중');
 await renderer.act(async()=>tree.unmount());
});

test('전체 플레이어 ⏮: 첫 문장에서도 눌리고 previousLongRadio를 부른다',async()=>{
 const p=ep();mockPlayer.state=playingAt(p,0);
 const tree=await mount(el());
 const prev=byLabel(tree,'이전 문장');expect(prev.props.disabled).toBe(false);expect(prev.props.accessibilityHint).toContain('2초');
 await press(prev);expect(mockPlayer.previous).toHaveBeenCalledTimes(1);expect(mockPlayer.seek).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});
