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
// Native Modal's first lazy host initialization is unrelated to this persistence/selection test.
// The real Modal is exercised in the existing web fixture; native lifecycle remains unverified.
jest.mock('../features/routine/ExperienceModal',()=>{
 const R=require('react'),{View}=require('react-native');
 return {ExperienceModal:({children,...props}:any)=>R.createElement(View,props,children)};
});
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../lib/animalPreference',()=>({useAnimalCharacter:()=> 'C17',useFriendCast:()=>({main:'C17',scenes:{}})}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:{version:1,decks:[],words:[],days:{},newLimit:10},dayKey:'2026-11-11',ready:true})}));
jest.mock('../features/routine/PriorityUI',()=>({usePriorityVisuals:()=>({paper:'#222',ink:'#fff',muted:'#bbb',brandInk:'#bdef90',brandSoft:'#283b20',mutedSurface:'#333',line:'#444'})}));
let mockRecommendationMounts=0;
jest.mock('../features/routine/HomeNowCard',()=>({HomeNowCard:()=>{const R=require('react');R.useEffect(()=>{mockRecommendationMounts++},[]);return R.createElement(require('react-native').Text,null,'existing recommendation')}}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View,Pressable}=require('react-native');
 return {Icon:()=>null,CharacterPeek:()=>R.createElement(View,{testID:'real-mascot-slot'}),Notice:({children,actionLabel,onAction}:any)=>R.createElement(View,null,R.createElement(Text,null,children),actionLabel?R.createElement(Pressable,{accessibilityLabel:actionLabel,onPress:onAction},R.createElement(Text,null,actionLabel)):null),Action:({label,onPress,disabled}:any)=>R.createElement(Pressable,{accessibilityLabel:label,onPress,disabled},R.createElement(Text,null,label))};
});
const {HomeBookmarkCard}=require('../features/routine/HomeBookmarkCard');
const {HOME_BOOKMARK_KEY}=require('../lib/homeBookmarks');
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{mockSaved.clear();mockWrite=undefined;mockReadFailure=false;mockNavigate.mockClear();mockRecommendationMounts=0});
const mount=async()=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(<HomeBookmarkCard/>)});return tree};
const byLabel=(tree:any,label:string)=>{const matches=tree.root.findAll((node:any)=>node.props.accessibilityLabel===label&&node.props.onPress);return matches.find((node:any)=>node.props.accessibilityRole==='checkbox')??matches[0]};
const press=async(tree:any,label:string)=>{await renderer.act(async()=>byLabel(tree,label).props.onPress())};
const close=async(tree:any)=>{await renderer.act(async()=>tree.unmount())};
test('fixed recommendation stays first and switching content preserves its controller',async()=>{
 const tree=await mount();await press(tree,'단어');await press(tree,'긴 라디오');await press(tree,'추천');
 expect(mockRecommendationMounts).toBe(1);
 const tabs=tree.root.findAll((node:any)=>node.props.accessibilityRole==='tab'&&node.props.onPress);
 expect(tabs[0].props.accessibilityLabel).toBe('추천');
 await close(tree);
});
test('cancel discards draft; reopening starts from saved choices',async()=>{
 const tree=await mount();await press(tree,'홈 책갈피 설정');await press(tree,'단어');await press(tree,'취소');
 expect(mockSaved.has(HOME_BOOKMARK_KEY)).toBe(false);
 await press(tree,'홈 책갈피 설정');
 const checkbox=tree.root.findAll((node:any)=>node.props.accessibilityRole==='checkbox'&&node.props.accessibilityLabel==='단어')[0];
 expect(checkbox.props.accessibilityState.checked).toBe(true);await close(tree);
});
test('saving empty choices leaves recommendation only and survives remount',async()=>{
 const tree=await mount();await press(tree,'홈 책갈피 설정');
 for(const label of ['단어','손글씨','긴 라디오'])await press(tree,label);
 await press(tree,'저장');expect(mockSaved.get(HOME_BOOKMARK_KEY)).toBe('[]');await close(tree);
 const restored=await mount();expect(restored.root.findAll((node:any)=>node.props.accessibilityRole==='tab'&&node.props.onPress)).toHaveLength(1);await close(restored);
});
test('save failure remains open; same-tick double press writes once; retry is available',async()=>{
 let reject!:(error:Error)=>void,writes=0;mockWrite=()=>{writes++;return new Promise((_,fail)=>{reject=fail})};
 const tree=await mount();await press(tree,'홈 책갈피 설정');const save=byLabel(tree,'저장').props.onPress;
 await renderer.act(async()=>{save();save()});expect(writes).toBe(1);
 await renderer.act(async()=>reject(new Error('fixture disk error')));
 expect(byLabel(tree,'저장')).toBeDefined();expect(byLabel(tree,'취소')).toBeDefined();
 expect(tree.root.findAllByType(Text).map((node:any)=>node.props.children).join('')).toContain('저장하지 못했어요');await close(tree);
});
test('optional action opens the existing destination without invoking recommendation start',async()=>{
 const tree=await mount();await press(tree,'단어');await press(tree,'단어 학습');
 expect(mockNavigate).toHaveBeenCalledWith('Main',{screen:'Study',params:{section:'word'}});await close(tree);
});

test('failed initial read cannot overwrite unknown saved choices; retry restores the existing list',async()=>{
 mockSaved.set(HOME_BOOKMARK_KEY,'["plan"]');mockReadFailure=true;
 const tree=await mount();expect(byLabel(tree,'홈 책갈피 설정').props.disabled).toBe(true);
 expect(mockSaved.get(HOME_BOOKMARK_KEY)).toBe('["plan"]');
 mockReadFailure=false;await press(tree,'책갈피 다시 확인');
 expect(byLabel(tree,'홈 책갈피 설정').props.disabled).toBe(false);
 const tabs=tree.root.findAll((node:any)=>node.props.accessibilityRole==='tab'&&node.props.onPress).map((node:any)=>node.props.accessibilityLabel);
 expect(tabs).toEqual(['추천','계획']);expect(mockSaved.get(HOME_BOOKMARK_KEY)).toBe('["plan"]');await close(tree);
});

test('plan B: the chosen tab is full height in its own stronger colour, wider than the rest, and the card band matches it',async()=>{
 const {homeBookmarkTone}=require('../features/routine/homeBookmarkVisuals');
 const tree=await mount();await press(tree,'단어');
 const tabStyle=(label:string)=>{const tab=tree.root.findAll((node:any)=>node.props.accessibilityRole==='tab'&&node.props.accessibilityLabel===label&&typeof node.props.style==='function')[0];return tab.props.style({pressed:false})};
 const words=tabStyle('단어'),other=tabStyle('추천'),tone=[homeBookmarkTone('words',false),homeBookmarkTone('words',true)].find((t:any)=>t.selected===words.backgroundColor)!;
 expect(tone).toBeDefined();
 expect(words.backgroundColor).not.toBe(tone.fill);
 expect(words.minHeight).toBe(76);expect(words.opacity).toBe(1);expect(words.borderLeftWidth).toBe(4);
 expect(words.width).toBeGreaterThan(other.width);expect(other.opacity).toBe(.6);
 const band=tree.root.findAll((node:any)=>node.props.testID==='home-bookmark-band')[0];
 expect(band.props.style.backgroundColor).toBe(tone.ink);
 expect(tree.root.findAll((node:any)=>node.props.testID==='home-bookmark-selected-surface')).toHaveLength(0);
 await close(tree);
});

test('#WJH6G: the card theme (button + ring) follows the chosen bookmark for every tab, recommend included',async()=>{
 const {homeBookmarkAccent}=require('../features/routine/homeBookmarkVisuals');
 const tree=await mount();
 const cardPrimary=()=>tree.root.findAll((node:any)=>node.props.theme?.colors&&node.props.children).map((node:any)=>node.props.theme.colors.primary)[0];
 const {getTheme}=require('../theme/themes'),start=cardPrimary();
 const isAccent=(tab:string,value:string)=>[getTheme('routine'),getTheme('dark')].some((t:any)=>homeBookmarkAccent(tab,t).fill===value);
 expect(isAccent('recommend',start)).toBe(true);
 await press(tree,'단어');expect(isAccent('words',cardPrimary())).toBe(true);expect(cardPrimary()).not.toBe(start);
 await press(tree,'추천');expect(cardPrimary()).toBe(start);
 await close(tree);
});
