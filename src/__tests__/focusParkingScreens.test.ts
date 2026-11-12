// BL-80 screens (Diana, design/focus-parking): write from the focus menu without stopping the timer, read in the rest, see what is left on the study tab.
import React from 'react';
import {Text,TextInput} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {FocusClock} from '../features/routine/PomodoroClock';
import {ParkingStudyCard} from '../features/routine/FocusParking';
import {addParking,toggleParking,type ParkingNote} from '../lib/focusParking';
import {parkingNotes,saveParking} from '../lib/focusParkingStore';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-crypto',()=>{let n=0;return {randomUUID:()=>'id'+(++n)};});
jest.mock('../lib/haptics',()=>({tapLight:()=>{}}));
jest.mock('../lib/showcase',()=>({...jest.requireActual('../lib/showcase'),useShowcase:()=>(globalThis as any).__showcaseOn===true}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#111',textMuted:'#666',primary:'#262'}})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Pressable,Text:T,View}=require('react-native');
 return {Icon:()=>null,CardView:({children}:any)=>R.createElement(View,null,children),Copy:({children}:any)=>R.createElement(T,null,children),Link:({label,onPress}:any)=>R.createElement(Pressable,{onPress},R.createElement(T,null,label))};
});
const renderer=require('react-test-renderer');
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeAll(()=>warmRender(()=>React.createElement(FocusClock,{design:'A',left:200,running:true,phase:'focus',subject:'회로',onClose:()=>{},onPause:()=>{}})),WARM_TIMEOUT);
beforeEach(async()=>{await AsyncStorage.clear();await saveParking([]);});

const label=(t:any)=>[t.props.children].flat().join('');
async function mount(el:React.ReactElement){
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(el)});
 const texts=()=>tree.root.findAllByType(Text).map(label) as string[];
 const pressNode=async(n:any)=>{while(!n.props.onPress)n=n.parent;await renderer.act(async()=>n.props.onPress())};
 const press=async(name:string)=>{const n=tree.root.findAllByType(Text).find((t:any)=>label(t)===name);if(!n)throw new Error('no '+name+' in '+texts().join(' | '));await pressNode(n)};
 const byA11y=(name:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===name&&typeof n.props.onPress==='function')[0];
 return {tree,texts,press,byA11y,tap:async(name:string)=>renderer.act(async()=>byA11y(name).props.onPress()),done:()=>renderer.act(async()=>tree.unmount())};
}
const clockEl=(props:object,onPause=()=>{})=>React.createElement(FocusClock,{design:'A',left:200,running:true,phase:'focus',subject:'회로',onClose:()=>{},onPause,...props});
async function openMenu(c:any){const b=c.tree.root.findAll((n:any)=>n.props.testID==='focus-menu-button'&&typeof n.props.onPress==='function')[0];await renderer.act(async()=>b.props.onPress())}
const two=():ParkingNote[]=>addParking(addParking([],'기출 다시','a',1),'비밀번호 바꾸기','b',2);

describe('writing from the focus menu',()=>{
 test('the row sits right under the subject row while focusing',async()=>{
  const c=await mount(clockEl({}));await openMenu(c);
  const t=c.texts();
  expect(t.indexOf('떠오른 것 적어 두기')).toBe(t.indexOf('회로')+1);
  await c.done();
 });
 test('the row is not offered during a rest',async()=>{
  const c=await mount(clockEl({phase:'break'}));await openMenu(c);
  expect(c.texts()).not.toContain('떠오른 것 적어 두기');
  await c.done();
 });
 test('saving keeps the menu open, empties the field, counts the lines and never touches the timer',async()=>{
  const onPause=jest.fn();
  const c=await mount(clockEl({},onPause));await openMenu(c);await c.press('떠오른 것 적어 두기');
  // 안내는 시트 안 ⓘ(inline)로 접혀 있다가 누르면 아래에 펼쳐진다.
  expect(c.texts()).not.toContain('타이머는 멈추지 않아요.');
  await c.tap('적어 두기 도움말');
  expect(c.texts()).toEqual(expect.arrayContaining(['타이머는 멈추지 않아요.','쉬는 시간에 다시 볼 수 있어요.']));
  const input=()=>c.tree.root.findByType(TextInput);
  expect(input().props.maxLength).toBe(80);
  await renderer.act(async()=>input().props.onChangeText('  카톡 답하기 '));
  await c.press('적어 두기');
  expect(parkingNotes().map(n=>n.text)).toEqual(['카톡 답하기']);
  expect(input().props.value).toBe('');
  expect(c.texts()).toContain('적어 뒀어요. 지금까지 1개예요.');
  expect(onPause).not.toHaveBeenCalled();
  await c.done();
 });
 test('an empty line saves nothing',async()=>{
  const c=await mount(clockEl({}));await openMenu(c);await c.press('떠오른 것 적어 두기');
  await c.press('적어 두기');
  expect(parkingNotes()).toEqual([]);
  await c.done();
 });
 test('a failed save keeps the words so they can be sent again',async()=>{
  const c=await mount(clockEl({}));await openMenu(c);await c.press('떠오른 것 적어 두기');
  const input=()=>c.tree.root.findByType(TextInput);
  await renderer.act(async()=>input().props.onChangeText('남길 말'));
  jest.spyOn(AsyncStorage,'setItem').mockRejectedValueOnce(new Error('disk'));
  await c.press('적어 두기');
  expect(input().props.value).toBe('남길 말');
  expect(c.texts()).toContain('저장하지 못했어요. 다시 눌러 주세요.');
  expect(parkingNotes()).toEqual([]);
  await c.done();
 });
});

describe('in the rest',()=>{
 test('no button while nothing is left, and none while focusing',async()=>{
  const none=await mount(clockEl({phase:'break'}));
  expect(none.texts().join('|')).not.toContain('적어 둔 것');
  await none.done();
  await saveParking(two());
  const focus=await mount(clockEl({}));
  expect(focus.texts().join('|')).not.toContain('적어 둔 것');
  await focus.done();
 });
 test('the button counts the open lines and the list does not open by itself',async()=>{
  await saveParking(toggleParking(addParking(two(),'셋째','c',3),'a'));
  const c=await mount(clockEl({phase:'break'}));
  expect(c.texts()).toContain('적어 둔 것 2개');
  expect(c.texts()).not.toContain('공부 중 적어 둔 것');
  await c.press('적어 둔 것 2개');
  expect(c.texts()).toContain('공부 중 적어 둔 것');
  expect(c.texts()).toContain('2개 남음');
  await c.done();
 });
 test('the same button shows when the rest has run over',async()=>{
  await saveParking(two());
  const c=await mount(clockEl({phase:'idle',running:false,restOvertime:30}));
  expect(c.texts()).toContain('적어 둔 것 2개');
  await c.done();
 });
 test('ticking and removing change the list; the sheet stays open when the last open line goes',async()=>{
  await saveParking(two());
  const c=await mount(clockEl({phase:'break'}));await c.press('적어 둔 것 2개');
  await c.tap('기출 다시');
  expect(parkingNotes().find(n=>n.id==='a')?.done).toBe(true);
  expect(c.texts()).toContain('1개 남음');
  await c.tap('비밀번호 바꾸기 지우기');
  expect(parkingNotes().map(n=>n.id)).toEqual(['a']);
  expect(c.texts()).toContain('공부 중 적어 둔 것');
  expect(c.texts()).toContain('0개 남음');
  await c.done();
 });
});

describe('on the study tab',()=>{
 const card=()=>mount(React.createElement(ParkingStudyCard));
 test('no card on a first day or when everything is ticked',async()=>{
  const first=await card();expect(first.texts()).toEqual([]);await first.done();
  await saveParking(toggleParking(toggleParking(two(),'a'),'b'));
  const allDone=await card();expect(allDone.texts()).toEqual([]);await allDone.done();
 });
 test('sample mode never shows the real lines (BL-39, Grace review)',async()=>{
  await saveParking(two());
  (globalThis as any).__showcaseOn=true;
  const c=await card();
  (globalThis as any).__showcaseOn=false;
  expect(c.texts()).toEqual([]);
  await c.done();
 });
 test('up to three lines, and see all only past three',async()=>{
  await saveParking(two());
  const c=await card();
  expect(c.texts()).toEqual(['공부 중 적어 둔 것','기출 다시','비밀번호 바꾸기']);
  await c.done();
  let list=two();for(const k of ['c','d','e'])list=addParking(list,'줄 '+k,k,9);
  await saveParking(list);
  const more=await card();
  expect(more.texts()).toEqual(['공부 중 적어 둔 것','기출 다시','비밀번호 바꾸기','줄 c','모두 보기 (5)']);
  await more.press('모두 보기 (5)');
  expect(more.texts()).toEqual(['공부 중 적어 둔 것','기출 다시','비밀번호 바꾸기','줄 c','줄 d','줄 e']);
  await more.done();
 });
 test('a line can be ticked from the card',async()=>{
  await saveParking(two());
  const c=await card();await c.tap('기출 다시');
  expect(parkingNotes().find(n=>n.id==='a')?.done).toBe(true);
  await c.done();
 });
});
