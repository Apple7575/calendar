// 긴 라디오 팟캐스트식 첫 화면·프로그램·회차 상세(스펙 1~4)와 들은 기록 저장.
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
const mockPlayer={listeners:new Set<()=>void>(),emit(){mockPlayer.listeners.forEach(fn=>fn())},state:snap() as any,start:jest.fn(async(..._a:any[])=>{}),seek:jest.fn(async(..._a:any[])=>{}),stop:jest.fn(async()=>{}),pause:jest.fn(async()=>{})};
jest.mock('../lib/longRadioPlayer',()=>({setLongRadioMediaTitle:()=>{},LONG_RATES:[1,1.25,1.5,1.75,2],longRadioClipFraction:()=>0,longRadioState:()=>mockPlayer.state,subscribeLongRadio:(fn:()=>void)=>{mockPlayer.listeners.add(fn);return()=>{mockPlayer.listeners.delete(fn)}},startLongRadio:(...a:any[])=>mockPlayer.start(...a),seekLongRadio:(...a:any[])=>mockPlayer.seek(...a),stopLongRadio:()=>mockPlayer.stop(),
 setLongRate:async()=>{},pauseLongRadio:()=>mockPlayer.pause(),playWordSound:async()=>{},resumeLongRadio:async()=>{},fakeLongResolver:()=>null,realLongResolver:()=>null}));
jest.mock('../lib/commuteRadioPlayer',()=>({stopRadio:async()=>{}}));

const AsyncStorage=require('@react-native-async-storage/async-storage');
const {n3Deck}=require('../lib/n3Deck');
const {emptyData,mergePublishedDeck}=require('../lib/routineModel');
const {setSwitchesForTest}=require('../lib/featureSwitches');
const {LongRadioScreen}=require('../features/routine/LongRadioScreen');
const {LongRadioWordPrep}=require('../features/routine/LongRadioWordPrep');
const store=require('../features/routine/radio/radioProgressStore');
const renderer=require('react-test-renderer');
const nav={goBack:jest.fn()};
const el=()=>React.createElement(LongRadioScreen,{navigation:nav,route:{}});
const now=new Date('2026-11-10T08:00:00+09:00');
const programs=()=>require('../lib/longRadio').longRadioPrograms();
const n2=(id:string)=>programs().find((p:any)=>p.id===id);

async function mount(e:React.ReactElement){let tree:any;await renderer.act(async()=>{tree=renderer.create(e)});return tree;}
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
const byLabel=(tree:any,label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function').at(-1);
const press=async(node:any)=>renderer.act(async()=>{node.props.onPress()});
/** 소개 글이 몇 줄인지 알려 준다(보이지 않는 사본의 onTextLayout). 2줄을 넘어야 더 보기가 나온다. */
const measureDesc=async(tree:any,lines:number)=>{const m=tree.root.findAll((n:any)=>n.props.testID==='program-desc-measure'&&typeof n.props.onTextLayout==='function')[0];await renderer.act(async()=>m.props.onTextLayout({nativeEvent:{lines:Array.from({length:lines},()=>({}))}}))};
const cards=(tree:any)=>tree.root.findAll((n:any)=>n.props.testID==='continue-card'&&typeof n.props.onPress==='function');
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>require('../features/routine/radio/radioSession').resetRadioSessionForTest());
beforeEach(async()=>{await AsyncStorage.clear();store.resetRadioProgressForTest();setSwitchesForTest({});mockPlayer.state=snap();[mockPlayer.start,mockPlayer.seek,mockPlayer.stop,mockPlayer.pause].forEach(f=>f.mockClear());mockRoutine.data=mergePublishedDeck(emptyData(),n3Deck,now);mockRoutine.dayKey='2026-11-10';});

test('library: no banner, big title; 이어 듣기 shows the episode being listened to first',async()=>{
 const ep=n2('n2-05');
 store.resetRadioProgressForTest({'n2-05':{pos:3,furthest:4,at:10}});
 const tree=await mount(el());
 const all=texts(tree).join(' ');
 expect(all).toContain('긴 라디오');expect(all).toContain('이어 듣기');expect(all).toContain('프로그램');
 expect(all).not.toContain('듣다 보면');expect(all).not.toContain('첫 에피소드 듣기');
 const first=cards(tree)[0];
 expect(first.props.accessibilityLabel).toBe(`${ep.title} 회차 상세`);
 expect(first.findAll((n:any)=>n.props.testID==='pill-progress').length).toBeGreaterThan(0);
 await renderer.act(async()=>tree.unmount());
});

test('tapping the pill plays from the saved position without opening the detail',async()=>{
 const ep=n2('n2-05');
 store.resetRadioProgressForTest({'n2-05':{pos:3,furthest:4,at:10}});
 const tree=await mount(el());
 await press(byLabel(tree,`${ep.title} 이어 듣기`));
 expect(mockPlayer.start).toHaveBeenCalledWith(ep.sentences,expect.anything(),3);
 expect(texts(tree).join(' ')).not.toContain('듣기 전 단어');
 await renderer.act(async()=>tree.unmount());
});

test('tapping a row opens the episode detail, which keeps 듣기 전 단어 and one big pill',async()=>{
 const tree=await mount(el());
 await press(byLabel(tree,'일본어 긴 라디오 · N2 프로그램 소개'));
 const ep=n2('n2-03');
 expect(texts(tree).join(' ')).toContain('에피소드');
 await press(byLabel(tree,`${ep.title} 회차 상세`));
 const all=texts(tree).join(' ');
 expect(all).toContain('듣기 전 단어');expect(all).not.toContain('대본과 함께 듣기');expect(all).not.toContain('상세 보기');
 expect(tree.root.findAllByType(LongRadioWordPrep)).toHaveLength(1);
 expect(mockPlayer.start).not.toHaveBeenCalled();
 await press(byLabel(tree,'이 에피소드 듣기'));
 expect(mockPlayer.start).toHaveBeenCalledWith(ep.sentences,expect.anything(),0);
 await press(byLabel(tree,'뒤로'));
 await measureDesc(tree,3);
 expect(byLabel(tree,'소개 더 보기')).toBeTruthy();
 await renderer.act(async()=>tree.unmount());
});

test('program page: big pill starts the first episode, 더 보기 expands the description',async()=>{
 const tree=await mount(el());
 await press(byLabel(tree,'일본어 긴 라디오 · N2 프로그램 소개'));
 expect(texts(tree).join(' ')).toContain('첫 회 듣기');
 expect(texts(tree).join(' ')).toContain('N2 · 일본어 · 에피소드');
 await measureDesc(tree,2);expect(byLabel(tree,'소개 더 보기')).toBeUndefined(); // 잘리지 않으면 더 보기 없음
 await measureDesc(tree,3);
 await press(byLabel(tree,'소개 더 보기'));expect(byLabel(tree,'소개 접기')).toBeTruthy();
 await press(byLabel(tree,'첫 회 듣기'));
 expect(mockPlayer.start).toHaveBeenCalledWith(n2('n2-01').sentences,expect.anything(),0);
 await renderer.act(async()=>tree.unmount());
});

test('+ button is kept and opens the link radio page',async()=>{
 const tree=await mount(el());
 await press(byLabel(tree,'링크로 새 라디오 만들기'));
 expect(texts(tree).join(' ')).toContain('AI로 대본 정리하기');
 const {StyleSheet}=require('react-native');
 const radios=tree.root.findAll((n:any)=>n.props.accessibilityRole==='radio'&&typeof n.props.onPress==='function');
 const border=(n:any)=>StyleSheet.flatten(n.props.style).borderColor;
 const checked=radios.filter((n:any)=>n.props.accessibilityState?.checked);expect(checked.length).toBeGreaterThan(0);expect(checked.every((n:any)=>border(n)==='#0a0')).toBe(true); // the chosen item: thin purple(primary) border
 expect(radios.filter((n:any)=>!n.props.accessibilityState?.checked).every((n:any)=>border(n)==='#ccc')).toBe(true);
 await renderer.act(async()=>tree.unmount());
});

test('player sentence changes are recorded; finishing the last sentence marks the episode done',async()=>{
 const ep=n2('n2-09');
 mockPlayer.state=snap({status:'playing',sentence:ep.sentences[3],index:3,total:ep.sentences.length});
 const tree=await mount(el());
 expect(store.radioProgressState()['n2-09']).toMatchObject({pos:3,furthest:4});
 const last=ep.sentences.length-1;
 mockPlayer.state=snap({status:'playing',sentence:ep.sentences[last],index:last,total:ep.sentences.length});await renderer.act(async()=>{mockPlayer.emit();tree.update(el())});
 mockPlayer.state=snap({endReason:'finished'});await renderer.act(async()=>{mockPlayer.emit();tree.update(el())});
 expect(store.radioProgressState()['n2-09']).toMatchObject({pos:0,furthest:ep.sentences.length});
 await renderer.act(async()=>tree.unmount());
 expect(JSON.parse(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY))['n2-09'].furthest).toBe(ep.sentences.length);
});

test('progress store: round trip through AsyncStorage; replaying keeps furthest',async()=>{
 store.recordRadioPosition('n2-01',4,30,100);
 store.recordRadioPosition('n2-01',0,30,200);
 expect(store.radioProgressState()['n2-01']).toEqual({pos:0,furthest:5,at:200});
 await store.flushRadioProgress();
 store.resetRadioProgressForTest({},false);
 await store.loadRadioProgress();
 expect(store.radioProgressState()).toEqual({'n2-01':{pos:0,furthest:5,at:200}});
});

test('progress store: corrupt saved value reads as empty',async()=>{
 await AsyncStorage.setItem(store.RADIO_PROGRESS_KEY,'{not json');
 store.resetRadioProgressForTest({},false);await store.loadRadioProgress();
 expect(store.radioProgressState()).toEqual({});
 await AsyncStorage.setItem(store.RADIO_PROGRESS_KEY,JSON.stringify({a:'x',b:{pos:-1,furthest:'9'}}));
 store.resetRadioProgressForTest({},false);await store.loadRadioProgress();
 expect(store.radioProgressState()).toEqual({});
});
