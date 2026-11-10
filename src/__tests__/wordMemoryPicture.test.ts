// BL-99: memory picture picker in the card options and the picture on the card back.
import React from 'react';
import {Text,View} from 'react-native';
import {createEmptyCard} from 'ts-fsrs';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text}=require('react-native');
 return {Copy:({children}:any)=>R.createElement(Text,null,children),Action:({label,onPress}:any)=>R.createElement(Text,{testID:'action',onPress},label),Link:({label,onPress,disabled}:any)=>R.createElement(Text,{testID:'link',onPress,disabled},label)};
});
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:new Proxy({},{get:()=>'#123456'})})}));
const mockRoutine:{data:any;update:(fn:any)=>Promise<void>}={data:{},update:async()=>{}};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));

const {encodeCard,emptyData}=require('../lib/routineModel');
const {setWordMemo,setWordMemoImage}=require('../lib/lapseWords');
const {WordMemoEditor}=require('../features/routine/WordMemoEditor');
const {MemoryPicture}=require('../features/routine/MemoryPicture');
const renderer=require('react-test-renderer');

const base=(over:any={})=>({id:'w1',deckId:'n3',front:'約束',back:'약속',kind:'word',card:encodeCard(createEmptyCard(new Date('2026-11-01T00:00:00Z'))),...over});
const labels=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
const link=(tree:any,label:string)=>tree.root.findAllByProps({testID:'link'}).find((l:any)=>[l.props.children].flat().join('')===label);

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);

test('no picture yet: shows the hint and a pick button; picking one saves it and closes the grid',async()=>{
 let state={...emptyData(),words:[base()]};
 mockRoutine.update=async fn=>{state=fn(state)};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(WordMemoEditor,{word:state.words[0]}))});
 expect(labels(tree)).toContain('정답을 연 뒤에 메모와 함께 보여요.');
 await renderer.act(async()=>{link(tree,'그림 고르기').props.onPress()});
 const cells=tree.root.findAll((n:any)=>typeof n.props.testID==='string'&&/^memory-picture-p\d\d$/.test(n.props.testID)&&n.props.onPress);
 expect(cells).toHaveLength(12);
 await renderer.act(async()=>{await cells[2].props.onPress()});
 expect(state.words[0].memo).toMatchObject({text:'',image:'p03'});
 expect(tree.root.findAllByProps({testID:'memory-picture-grid'})).toHaveLength(0);
 await renderer.act(async()=>tree.unmount());
});

test('with a picture: shows it with change and clear; clear removes only the picture',async()=>{
 let state=setWordMemoImage(setWordMemo({...emptyData(),words:[base()]},'w1','연상'),'w1','p05');
 mockRoutine.update=async fn=>{state=fn(state)};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(WordMemoEditor,{word:state.words[0]}))});
 expect(link(tree,'바꾸기')).toBeTruthy();
 await renderer.act(async()=>{await link(tree,'지우기').props.onPress()});
 expect(state.words[0].memo.text).toBe('연상');
 expect(state.words[0].memo.image).toBeUndefined();
 await renderer.act(async()=>tree.unmount());
});

test('a picture draws with a label even before Rey\'s art is added',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(MemoryPicture,{id:'p01',size:64,testID:'pic'}))});
 const pic=tree.root.findAllByProps({testID:'pic'}).find((n:any)=>n.type==='View');
 expect(pic.props.accessibilityLabel).toBe('기억 그림 컵');
 const {MEMORY_PICTURE_ART}=require('../features/routine/memoryPictureArt'),{MEMORY_PICTURE_IDS}=require('../lib/lapseWords');
 expect(Object.keys(MEMORY_PICTURE_ART)).toEqual([...MEMORY_PICTURE_IDS]);
 for(const id of MEMORY_PICTURE_IDS)expect(MEMORY_PICTURE_ART[id].d).toMatch(/^M/);
 await renderer.act(async()=>tree.unmount());
});
