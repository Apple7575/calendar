// BL-124: long radio screen, study home line and guard.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#000',primary:'#0a0',primarySoft:'#cfc',border:'#ccc'}})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 return {CardView:box,Page:({title,children}:any)=>R.createElement(View,null,R.createElement(Text,null,title),children),Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),
  Action:({label,disabled,onPress}:any)=>R.createElement(Text,{testID:'action',disabled,onPress},label),Link:({label,onPress}:any)=>R.createElement(Text,{testID:'link',onPress},label)};
});
jest.mock('../features/routine/experience',()=>{const R=require('react'),{Text}=require('react-native');return {MenuRow:({title}:any)=>R.createElement(Text,null,title)};});
const mockRoutine:{data:any;dayKey:string}={data:{},dayKey:''};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const mockPlayer={state:{status:'idle',index:0,total:0,sentence:null,stalled:false,keepFailed:false} as any,start:jest.fn(async(..._a:any[])=>{}),seek:jest.fn(async(..._a:any[])=>{}),stop:jest.fn(async()=>{})};
jest.mock('../lib/longRadioPlayer',()=>({longRadioState:()=>mockPlayer.state,subscribeLongRadio:()=>()=>{},startLongRadio:(...a:any[])=>mockPlayer.start(...a),seekLongRadio:(...a:any[])=>mockPlayer.seek(...a),stopLongRadio:()=>mockPlayer.stop(),
 pauseLongRadio:async()=>{},resumeLongRadio:async()=>{},fakeLongResolver:()=>null,realLongResolver:()=>null}));
jest.mock('../lib/commuteRadioPlayer',()=>({stopRadio:async()=>{}}));

const {emptyData}=require('../lib/routineModel');
const {setSwitchesForTest}=require('../lib/featureSwitches');
const {LongRadioGuard,LongRadioHomeLine,LongRadioScreen}=require('../features/routine/LongRadioScreen');
const renderer=require('react-test-renderer');
const nav={goBack:jest.fn()};
const el=()=>React.createElement(LongRadioScreen,{navigation:nav,route:{}});

async function mount(e:React.ReactElement){let tree:any;await renderer.act(async()=>{tree=renderer.create(e)});return tree;}
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{setSwitchesForTest({});mockPlayer.state={status:'idle',index:0,total:0,sentence:null,stalled:false,keepFailed:false};mockPlayer.start.mockClear();mockPlayer.seek.mockClear();mockPlayer.stop.mockClear();mockRoutine.data=emptyData();mockRoutine.dayKey='2026-11-10';});

test('idle: unlearned words are previewed, text is hidden (numbered rows), start plays from the first sentence',async()=>{
 const tree=await mount(el()),t=texts(tree).join(' ');
 expect(t).toContain('듣기 전에 볼 단어');
 expect(t).toContain('아직 안 배웠어요');
 expect(t).toContain('문장 1');
 expect(t).not.toContain('毎朝');
 const start=tree.root.findAllByProps({testID:'action'})[0];
 await renderer.act(async()=>{start.props.onPress()});
 expect(mockPlayer.start.mock.calls[0][0]).toHaveLength(5);
 expect(mockPlayer.start.mock.calls[0][2]).toBe(0);
 await renderer.act(async()=>tree.unmount());
});

test('"글 보기" shows the sentences; tapping a sentence while idle starts from there, while playing it jumps',async()=>{
 const tree=await mount(el());
 const toggle=tree.root.findAllByProps({testID:'link'}).find((l:any)=>l.props.children==='글 보기');
 await renderer.act(async()=>{toggle.props.onPress()});
 expect(texts(tree).join(' ')).toContain('毎朝');
 const rows=()=>tree.root.findAll((n:any)=>n.props.accessibilityLabel==='3번째 문장부터 듣기'&&typeof n.props.onPress==='function');
 await renderer.act(async()=>{rows()[0].props.onPress()});
 expect(mockPlayer.start.mock.calls[0][2]).toBe(2);
 mockPlayer.state={...mockPlayer.state,status:'playing',index:0,total:5};
 await renderer.act(async()=>{tree.update(el())});
 await renderer.act(async()=>{rows()[0].props.onPress()});
 expect(mockPlayer.seek).toHaveBeenCalledWith(2);
 await renderer.act(async()=>tree.unmount());
});

test('playing: shows the place, pause and stop; the current sentence is marked',async()=>{
 mockPlayer.state={status:'playing',index:1,total:5,sentence:{id:'s2',ja:'x'},stalled:false,keepFailed:false};
 const tree=await mount(el()),t=texts(tree);
 expect(t).toEqual(expect.arrayContaining(['일시정지','그만 듣기']));
 expect(t.join(' ')).toContain('듣는 중 · 2 / 5문장');
 expect(tree.root.findAll((n:any)=>n.props.accessibilityState?.selected===true&&typeof n.props.onPress==='function')).toHaveLength(1);
 await renderer.act(async()=>tree.unmount());
});

test('a stalled or keep-alive-failed radio says so',async()=>{
 mockPlayer.state={status:'paused',index:1,total:5,sentence:{id:'s2',ja:'x'},stalled:true,keepFailed:true};
 const t=texts(await mount(el())).join(' ');
 expect(t).toContain('소리가 끊겨서 멈췄어요');
 expect(t).toContain('화면을 끄면 소리가 끊길 수 있어요');
});

test('switch off: the screen rests; the home line shows the program title',async()=>{
 setSwitchesForTest({device:{longRadio:false}});
 expect(texts(await mount(el())).join(' ')).toContain('긴 라디오를 잠시 쉬어요');
 expect(mockPlayer.start).not.toHaveBeenCalled();
 expect(texts(await mount(React.createElement(LongRadioHomeLine,{onOpen:()=>{}})))[0]).toContain('긴 라디오 ·');
});

test('guard: stops the radio during a focus run',async()=>{
 mockRoutine.data={...emptyData(),bookTimer:{id:'t',subject:'수학',startedAt:'2026-11-10T00:00:00Z',phase:'focus',endsAt:0,remaining:60,running:true}};
 const tree=await mount(React.createElement(LongRadioGuard));
 expect(mockPlayer.stop).toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});
