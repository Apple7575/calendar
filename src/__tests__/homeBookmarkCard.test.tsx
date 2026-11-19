// 11/19 디자인 기준(A2): 지금 할 일 카드 하나 + '다른 할 일' 줄 → 창에서 책갈피(추천·단어·손글씨·긴 라디오…)를 고른다.
// 예전 오른쪽 13색 책갈피 띠·큰 친구 그림은 없다. 저장(책갈피 목록)·가는 화면은 예전과 같다.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
const renderer=require('react-test-renderer');
jest.setTimeout(30000);
const mockNavigate=jest.fn(),mockSaved=new Map<string,string>();
let mockWrite:((key:string,value:string)=>Promise<void>)|undefined;
let mockReadFailure=false;
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async(key:string)=>{if(mockReadFailure)throw new Error('fixture read unavailable');return mockSaved.get(key)??null}),setItem:jest.fn(async(key:string,value:string)=>{if(mockWrite)return mockWrite(key,value);mockSaved.set(key,value)})}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate})}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
// Native Modal's first lazy host initialization is unrelated to this persistence/selection test.
jest.mock('../features/routine/ExperienceModal',()=>{
 const R=require('react'),{View}=require('react-native');
 return {ExperienceModal:({children,visible,...props}:any)=>visible===false?null:R.createElement(View,props,children)};
});
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:{version:1,decks:[],words:[],days:{},newLimit:10},dayKey:'2026-11-11',ready:true})}));
jest.mock('../features/routine/PriorityUI',()=>({usePriorityVisuals:()=>({paper:'#222',ink:'#fff',muted:'#bbb',brandInk:'#bdef90',brandSoft:'#283b20',mutedSurface:'#333',line:'#444'})}));
let mockRecommendationMounts=0;
jest.mock('../features/routine/HomeNowCard',()=>({HomeNowCard:()=>{const R=require('react');R.useEffect(()=>{mockRecommendationMounts++},[]);return R.createElement(require('react-native').Text,null,'existing recommendation')}}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View,Pressable}=require('react-native');
 return {Icon:()=>null,CharacterPeek:()=>R.createElement(View,{testID:'real-mascot-slot'}),Notice:({children,actionLabel,onAction}:any)=>R.createElement(View,null,R.createElement(Text,null,children),actionLabel?R.createElement(Pressable,{accessibilityLabel:actionLabel,onPress:onAction},R.createElement(Text,null,actionLabel)):null),Action:({label,onPress,disabled}:any)=>R.createElement(Pressable,{accessibilityLabel:label,onPress,disabled},R.createElement(Text,null,label))};
});
const {HomeBookmarkCard,homeFeature}=require('../features/routine/HomeBookmarkCard');
const {HOME_BOOKMARK_KEY}=require('../lib/homeBookmarks');
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{mockSaved.clear();mockWrite=undefined;mockReadFailure=false;mockNavigate.mockClear();mockRecommendationMounts=0});
const mount=async(props:any={})=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(<HomeBookmarkCard {...props}/>)});return tree};
const byLabel=(tree:any,label:string)=>{const matches=tree.root.findAll((node:any)=>node.props.accessibilityLabel===label&&node.props.onPress);return matches.find((node:any)=>node.props.accessibilityRole==='checkbox')??matches[0]};
const press=async(tree:any,label:string)=>{await renderer.act(async()=>byLabel(tree,label).props.onPress())};
const openChooser=(tree:any)=>press(tree,'다른 할 일 고르기');
const pick=async(tree:any,label:string)=>{await openChooser(tree);await press(tree,label)};
const tabs=(tree:any)=>tree.root.findAll((node:any)=>node.props.accessibilityRole==='tab'&&node.props.onPress&&typeof node.props.style==='function');
const close=async(tree:any)=>{await renderer.act(async()=>tree.unmount())};
const texts=(tree:any)=>tree.root.findAllByType(Text).map((node:any)=>[node.props.children].flat().join('')).join('|');

test('the bookmarks live behind one neutral "다른 할 일" row; recommendation stays first and keeps its controller',async()=>{
 const tree=await mount();
 expect(tabs(tree)).toHaveLength(0); // 창을 열기 전에는 탭이 화면에 없다
 expect(texts(tree)).toContain('다른 할 일 · 단어, 손글씨, 긴 라디오');
 await pick(tree,'단어');expect(tree.root.findAll((n:any)=>n.props.testID==='home-bookmark-chooser')).toHaveLength(0);
 await pick(tree,'긴 라디오');await pick(tree,'추천');
 expect(mockRecommendationMounts).toBe(1);
 await openChooser(tree);
 expect(tabs(tree).map((n:any)=>n.props.accessibilityLabel)).toEqual(['추천','단어','손글씨','긴 라디오']);
 expect(tabs(tree)[0].props.accessibilityState.selected).toBe(true);
 await close(tree);
});
test('no 13-colour bookmark band and no friend art on the card',async()=>{
 const tree=await mount();await pick(tree,'단어');
 expect(tree.root.findAll((n:any)=>n.props.testID==='home-bookmark-band')).toHaveLength(0);
 expect(tree.root.findAll((n:any)=>n.props.testID==='real-mascot-slot')).toHaveLength(0);
 await close(tree);
});
test('cancel discards draft; reopening starts from saved choices',async()=>{
 const tree=await mount();await pick(tree,'홈 책갈피 설정');await press(tree,'단어');await press(tree,'취소');
 expect(mockSaved.has(HOME_BOOKMARK_KEY)).toBe(false);
 await pick(tree,'홈 책갈피 설정');
 const checkbox=tree.root.findAll((node:any)=>node.props.accessibilityRole==='checkbox'&&node.props.accessibilityLabel==='단어')[0];
 expect(checkbox.props.accessibilityState.checked).toBe(true);await close(tree);
});
test('saving empty choices leaves recommendation only and survives remount',async()=>{
 const tree=await mount();await pick(tree,'홈 책갈피 설정');
 for(const label of ['단어','손글씨','긴 라디오'])await press(tree,label);
 await press(tree,'저장');expect(mockSaved.get(HOME_BOOKMARK_KEY)).toBe('[]');await close(tree);
 const restored=await mount();expect(texts(restored)).toContain('다른 할 일 · 책갈피 고르기');
 await openChooser(restored);expect(tabs(restored)).toHaveLength(1);await close(restored);
});
test('save failure remains open; same-tick double press writes once; retry is available',async()=>{
 let reject!:(error:Error)=>void,writes=0;mockWrite=()=>{writes++;return new Promise((_,fail)=>{reject=fail})};
 const tree=await mount();await pick(tree,'홈 책갈피 설정');const save=byLabel(tree,'저장').props.onPress;
 await renderer.act(async()=>{save();save()});expect(writes).toBe(1);
 await renderer.act(async()=>reject(new Error('fixture disk error')));
 expect(byLabel(tree,'저장')).toBeDefined();expect(byLabel(tree,'취소')).toBeDefined();
 expect(texts(tree)).toContain('저장하지 못했어요');await close(tree);
});
test('optional action opens the existing destination without invoking recommendation start',async()=>{
 const tree=await mount();await pick(tree,'단어');await press(tree,'단어 학습');
 expect(mockNavigate).toHaveBeenCalledWith('Main',{screen:'Study',params:{section:'word'}});await close(tree);
});
test('failed initial read cannot overwrite unknown saved choices; retry restores the existing list',async()=>{
 mockSaved.set(HOME_BOOKMARK_KEY,'["plan"]');mockReadFailure=true;
 const tree=await mount();await openChooser(tree);expect(byLabel(tree,'홈 책갈피 설정').props.disabled).toBe(true);
 await press(tree,'다른 할 일 닫기');
 expect(mockSaved.get(HOME_BOOKMARK_KEY)).toBe('["plan"]');
 mockReadFailure=false;await press(tree,'책갈피 다시 확인');
 await openChooser(tree);expect(byLabel(tree,'홈 책갈피 설정').props.disabled).toBe(false);
 expect(tabs(tree).map((node:any)=>node.props.accessibilityLabel)).toEqual(['추천','계획']);expect(mockSaved.get(HOME_BOOKMARK_KEY)).toBe('["plan"]');await close(tree);
});
test('the card colour follows the chosen task: lime for study, purple for radio, sky for speaking, pink for content',async()=>{
 expect(['recommend','words','writing','focus','quiz','morning','plan'].map(homeFeature)).toEqual(Array(7).fill('focus'));
 expect([homeFeature('radio'),homeFeature('commute'),homeFeature('speaking'),homeFeature('content')]).toEqual(['radio','radio','speaking','creator']);
 const {featureColor}=require('../theme/standard'),{getTheme}=require('../theme/themes');
 const seen:string[]=[],tree=await mount({onFeature:(f:string)=>seen.push(f)});
 const cardPrimary=()=>tree.root.findAll((node:any)=>node.props.theme?.colors&&node.props.children).map((node:any)=>node.props.theme.colors.primary)[0];
 const isFill=(feature:string,value:string)=>[getTheme('routine'),getTheme('dark')].some((t:any)=>featureColor(t,feature).fill===value);
 expect(isFill('focus',cardPrimary())).toBe(true);
 await pick(tree,'긴 라디오');expect(isFill('radio',cardPrimary())).toBe(true);
 expect(seen).toEqual(['focus','radio']);
 await pick(tree,'추천');expect(isFill('focus',cardPrimary())).toBe(true);
 await close(tree);
});
