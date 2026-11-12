// BL-77: radio screen, study home line, and the guard that stops the radio when a focus run starts.
import React from 'react';
import {Text,View} from 'react-native';
import {createEmptyCard,State} from 'ts-fsrs';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import type {BookTimer} from '../lib/bookStudy';

jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 return {CardView:box,Page:({title,children}:any)=>R.createElement(View,null,R.createElement(Text,null,title),children),Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),
  Action:({label,disabled,onPress}:any)=>R.createElement(Text,{testID:'action',disabled,onPress},label),Link:({label,onPress}:any)=>R.createElement(Text,{testID:'link',onPress},label)};
});
jest.mock('../features/routine/experience',()=>{const R=require('react'),{Text}=require('react-native');return {MenuRow:({title}:any)=>R.createElement(Text,null,title)};});
const mockRoutine:{data:any;dayKey:string}={data:{},dayKey:''};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const mockPlayer={state:{status:'idle',index:0,total:0,step:null} as any,start:jest.fn(async(..._a:any[])=>{}),stop:jest.fn(async()=>{}),rate:jest.fn(async(_v:number)=>{})};
jest.mock('../lib/commuteRadioPlayer',()=>({RADIO_RATES:[.8,1,1.2,1.5],setRadioRate:(v:number)=>mockPlayer.rate(v),radioState:()=>mockPlayer.state,subscribeRadio:()=>()=>{},startRadio:(...a:any[])=>mockPlayer.start(...a),stopRadio:()=>mockPlayer.stop(),pauseRadio:async()=>{},resumeRadio:async()=>{}}));

const {n3Deck}=require('../lib/n3Deck');
const {emptyData,encodeCard,mergePublishedDeck,routineDay}=require('../lib/routineModel');
const {setSwitchesForTest}=require('../lib/featureSwitches');
const {CommuteRadioGuard,CommuteRadioHomeLine,CommuteRadioScreen}=require('../features/routine/CommuteRadioScreen');
const renderer=require('react-test-renderer');

const now=new Date('2026-11-09T08:00:00+09:00'),key=routineDay(now);
const reviewCard=(iso:string)=>encodeCard({...createEmptyCard(new Date('2026-11-01T00:00:00Z')),state:State.Review,reps:3,due:new Date(iso)});
function due(n:number){
 const d=mergePublishedDeck(emptyData(),n3Deck,now),ids=d.words.filter((w:any)=>w.kind!=='sentence').slice(0,n).map((w:any)=>w.id);
 return {...d,words:d.words.map((w:any)=>ids.includes(w.id)?{...w,card:reviewCard(new Date(now.getTime()-60000).toISOString())}:w)};
}
const focus=(over:Partial<BookTimer>={}):BookTimer=>({id:'t',subject:'수학',startedAt:now.toISOString(),phase:'focus',endsAt:0,remaining:60,running:true,...over});
const nav={goBack:jest.fn()};

async function texts(el:React.ReactElement){
 let tree:any;await renderer.act(async()=>{tree=renderer.create(el)});
 const all=tree.root.findAllByType(Text).map((t:any)=>({text:[t.props.children].flat().join(''),props:t.props}));
 await renderer.act(async()=>tree.unmount());return all as {text:string;props:any}[];
}
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{setSwitchesForTest({});mockPlayer.state={status:'idle',index:0,total:0,step:null};mockPlayer.start.mockClear();mockPlayer.stop.mockClear();mockRoutine.data=due(2);mockRoutine.dayKey=key;});

test('screen: today\'s review count and a start button that hands the queue and notes to the player',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 const start=tree.root.findAllByProps({testID:'action'})[0];
 expect([start.props.children].flat().join('')).toBe('듣기 시작 · 2장');
 expect(start.props.disabled).toBe(false);
 await renderer.act(async()=>{start.props.onPress()});
 const [steps,notes]=mockPlayer.start.mock.calls[0];
 expect(steps.map((s:any)=>s.kind)).toEqual(['word','sentence','word','sentence']);
 expect(notes.size).toBe(2);
 await renderer.act(async()=>tree.unmount());
});

test('screen: during a focus run it explains why, and start is off',async()=>{
 mockRoutine.data={...due(2),bookTimer:focus()};
 const t=await texts(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}));
 expect(t.map(x=>x.text).join(' ')).toContain('집중이 끝나면 들을 수 있어요');
 expect(t.find(x=>x.props.testID==='action')!.props.disabled).toBe(true);
});

test('screen: while playing it shows the word and pause / stop',async()=>{
 mockPlayer.state={status:'playing',index:1,total:4,card:1,cards:2,step:{wordId:'w',noteId:'n',kind:'sentence',front:'会社'}};
 const t=(await texts(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))).map(x=>x.text);
 expect(t).toEqual(expect.arrayContaining(['듣는 중 · 1 / 2장','会社','예문','일시정지','그만 듣기']));
});

test('switch off: the screen rests and the player is never started',async()=>{
 setSwitchesForTest({device:{commuteRadio:false}});
 const t=(await texts(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))).map(x=>x.text).join(' ');
 expect(t).toContain('통근 라디오를 잠시 쉬어요');
 expect(mockPlayer.start).not.toHaveBeenCalled();
});

test('study home line: "듣기 · 오늘 복습 N장", hidden with no review cards',async()=>{
 expect((await texts(React.createElement(CommuteRadioHomeLine,{onOpen:()=>{}}))).map(x=>x.text)).toEqual(['듣기 · 오늘 복습 2장']);
 mockRoutine.data=due(0);
 expect(await texts(React.createElement(CommuteRadioHomeLine,{onOpen:()=>{}}))).toEqual([]);
});

test('content/rate controls have selected states and sentence-only is passed to the player',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 const control=(label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function')[0];
 await renderer.act(async()=>control('예문만').props.onPress());
 expect(control('예문만').props.accessibilityState.checked).toBe(true);
 await renderer.act(async()=>control('1.2배속').props.onPress());expect(mockPlayer.rate).toHaveBeenCalledWith(1.2);
 await renderer.act(async()=>tree.root.findAllByProps({testID:'action'})[0].props.onPress());
 expect(mockPlayer.start.mock.calls[0][0].map((s:any)=>s.kind)).toEqual(['sentence','sentence']);
 await renderer.act(async()=>tree.unmount());
});

test('registered Korean can be hidden and unavailable translations are honest',async()=>{
 mockPlayer.state={status:'playing',index:1,total:2,card:1,cards:1,step:{front:'会社',kind:'sentence',wordMeaning:'회사',sentence:'会社へ行きます。',sentenceMeaning:''}};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 const text=()=>tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join('')).join(' ');
 expect(text()).toContain('会社へ行きます。');expect(text()).toContain('단어 뜻 · 회사');expect(text()).toContain('등록된 한국어 해석이 없어요.');
 const toggle=()=>tree.root.findAll((n:any)=>n.props.accessibilityRole==='switch'&&typeof n.props.onPress==='function')[0];
 await renderer.act(async()=>toggle().props.onPress());expect(toggle().props.accessibilityState.checked).toBe(false);expect(text()).not.toContain('단어 뜻 · 회사');
 await renderer.act(async()=>tree.unmount());
});

test('guard: a focus run starting stops the radio; a break does not',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioGuard))});
 expect(mockPlayer.stop).not.toHaveBeenCalled();
 mockRoutine.data={...due(2),bookTimer:focus({phase:'break'})};
 await renderer.act(async()=>{tree.update(React.createElement(CommuteRadioGuard))});
 expect(mockPlayer.stop).not.toHaveBeenCalled();
 mockRoutine.data={...due(2),bookTimer:focus()};
 await renderer.act(async()=>{tree.update(React.createElement(CommuteRadioGuard))});
 expect(mockPlayer.stop).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});

test('guard: turning the switch off stops the radio',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioGuard))});
 await renderer.act(async()=>{setSwitchesForTest({device:{commuteRadio:false}})});
 expect(mockPlayer.stop).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});
