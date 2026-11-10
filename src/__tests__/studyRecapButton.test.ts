// BL-84 (#60): the 30-second recap on the reward screen's second page, rendered.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,TextInput}=require('react-native');
 const press=({label,onPress,disabled}:any)=>R.createElement(Text,{onPress,disabled,testID:'press'},label);
 return {Action:press,Link:press,Field:({value,onChangeText,error}:any)=>R.createElement(TextInput,{value,onChangeText,testID:'recap-text',placeholder:error})};
});
let mockSpeak:{onText:(t:string)=>void;onPartial?:(t:string)=>void}|null=null;
jest.mock('../components/MicButton',()=>({MicButton:(p:any)=>{mockSpeak=p;return null}}));
const mockState:{data:any}={data:null};
const mockUpdate=jest.fn(async(fn:any)=>{mockState.data=fn(mockState.data)});
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:mockState.data,update:mockUpdate,updateNow:mockUpdate})}));
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));

const {emptyData}=require('../lib/routineModel');
const {StudyRecapButton}=require('../features/routine/StudyRecapButton');
const renderer=require('react-test-renderer');
const OPEN='30초 말로 정리하기';
const labels=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
const tap=async(tree:any,label:string)=>{const el=tree.root.findAll((n:any)=>n.props.testID==='press'&&[n.props.children].flat().join('')===label)[0];if(!el)throw new Error('no '+label+' in '+labels(tree).join(' / '));await renderer.act(async()=>{el.props.onPress()})};
async function mount(){let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(StudyRecapButton))});return tree;}
const said=async(text:string)=>renderer.act(async()=>{mockSpeak!.onText(text)});
const box=(tree:any)=>tree.root.findByProps({testID:'recap-text'}).props;
const session=(id:string)=>({id,subject:'수능',startedAt:new Date(2026,10,8,9).toISOString(),completedAt:new Date(2026,10,8,9,25).toISOString(),seconds:1500,note:'',next:''});

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{jest.clearAllMocks();mockSpeak=null;mockState.data={...emptyData(),bookSessions:[session('a')]};});

test('starts as one button and nothing is listening',async()=>{
 const tree=await mount();
 expect(labels(tree)).toEqual([OPEN]);
 expect(mockSpeak).toBeNull();
});
test('what was said lands in the box, can be saved, and goes on the record',async()=>{
 const tree=await mount();
 await tap(tree,OPEN);
 await said('변압기 결선이 헷갈림');
 expect(box(tree).value).toBe('변압기 결선이 헷갈림');
 await tap(tree,'저장');
 expect(mockState.data.bookSessions[0].recap).toBe('변압기 결선이 헷갈림');
 expect(labels(tree)).toContain('정리를 남겼어요');
 expect(labels(tree)).toContain('고치기');
});
test('BL-130: the box closes at once, and a failed save opens it again with the words in it',async()=>{
 let fail:(e:Error)=>void=()=>{};
 mockUpdate.mockImplementationOnce(()=>new Promise<void>((_,no)=>{fail=no;}));
 const alert=jest.spyOn(require('react-native').Alert,'alert').mockImplementation(()=>{});
 const tree=await mount();
 await tap(tree,OPEN);
 await said('아직 저장 전');
 await tap(tree,'저장');
 expect(labels(tree)).toContain(OPEN);
 await renderer.act(async()=>{fail(new Error('disk full'));});
 await renderer.act(async()=>{await Promise.resolve();});
 expect(box(tree).value).toBe('아직 저장 전');
 expect(alert).toHaveBeenCalledTimes(1);
 alert.mockRestore();
});
test('tells where the words are kept, and never that they stay on this phone',async()=>{
 const tree=await mount();
 await tap(tree,OPEN);
 const words=labels(tree).join(' ');
 expect(words).toContain('백업');
 expect(words).not.toContain('이 폰에만');
 expect(words).not.toContain('서버로 보내지 않');
});
test('speaking again adds to what is there instead of wiping it',async()=>{
 const tree=await mount();
 await tap(tree,OPEN);
 await said('첫 문장');
 await said('둘째 문장');
 expect(box(tree).value).toBe('첫 문장 둘째 문장');
});
test('words still being heard show up, and the finished words replace them',async()=>{
 const tree=await mount();
 await tap(tree,OPEN);
 await said('첫 문장');
 await renderer.act(async()=>{mockSpeak!.onPartial!('둘째')});
 expect(box(tree).value).toBe('첫 문장 둘째');
 await said('둘째 문장');
 expect(box(tree).value).toBe('첫 문장 둘째 문장');
});
test('closing without saving keeps nothing',async()=>{
 const tree=await mount();
 await tap(tree,OPEN);
 await said('저장 안 할 말');
 await tap(tree,'닫기');
 expect(mockUpdate).not.toHaveBeenCalled();
 expect(mockState.data.bookSessions[0].recap).toBeUndefined();
 expect(labels(tree)).toEqual([OPEN]);
});
test('too long is refused on the screen and what was said stays',async()=>{
 const tree=await mount();
 await tap(tree,OPEN);
 await said('가'.repeat(1001));
 await tap(tree,'저장');
 expect(box(tree).value).toHaveLength(1001);
 expect(box(tree).placeholder).toBe('정리가 너무 길어요.');
 expect(mockState.data.bookSessions[0].recap).toBeUndefined();
});
test('saving stays on the record it opened on, even if another study appears',async()=>{
 const tree=await mount();
 await tap(tree,OPEN);
 await said('이 공부 정리');
 mockState.data={...mockState.data,bookSessions:[...mockState.data.bookSessions,{...session('later'),completedAt:new Date(2026,10,8,23).toISOString()}]};
 await tap(tree,'저장');
 expect(mockState.data.bookSessions.find((s:any)=>s.id==='a').recap).toBe('이 공부 정리');
 expect(mockState.data.bookSessions.find((s:any)=>s.id==='later').recap).toBeUndefined();
});
test('the second page can scroll the box above the keyboard (Diana): checked on a phone, the wiring here',()=>{
 const source=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/EarnedRewardScreen.tsx'),'utf8');
 expect(source).toContain('automaticallyAdjustKeyboardInsets');
 expect(source).toContain('<PageScroll.Provider value={secondPageScroll}>{secondCard}</PageScroll.Provider>');
});
test('the page hears when it opens, closes and saves, so it can scroll (Diana)',async()=>{
 const onOpenChange=jest.fn();
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(StudyRecapButton,{onOpenChange}))});
 await tap(tree,OPEN);
 expect(onOpenChange.mock.calls).toEqual([[true]]);
 await tap(tree,'닫기');
 expect(onOpenChange.mock.calls).toEqual([[true],[false]]);
 await tap(tree,OPEN);
 await said('정리');
 await tap(tree,'저장');
 expect(onOpenChange.mock.calls).toEqual([[true],[false],[true],[false]]);
 await tap(tree,'고치기');
 expect(onOpenChange.mock.calls.at(-1)).toEqual([true]);
});
test('opening scrolls to the end after the card grows, closing to the top, and reduced motion does not animate (Diana)',()=>{
 const source=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/EarnedRewardScreen.tsx'),'utf8');
 expect(source).toContain('scrollToEnd({animated:!reduced})');
 expect(source).toContain('scrollTo({y:0,animated:!reduced})');
});
test('in landscape the two choices sit side by side, keep studying on the left (Diana)',()=>{
 const source=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/EarnedRewardScreen.tsx'),'utf8');
 expect(source).toContain('{land?<View testID="reward-choices-row" style={{flexDirection:\'row\',gap:10}}><View style={{flex:1}}>{keepAction}</View><View style={{flex:1}}>{finishAction}</View></View>:<>{keepAction}{finishAction}</>}');
});
test('no study to attach it to means no button',async()=>{
 mockState.data=emptyData();
 const tree=await mount();
 expect(labels(tree)).toEqual([]);
});
