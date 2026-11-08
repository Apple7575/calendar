// BL-55: the gate screen gives a pass after two fingers for 30 s or a look at the cards, and never grades or pays.
import React from 'react';
import {Text,View} from 'react-native';
import fs from 'fs';
import path from 'path';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View,Pressable}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 const btn=({label,onPress,disabled}:any)=>R.createElement(Pressable,{accessibilityLabel:label,onPress,disabled},R.createElement(Text,null,label));
 return {CardView:box,Page:({title,children}:any)=>R.createElement(View,null,R.createElement(Text,null,title),children),Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),Action:btn,Link:btn};
});
let mockSetMode:((m:string)=>void)|undefined;
let mockSegments=0;
jest.mock('../features/routine/experience',()=>({Segments:({onChange}:any)=>{mockSegments+=1;mockSetMode=onChange;return null}}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{primary:'#000',border:'#ccc',card:'#fff'}})}));
const mockPass=jest.fn(async(_m:number)=>{});
jest.mock('../lib/screenTime',()=>({startScreenTimePass:(m:number)=>mockPass(m)}));
const word=(i:number)=>({id:'w'+i,deckId:'d',front:'単語'+i,back:'뜻'+i,card:{reps:2}});
const mockRoutine:any={data:{words:Array.from({length:12},(_,i)=>word(i))},native:{supportsUseGate:true,useGate:true,usingRewards:true,passMinutesLeft:0},refreshNative:jest.fn(async()=>{})};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const {UseGateScreen}=require('../features/routine/UseGateScreen');
const renderer=require('react-test-renderer');

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{mockPass.mockClear();jest.useRealTimers()});
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join('')).join(' | ');
const nav={goBack:jest.fn()};
const mount=async()=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(UseGateScreen,{navigation:nav,route:{}}))});return tree;};
const press=async(tree:any,label:RegExp)=>{const b=tree.root.findAll((n:any)=>typeof n.props.accessibilityLabel==='string'&&label.test(n.props.accessibilityLabel)&&n.props.onPress)[0];await renderer.act(async()=>{await b.props.onPress()})};

test('two fingers for 30 seconds: a pass of the chosen minutes; lifting a finger starts over',async()=>{
 jest.useFakeTimers({now:1_000_000});
 const tree=await mount();
 const area=tree.root.findByProps({testID:'gate-hold-area'});
 const touch=(n:number)=>({nativeEvent:{touches:Array.from({length:n})}});
 await renderer.act(async()=>{area.props.onTouchStart(touch(2))});
 await renderer.act(async()=>{jest.advanceTimersByTime(20_000)});
 await renderer.act(async()=>{area.props.onTouchEnd(touch(1))});
 await renderer.act(async()=>{jest.advanceTimersByTime(15_000)});
 expect(mockPass).not.toHaveBeenCalled();
 await renderer.act(async()=>{area.props.onTouchStart(touch(2))});
 await renderer.act(async()=>{jest.advanceTimersByTime(30_500)});
 jest.useRealTimers();
 await renderer.act(async()=>{await new Promise(r=>setTimeout(r,0))});
 expect(mockPass).toHaveBeenCalledWith(10);
 expect(texts(tree)).toContain('10분 열렸어요');
 await renderer.act(async()=>tree.unmount());
});

test('ten cards, looked at one by one: the pass at the last one',async()=>{
 const tree=await mount();
 await renderer.act(async()=>{mockSetMode!('words')});
 for(let i=0;i<9;i++)await press(tree,/^다음$/);
 expect(mockPass).not.toHaveBeenCalled();
 await press(tree,/다 봤어요/);
 expect(mockPass).toHaveBeenCalledWith(10);
 await renderer.act(async()=>tree.unmount());
});

test('without use on (or on a build without the gate) it only says so',async()=>{
 const saved=mockRoutine.native;mockRoutine.native={...saved,usingRewards:false};
 const tree=await mount();
 expect(texts(tree)).toContain('시간 사용을 켜야');
 expect(tree.root.findAll((n:any)=>n.props.testID==='gate-hold-area')).toHaveLength(0);
 mockRoutine.native=saved;
 await renderer.act(async()=>tree.unmount());
});

test('the screen never grades, saves or pays: no update, no reward calls',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../features/routine/UseGateScreen.tsx'),'utf8');
 for(const word of ['update(','gradeWord','paid','reward(','syncRewards','setItem'])expect(src).not.toContain(word);
 expect(src).toContain('startScreenTimePass(minutes)');
});


test('BL-57: no studied words: no choice row, just the two-finger hold',async()=>{
 const saved=mockRoutine.data;mockRoutine.data={words:[]};mockSegments=0;
 const tree=await mount();
 expect(mockSegments).toBe(0);
 expect(tree.root.findAll((n:any)=>n.props.testID==='gate-hold-area').length).toBeGreaterThan(0);
 mockRoutine.data=saved;
 await renderer.act(async()=>tree.unmount());
 mockSegments=0;
 const withWords=await mount();
 expect(mockSegments).toBeGreaterThan(0);
 await renderer.act(async()=>withWords.unmount());
});
