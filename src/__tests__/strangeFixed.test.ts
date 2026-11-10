// BL-90 (#64): 이상해요가 고쳐지면 알려 주기 — 번호는 기기마다 고정, 고친 줄은 복사에서 빠짐, 크게는 한 번만.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {addStrange,entryText,loadInbox,markFixedSeen,unseenFixed,unsentText,type StrangeEntry} from '../lib/strangeInbox';
import {fixedBuild,isStrangeCode,strangeCode} from '../lib/strangeFixed';

// 번호는 파이썬으로 따로 계산한 값: s-1=6FDRB, s-2=XLERT. s-3(C8ERB)은 아직 안 고친 항목.
jest.mock('../lib/strangeFixed',()=>({...jest.requireActual('../lib/strangeFixed'),STRANGE_FIXED:[{code:'6FDRB',build:57},{code:'XLERT',build:58}]}));
const mockSetString=jest.fn(async(_:string)=>true);
jest.mock('expo-clipboard',()=>({setStringAsync:(t:string)=>mockSetString(t)}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0}),SafeAreaView:require('react-native').View}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('../features/routine/BoriAnimation',()=>({BoriAnimation:()=>null}));
jest.mock('../lib/strangeCopy',()=>({strangeReportText:(where:string)=>`[이상해요] 2026-11-08 14:00\n누른 곳: ${where}`}));
const mockNavigate=jest.fn(),mockGoBack=jest.fn();
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate,goBack:mockGoBack,canGoBack:()=>true,addListener:()=>()=>{}}),useRoute:()=>({name:'StrangeList'})}));
const renderer=require('react-test-renderer');
const AsyncStorage=require('@react-native-async-storage/async-storage');

const entry=(i:number,over:Partial<StrangeEntry>={}):StrangeEntry=>({id:`s-${i}`,at:1000+i,where:'twofinger',screen:'Today',note:'',report:`r${i}`,state:'local',...over});
const texts=(tree:any)=>tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join('')).join(' | ');
const pressText=async(tree:any,label:string)=>{const b=tree.root.findAll((n:any)=>typeof n.props.onPress==='function'&&n.findAllByType(Text).some((t:any)=>[t.props.children].flat().join('').startsWith(label)))[0];if(!b)throw Error('no button '+label);await renderer.act(async()=>{await b.props.onPress();});};

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(async()=>{await AsyncStorage.clear();mockSetString.mockClear();});

describe('번호',()=>{
 it('같은 id는 언제나 같은 번호다(옛 항목을 다시 복사해도 같아야 PM 목록과 맞는다)',()=>{
  expect(strangeCode('s-1')).toBe('6FDRB');
  expect(strangeCode('s-2')).toBe('XLERT');
 });
 it('id가 없으면(복사만) 번호도 없고 고침도 찾지 않는다',()=>{
  expect(strangeCode('')).toBeNull();
  expect(fixedBuild(null,[{code:'6FDRB',build:57}])).toBeNull();
 });
 it('헷갈리는 글자·길이가 틀린 번호는 번호가 아니다',()=>{
  expect(isStrangeCode('6FDRB')).toBe(true);
  expect(isStrangeCode('6FDR')).toBe(false);
  expect(isStrangeCode('6FDRO')).toBe(false);
 });
 it('복사 글 첫 줄이 번호다',()=>{
  expect(entryText(entry(1,{note:'멈춰요'})).split('\n').slice(0,2)).toEqual(['번호: #6FDRB','메모: 멈춰요']);
 });
});

describe('실제 STRANGE_FIXED 목록 (PM이 손으로 더함)',()=>{
 const real:{code:string;build:number}[]=jest.requireActual('../lib/strangeFixed').STRANGE_FIXED;
 it('같은 번호를 두 번 넣지 않았다',()=>{
  expect(new Set(real.map(f=>f.code)).size).toBe(real.length);
 });
 it('번호 모양이 맞고 빌드는 양의 정수다',()=>{
  expect(real.filter(f=>!isStrangeCode(f.code)||!Number.isInteger(f.build)||f.build<1)).toEqual([]);
 });
});

describe('고친 줄',()=>{
 it('모두 복사에서 빠진다',()=>{
  const text=unsentText([entry(1,{note:'이미 해결'}),entry(3,{note:'아직 그대로'})]);
  expect(text).toContain('아직 그대로');
  expect(text).not.toContain('이미 해결');
  expect(text).not.toContain('#6FDRB');
 });
 it('보여 준 뒤에는 unseenFixed에서 빠지고, 다시 불러와도 그대로다',async()=>{
  await addStrange(entry(1));await addStrange(entry(3));
  expect(unseenFixed(await loadInbox()).map(e=>e.id)).toEqual(['s-1']);
  await markFixedSeen(['s-1']);
  expect(unseenFixed(await loadInbox())).toEqual([]);
 });
});

describe('목록·한 건 화면',()=>{
 const {ThemeProvider}=require('../theme/ThemeContext');
 const {StrangeListScreen,StrangeDetailScreen}=require('../features/routine/StrangeListScreen');
 const wrap=(el:React.ReactElement)=>React.createElement(ThemeProvider,null,el);
 // RN의 Jest 기본 화면은 fontScale 2라서, 기기 기본 글자(1)로 맞춰 둬요.
 const {Dimensions}=require('react-native'),jestWindow=Dimensions.get('window');
 beforeEach(()=>{Dimensions.set({window:{...jestWindow,fontScale:1},screen:jestWindow});});
 afterAll(()=>{Dimensions.set({window:jestWindow,screen:jestWindow});});
 const openList=async()=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(wrap(React.createElement(StrangeListScreen,{navigation:{navigate:mockNavigate},route:{name:'StrangeList'}})));});return tree;};
 it('고친 줄은 처음 열 때 한 번 크게 보이고, 다시 열면 칩만 남는다',async()=>{
  await addStrange(entry(1,{note:'저장 두 번'}));
  const first=await openList();
  expect(texts(first)).toContain('빌드 57에서 고쳤어요');
  expect(texts(first)).toContain('고침 · 빌드 57');
  await renderer.act(async()=>first.unmount());
  const second=await openList();
  expect(texts(second)).not.toContain('빌드 57에서 고쳤어요');
  expect(texts(second)).toContain('고침 · 빌드 57');
  await renderer.act(async()=>second.unmount());
 });
 it('글자를 크게(1.3배 이상) 쓰면 칩은 "고침"만, 스크린리더는 줄을 읽을 때 빌드 번호까지 듣는다 (Diana)',async()=>{
  await addStrange(entry(1,{note:'저장 두 번',fixedSeen:true}));
  Dimensions.set({window:{...jestWindow,fontScale:1.3},screen:jestWindow});
  const large=await openList();
  expect(texts(large)).toContain('고침');
  expect(texts(large)).not.toContain('고침 · 빌드 57');
  const row=large.root.findAll((n:any)=>n.props.testID==='strange-row:s-1'&&typeof n.props.accessibilityLabel==='string')[0];
  expect(row.props.accessibilityLabel).toContain('고침 빌드 57');
  await renderer.act(async()=>large.unmount());
  Dimensions.set({window:{...jestWindow,fontScale:1.29},screen:jestWindow});
  const normal=await openList();
  expect(texts(normal)).toContain('고침 · 빌드 57');
  await renderer.act(async()=>normal.unmount());
 });
 it('한 번에 여러 개를 고치면 한 줄로 묶어 개수와 빌드를 보여 준다',async()=>{
  await addStrange(entry(1));await addStrange(entry(2));
  const tree=await openList();
  expect(texts(tree)).toContain('이상해요 2개를 고쳤어요 (빌드 57·58)');
  await renderer.act(async()=>tree.unmount());
 });
 it('BL-104: 목록이 비어 있어도 마지막 검사 시각과 오류 횟수 한 줄이 보인다',async()=>{
  const empty=await openList();
  expect(texts(empty)).toContain('숫자 맞춰 보기: 아직 검사 전이에요 · 오류 0번');
  await renderer.act(async()=>empty.unmount());
  await AsyncStorage.setItem('strange.reconcile.status.v1',JSON.stringify({at:new Date().setHours(5,0,0,0),errors:2}));
  await addStrange(entry(3));
  const filled=await openList();
  expect(texts(filled)).toContain('숫자 맞춰 보기: 마지막 검사 오늘 05:00 · 오류 2번');
  await renderer.act(async()=>filled.unmount());
 });
 it('고친 게 없으면 알림이 없다',async()=>{
  await addStrange(entry(3));
  const tree=await openList();
  expect(texts(tree)).not.toContain('고쳤어요');
  expect(texts(tree)).not.toContain('고침');
  await renderer.act(async()=>tree.unmount());
 });
 it('"모두 복사" 개수에 고친 줄을 세지 않고, 고친 줄은 복사함으로 바꾸지 않는다',async()=>{
  await addStrange(entry(1));await addStrange(entry(3,{note:'아직'}));
  const tree=await openList();
  await pressText(tree,'안 보냄 1개 모두 복사');
  expect(mockSetString.mock.calls[0][0]).toContain('메모: 아직');
  const after=await loadInbox();
  expect(after.find(e=>e.id==='s-3')?.state).toBe('copied');
  expect(after.find(e=>e.id==='s-1')?.state).toBe('local');
  await renderer.act(async()=>tree.unmount());
 });
 it('한 건 화면: 번호와 고친 빌드를 보여 준다. 안 고친 건 번호만',async()=>{
  await addStrange(entry(1));await addStrange(entry(3));
  const open=async(id:string)=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(wrap(React.createElement(StrangeDetailScreen,{navigation:{navigate:mockNavigate,goBack:mockGoBack},route:{name:'StrangeDetail',params:{id}}})));});return tree;};
  const fixed=await open('s-1');
  expect(texts(fixed)).toContain('번호 #6FDRB');
  expect(texts(fixed)).toContain('빌드 57에서 고쳤어요');
  await renderer.act(async()=>fixed.unmount());
  const open3=await open('s-3');
  expect(texts(open3)).toContain('번호 #C8ERB');
  expect(texts(open3)).not.toContain('고쳤어요');
  await renderer.act(async()=>open3.unmount());
 });
});
