// BL-33 ④ (build 56): the bench screen reads one sentence, scores it, and keeps numbers only.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View,Pressable}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 return {CardView:box,Page:({title,children,footer}:any)=>R.createElement(View,null,R.createElement(Text,null,title),children,footer),Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),
  Action:({label,onPress}:any)=>R.createElement(Pressable,{accessibilityLabel:label,onPress},R.createElement(Text,null,label))};
});
jest.mock('../features/routine/experience',()=>({Segments:()=>null}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:()=>{}}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
let mockOnText:((t:string)=>void)|undefined;
const mockStart=jest.fn(async(onText:(t:string)=>void,..._rest:unknown[])=>{mockOnText=onText;return {stats:()=>({restarts:1,gapsMs:[90],firstAudioMs:300,seconds:30}),text:()=>'',stop:async()=>mockHeard}});
let mockHeard='';
jest.mock('../lib/stt',()=>({isLiveSttAvailable:()=>true,startContinuousLive:(...a:any[])=>(mockStart as any)(...a)}));
const {SpeechBenchScreen}=require('../features/routine/SpeechBenchScreen');
const {loadBench,BENCH_SCRIPTS}=require('../lib/speechBench');
const {speechHints}=require('../lib/speechOptions');
const renderer=require('react-test-renderer');

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);

const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join('')).join(' | ');
const press=async(tree:any,label:RegExp)=>{const b=tree.root.findAll((n:any)=>typeof n.props.accessibilityLabel==='string'&&label.test(n.props.accessibilityLabel))[0];await renderer.act(async()=>{await b.props.onPress()})};

test('read with v2, stop, and only the score is kept',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(SpeechBenchScreen,{}))});
 expect(texts(tree)).toContain(BENCH_SCRIPTS[0].text);
 await press(tree,/새 설정으로 읽기 시작/);
 expect(mockStart.mock.calls[0][2]).toBe('ko-KR');
 expect(mockStart.mock.calls[0][3]).toEqual({profile:'v2',hints:speechHints(BENCH_SCRIPTS[0].question)});
 await renderer.act(async()=>{mockOnText!('오늘은 아침에')});
 expect(texts(tree)).toContain('듣는 중…');
 mockHeard=BENCH_SCRIPTS[0].text.replace('복습','보습');
 await press(tree,/다 읽었어요/);
 expect(texts(tree)).toMatch(/글자 오류율 1% \(새 설정 · 조용·가까이\)/);
 const saved=await loadBench();
 expect(saved).toHaveLength(1);
 expect(saved[0]).toMatchObject({profile:'v2',condition:'quiet-near',scriptId:'ko-day',restarts:1,gapsMs:[90]});
 expect(JSON.stringify(saved)).not.toContain('보습');
 await renderer.act(async()=>tree.unmount());
});

test('nothing heard: nothing saved',async()=>{
 mockHeard='';
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(SpeechBenchScreen,{}))});
 const before=(await loadBench()).length;
 await press(tree,/읽기 시작/);await press(tree,/다 읽었어요/);
 expect(texts(tree)).toContain('기록하지 않았어요');
 expect(await loadBench()).toHaveLength(before);
 await renderer.act(async()=>tree.unmount());
});

test('stopped in the middle (leaving, the app going back, or the recogniser stopping): the mic stops and nothing is saved (Theo review)',async()=>{
 mockHeard='오늘은 아침에 일찍';
 const {AppState}=require('react-native');
 let change:((s:string)=>void)|undefined;
 const spy=jest.spyOn(AppState,'addEventListener').mockImplementation((_:any,fn:any)=>{change=fn;return {remove:()=>{}} as any});
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(SpeechBenchScreen,{}))});
 const before=(await loadBench()).length;
 await press(tree,/읽기 시작/);
 await renderer.act(async()=>{change!('inactive')});
 await renderer.act(async()=>{await new Promise(r=>setTimeout(r,0))});
 expect(texts(tree)).toContain('중간에 멈춰서 기록하지 않았어요');
 expect(await loadBench()).toHaveLength(before);
 const onStopped=mockStart.mock.calls.at(-1)![1] as unknown as (r:string)=>void;
 await press(tree,/읽기 시작/);
 const stoppedAgain=mockStart.mock.calls.at(-1)![1] as unknown as (r:string)=>void;
 await renderer.act(async()=>{stoppedAgain('silent');await new Promise(r=>setTimeout(r,0))});
 expect(texts(tree)).toContain('소리가 들리지 않아 멈췄어요');
 expect(await loadBench()).toHaveLength(before);
 expect(onStopped).toBeDefined();
 spy.mockRestore();
 await renderer.act(async()=>tree.unmount());
});
