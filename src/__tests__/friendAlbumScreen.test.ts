// BL-79: 앨범 화면·기록 탭 카드·일요일 밤 안내. 저장은 하지 않고 읽기만 한다.
import React from 'react';
import {Text} from 'react-native';
import {recordAlbumScene} from '../lib/friendAlbum';
import {emptyData} from '../lib/routineModel';
import {warmRender,WARM_TIMEOUT} from './warmRender';

let mockContext:any;const mockNavigate=jest.fn();
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate})}));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockContext}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>true}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text,Pressable,View}=require('react-native');
 const btn=({label,onPress,disabled}:any)=>R.createElement(Pressable,{accessibilityRole:'button',accessibilityLabel:label,onPress,disabled},R.createElement(Text,null,label));
 return {Page:({title,children}:any)=>R.createElement(View,{testID:'page:'+title},children),CardView:({children}:any)=>R.createElement(View,null,children),Copy:({children}:any)=>R.createElement(Text,null,children),Link:btn,Action:btn,Icon:()=>null,Mascot:({character,action}:any)=>R.createElement(Text,null,`pic:${character}:${action}`),Notice:({children,actionLabel,onAction}:any)=>R.createElement(View,null,R.createElement(Text,null,children),R.createElement(Pressable,{accessibilityRole:'button',accessibilityLabel:actionLabel,onPress:onAction},R.createElement(Text,null,actionLabel))),u:{between:{}}};});
const renderer=require('react-test-renderer');
const {AlbumRecordsCard,FriendAlbumScreen}=require('../features/routine/FriendAlbumScreen');
const {AlbumSundayNotice}=require('../features/routine/AlbumSundayNotice');

const bear={friend:'C01',action:'A25',place:'morning'} as const,cat={friend:'C04',action:'A30',place:'evening'} as const;
const context=(data:any,dayKey='2026-11-11')=>{mockContext={data,dayKey,update:jest.fn()}};
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[].concat(t.props.children).join('')).join('|');
const create=async(type:any)=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(type))});return tree;};
const press=async(tree:any,label:string)=>{const b=tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&n.props.onPress)[0];await renderer.act(async()=>b.props.onPress())};
const met=()=>recordAlbumScene(recordAlbumScene(recordAlbumScene(emptyData(),bear,'2026-11-03'),bear,'2026-11-10'),cat,'2026-11-10');

beforeAll(async()=>{context(met());await warmRender(()=>React.createElement(FriendAlbumScreen))},WARM_TIMEOUT);
beforeEach(()=>{mockNavigate.mockClear();context(met())});

describe('앨범 화면',()=>{
 test('이번 주 장면이 만난 순서로, 요약과 함께',async()=>{
  const t=texts(await create(FriendAlbumScreen));
  expect(t).toContain('11월 9일 – 15일 · 이번 주');
  expect(t).toContain('이번 주에 만난 장면 2개 · 처음 만난 장면 1개');
  expect(t.indexOf('pic:C05:A25')).toBeLessThan(t.indexOf('pic:C05:A30'));
  expect(t).toContain('1일 · 저녁 루틴');
 });
 test('처음 만난 장면에만 배지',async()=>{
  expect(texts(await create(FriendAlbumScreen)).split('|').filter((x:string)=>x==='처음')).toHaveLength(1);
 });
 test('지난주로 가고, 이번 주에서는 다음 주로 못 간다',async()=>{
  const tree=await create(FriendAlbumScreen);
  expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='다음 주'&&n.props.onPress&&!n.props.disabled)).toHaveLength(0);
  await press(tree,'지난주');
  expect(texts(tree)).toContain('11월 2일 – 8일');
  expect(texts(tree)).not.toContain('pic:C05:A30');
 });
 test('빈 주는 안내만',async()=>{
  context(emptyData());
  expect(texts(await create(FriendAlbumScreen))).toContain('이번 주는 아직 만난 장면이 없어요');
 });
 test('칸을 누르면 시트에 어디서 며칠, 닫으면 사라진다',async()=>{
  const tree=await create(FriendAlbumScreen);
  await press(tree,'점프 축하 크게 보기');
  expect(texts(tree)).toContain('아침 루틴에서 1일 만났어요');
  expect(texts(tree)).toContain('화');
  await press(tree,'닫기');
  expect(texts(tree)).not.toContain('만났어요');
 });
 test('열어 봐도 저장하지 않는다',async()=>{
  await create(FriendAlbumScreen);
  expect(mockContext.update).not.toHaveBeenCalled();
 });
});
describe('기록 탭 카드',()=>{
 test('장면이 있으면 세 줄 요약과 앨범으로',async()=>{
  const tree=await create(AlbumRecordsCard);
  expect(texts(tree)).toContain('이번 주 친구 앨범');
  expect(texts(tree)).toContain('만난 장면 2개 · 처음 1개');
  await press(tree,'이번 주 친구 앨범 열기');
  expect(mockNavigate).toHaveBeenCalledWith('FriendAlbum');
 });
 test('장면이 없으면 숨긴다',async()=>{
  context(emptyData());
  expect((await create(AlbumRecordsCard)).toJSON()).toBeNull();
 });
 test('썸네일은 세 개까지',async()=>{
  let data=met();for(const action of ['A24','A27','A28'])data=recordAlbumScene(data,{friend:'C01',action,place:'morning'},'2026-11-10');
  context(data);
  expect(texts(await create(AlbumRecordsCard)).split('|').filter((x:string)=>x.startsWith('pic:'))).toHaveLength(3);
 });
});
describe('일요일 밤 안내',()=>{
 test('일요일에만, 장면이 있을 때',async()=>{
  context(met(),'2026-11-15');
  const tree=await create(AlbumSundayNotice);
  expect(texts(tree)).toContain('이번 주 친구 앨범이 모였어요');
  await press(tree,'앨범 보기');
  expect(mockNavigate).toHaveBeenCalledWith('FriendAlbum');
 });
 test('다른 요일에는 없다',async()=>{
  expect((await create(AlbumSundayNotice)).toJSON()).toBeNull();
 });
 test('빈 일요일에는 없다',async()=>{
  context(emptyData(),'2026-11-15');
  expect((await create(AlbumSundayNotice)).toJSON()).toBeNull();
 });
});
