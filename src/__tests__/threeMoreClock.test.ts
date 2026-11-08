import React from 'react';
import {Text} from 'react-native';
import {FocusClock} from '../features/routine/PomodoroClock';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../features/routine/ui',()=>({Icon:()=>null}));
jest.mock('../lib/haptics',()=>({tapLight:()=>{}}));
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));

const renderer=require('react-test-renderer');
const PENALTY='벌점 10분·1,000원',MORE='3분만 더 하고 마치기 · 벌점 없음';
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeAll(()=>warmRender(()=>React.createElement(FocusClock,{design:'A',left:200,running:true,phase:'focus',subject:'회로',onClose:()=>{},onPause:()=>{},onFinish:()=>{}})),WARM_TIMEOUT);

async function clock(props:object){
 const onFinish=jest.fn(),onPause=jest.fn(),make=()=>React.createElement(FocusClock,{design:'A',left:200,running:true,phase:'focus',subject:'회로',onClose:()=>{},onPause,onFinish,quitPenalty:PENALTY,askQuit:()=>null,...props});let tree:any;
 await renderer.act(async()=>{tree=renderer.create(make())});
 const label=(t:any)=>[t.props.children].flat().join('');
 const texts=()=>tree.root.findAllByType(Text).map(label);
 const press=async(name:string)=>{let n=tree.root.findAllByType(Text).find((t:any)=>label(t)===name);if(!n)throw new Error('no button '+name+' in '+texts().join(' | '));while(!n.props.onPress)n=n.parent;await renderer.act(async()=>n.props.onPress())};
 return {openFinish:async()=>{const b=tree.root.findAll((n:any)=>n.props.testID==='focus-menu-button'&&typeof n.props.onPress==='function')[0];await renderer.act(async()=>b.props.onPress());await press('공부를 끝내야 하나요?');await press('그래도 공부 마치기')},texts,press,onFinish,onPause,done:()=>renderer.act(async()=>tree.unmount())};
}

test('the offer shows only inside the penalty step, and choosing it ends nothing',async()=>{
 const offer=jest.fn(),c=await clock({threeMore:{left:null,offer}});
 expect(c.texts()).not.toContain(MORE);
 await c.openFinish();
 expect(c.texts()).toContain(MORE);
 await c.press(MORE);
 expect(offer).toHaveBeenCalledTimes(1);expect(c.onFinish).not.toHaveBeenCalled();
 expect(c.texts()).not.toContain(MORE);
 await c.done();
});
test('choosing on a paused run resumes it',async()=>{
 const offer=jest.fn(),c=await clock({running:false,threeMore:{left:null,offer}});
 await c.openFinish();await c.press(MORE);
 expect(c.onPause).toHaveBeenCalledTimes(1);expect(offer).toHaveBeenCalledTimes(1);
 await c.done();
});
test('while counting it shows the time left; without the prop nothing new appears',async()=>{
 const c=await clock({threeMore:{left:125}});
 expect(c.texts()).toContain('3분만 더 · 02:05 남았어요 · 채우면 벌점 없이 마쳐요');
 await c.done();
 const plain=await clock({});
 await plain.openFinish();
 expect(plain.texts().join('|')).not.toMatch(/3분/);
 await plain.done();
});
