import React from 'react';
import {Text} from 'react-native';
import {Rating} from 'ts-fsrs';
import {addDeck,emptyData} from '../lib/routineModel';
import type {ReviewEvent} from '../lib/studyHistory';
import {warmRender,WARM_TIMEOUT} from './warmRender';

let mockContext:any;
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockContext}));
jest.mock('expo-clipboard',()=>({setStringAsync:jest.fn()}));
jest.mock('../features/routine/StudyCard',()=>({StudyCard:()=>{throw new Error('slow view must not mount editable study card');}}));
jest.mock('../features/routine/WordMemoEditor',()=>({WordMemoEditor:()=>null}));
jest.mock('../features/routine/FixedNotice',()=>({FixedNotice:()=>null}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View,Pressable}=require('react-native');
 const button=({label,onPress}:any)=>R.createElement(Pressable,{accessibilityLabel:label,onPress},R.createElement(Text,null,label));
 return {Copy:({children}:any)=>R.createElement(Text,null,children),CardView:({children}:any)=>R.createElement(View,null,children),Page:({children,right}:any)=>R.createElement(View,null,right,children),Link:button,Action:button};
});
const renderer=require('react-test-renderer');
const {SavedStudyScreen}=require('../features/routine/SavedStudyScreen');
const nav={goBack:jest.fn()};
const element=(filter='slow')=>React.createElement(SavedStudyScreen,{navigation:nav,route:{params:{filter}}});
const texts=(tree:any)=>tree.root.findAllByType(Text).map((n:any)=>[].concat(n.props.children).join('')).join('|');
async function press(tree:any,label:string){const node=tree.root.findAll((n:any)=>n.props.onPress&&n.props.accessibilityLabel===label)[0];expect(node).toBeTruthy();await renderer.act(async()=>node.props.onPress());}
function setup(){
 const now=new Date('2026-11-11T00:00:00Z');
 const data=addDeck(emptyData(),'test',Array.from({length:130},(_,i)=>({front:`word${i}`,back:`meaning${i}`})),'d',now);
 data.reviewHistory=data.words.map((w,i):ReviewEvent=>({id:`e${i}`,wordId:w.id,deckId:w.deckId,day:'2026-11-11',at:now.toISOString(),grade:Rating.Good,seconds:i<100?5:30,phase:'review',mode:'daily',before:w.card,after:w.card,completed:true}));
 mockContext={data,dayKey:'2026-11-11',update:jest.fn(),updateNow:jest.fn()};
}
beforeAll(async()=>{setup();await warmRender(element)},WARM_TIMEOUT);
beforeEach(setup);
test('opens from SavedStudy, pages 20 rows, reveals meanings and never saves or grades',async()=>{
 const before=JSON.stringify(mockContext.data);let tree:any;
 await renderer.act(async()=>{tree=renderer.create(element('favorite'))});
 try{
  await press(tree,'오래 걸린\n');
  expect(texts(tree)).toContain('모두 30개');
  expect(texts(tree)).not.toContain('meaning100');
  expect(texts(tree)).not.toContain('word129');
  await press(tree,'word100 뜻 보기');
  expect(texts(tree)).toContain('meaning100');
  await press(tree,'뜻 접기');
  expect(texts(tree)).not.toContain('meaning100');
  await press(tree,'20개 더 보기 · 10개 남음');
  expect(texts(tree)).toContain('word129');
  expect(mockContext.update).not.toHaveBeenCalled();expect(mockContext.updateNow).not.toHaveBeenCalled();
  expect(JSON.stringify(mockContext.data)).toBe(before);
 }finally{await renderer.act(async()=>tree.unmount());}
});
test('distinguishes insufficient history from enough history with no slow words',async()=>{
 for(const enough of [false,true]){
  mockContext.data={...mockContext.data,reviewHistory:enough?mockContext.data.reviewHistory.map((e:ReviewEvent)=>({...e,seconds:5})):undefined};
  let tree:any;await renderer.act(async()=>{tree=renderer.create(element())});
  expect(texts(tree)).toContain(enough?'지금 기준에 맞는 단어가 없어요.':'비교할 복습 기록이 아직 부족해요.');
  await renderer.act(async()=>tree.unmount());setup();
 }
});
