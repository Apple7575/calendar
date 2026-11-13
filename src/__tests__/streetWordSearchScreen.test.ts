// BL-93: 학습 탭 검색 줄. 찾기 → 내일 먼저 → 취소, 없는 단어는 없다고만 말한다.
import React from 'react';
import {Text,TextInput} from 'react-native';
import {validatePublishedDeck} from '../lib/japaneseDeck';
import {emptyData,mergePublishedDeck,planStudy} from '../lib/routineModel';
import {warmRender,WARM_TIMEOUT} from './warmRender';

let mockContext:any;
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockContext}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text,Pressable,TextInput}=require('react-native');
 return {Copy:({children}:any)=>R.createElement(Text,null,children),Field:({value,onChangeText}:any)=>R.createElement(TextInput,{value,onChangeText}),Link:({label,onPress,disabled}:any)=>R.createElement(Pressable,{accessibilityRole:'button',accessibilityLabel:label,onPress,disabled},R.createElement(Text,null,label)),u:{between:{}}};});
const renderer=require('react-test-renderer');
const {StreetWordSearch}=require('../features/routine/StreetWordSearch');

const now=new Date('2026-11-09T09:00:00+09:00');
const deck=validatePublishedDeck({schema:'routine.japanese-deck.v1',id:'n3',name:'n3',revision:'r1',notes:[{ID:'b',Word:'改札',Word_Reading:'かいさつ',Word_Meaning:'개찰'},{ID:'a',Word:'切符',Word_Reading:'きっぷ',Word_Meaning:'표'}]});
function setup(){mockContext={dayKey:'2026-11-09',data:planStudy({...mergePublishedDeck(emptyData(),deck,now),newLimit:1},'2026-11-09'),updateNow:jest.fn(async(fn:any)=>{mockContext.data=fn(mockContext.data)})};}
const element=()=>React.createElement(StreetWordSearch);
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[].concat(t.props.children).join('')).join('|');
async function open(query:string){let tree:any;await renderer.act(async()=>{tree=renderer.create(element())});await renderer.act(async()=>tree.root.findByType(TextInput).props.onChangeText(query));await renderer.act(async()=>jest.advanceTimersByTime(250));return tree;}
async function press(tree:any,label:string){const b=tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&n.props.onPress)[0];await renderer.act(async()=>b.props.onPress());await renderer.act(async()=>tree.update(element()));}
const mark=()=>mockContext.data.words.find((w:any)=>w.front==='切符').learnFirstAt;

beforeAll(async()=>{setup();await warmRender(element)},WARM_TIMEOUT);
beforeEach(()=>{setup();jest.useFakeTimers();});
afterEach(()=>jest.useRealTimers());

test('shows nothing until something is typed',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(element())});
 expect(texts(tree)).toBe('');
});
test('a found word shows its reading and meaning, and can be moved up then taken back',async()=>{
 const tree=await open('きっぷ');
 expect(texts(tree)).toContain('きっぷ · 표');
 await press(tree,'내일 먼저');
 expect(mark()).toBeTruthy();
 expect(texts(tree)).toContain('내일 먼저 취소');
 await press(tree,'내일 먼저 취소');
 expect(mark()).toBeUndefined();
 expect(texts(tree)).not.toContain('취소');
});
test('a word already in the plan for today says so instead of offering tomorrow',async()=>{
 const tree=await open('かいさつ');
 expect(texts(tree)).toContain('오늘 배울 단어');
 expect(texts(tree)).not.toContain('내일 먼저');
});
test('a word the decks do not have is only reported',async()=>{
 const tree=await open('新幹線');
 expect(texts(tree)).toBe('단어장에 없는 단어예요.');
 expect(mockContext.updateNow).not.toHaveBeenCalled();
});
test('when only a wider match exists, it says the word is not the same',async()=>{
 const tree=await open('改札口');
 expect(texts(tree)).toContain('똑같은 단어는 없어서, 비슷한 단어를 보여 드려요.');
 expect(texts(tree)).toContain('改札');
 expect(texts(tree)).not.toContain('단어장에 없는 단어예요.');
});
test('a plain match does not show that line',async()=>{
 expect(texts(await open('きっぷ'))).not.toContain('비슷한 단어');
});

test('debounces rapid typing, hides stale actions, and clears immediately',async()=>{
 jest.useFakeTimers();
 let tree:any;
 try{
  await renderer.act(async()=>{tree=renderer.create(element())});
  const type=async(q:string)=>{await renderer.act(async()=>tree.root.findByType(TextInput).props.onChangeText(q));};
  await type('き');
  await renderer.act(async()=>jest.advanceTimersByTime(200));
  await type('きっぷ');
  expect(tree.root.findByType(TextInput).props.value).toBe('きっぷ');
  expect(texts(tree)).not.toContain('切符');
  expect(texts(tree)).not.toContain('없는 단어');
  await renderer.act(async()=>jest.advanceTimersByTime(249));
  expect(texts(tree)).not.toContain('切符');
  await renderer.act(async()=>jest.advanceTimersByTime(1));
  expect(texts(tree)).toContain('切符');
  await type('新幹線');
  expect(texts(tree)).not.toContain('내일 먼저');
  await type('');
  expect(texts(tree)).toBe('');
  await renderer.act(async()=>jest.advanceTimersByTime(300));
  expect(texts(tree)).toBe('');
 }finally{if(tree)await renderer.act(async()=>tree.unmount());jest.useRealTimers();}
});

test('prepares 6,000 words in bounded slices and cancels preparation on unmount',async()=>{
 const base=mockContext.data.words[0];
 mockContext.data={...mockContext.data,words:Array.from({length:6000},(_,i)=>({...base,id:`big:${i}`,front:`word${i}`}))};
 const search=jest.spyOn(require('../lib/streetWord'),'searchStreetWords');
 const prepare=jest.spyOn(require('../lib/streetWord'),'prepareStreetWords');
 let tree:any;
 try{
  await renderer.act(async()=>{tree=renderer.create(element())});
  expect(prepare).toHaveBeenCalledTimes(1);
  await renderer.act(async()=>tree.root.findByType(TextInput).props.onChangeText('word5999'));
  await renderer.act(async()=>jest.advanceTimersByTime(250));
  expect(prepare).toHaveBeenCalledTimes(40);
  expect(prepare.mock.calls.every((args:any[])=>args[2]-args[1]===150)).toBe(true);
  expect(search.mock.calls.filter((args:any[])=>args[1]==='word5999')).toHaveLength(1);
  expect(texts(tree)).toContain('word5999');
  mockContext.data={...mockContext.data,words:[...mockContext.data.words]};
  await renderer.act(async()=>tree.update(element()));
  const before=prepare.mock.calls.length;
  await renderer.act(async()=>tree.unmount());tree=null;
  await renderer.act(async()=>jest.advanceTimersByTime(1000));
  expect(prepare).toHaveBeenCalledTimes(before);
 }finally{if(tree)await renderer.act(async()=>tree.unmount());search.mockRestore();prepare.mockRestore();}
});
