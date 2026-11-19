// 11/19: 오늘 탭 한 줄은 구글 연결이 24시간 안에 끊기거나 끊겼을 때만 보이고, 누르면 다시 연결 화면으로 간다.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
const renderer=require('react-test-renderer');
const mockStore:Record<string,string>={};
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async(k:string)=>mockStore[k]??null),setItem:jest.fn(async()=>{}),removeItem:jest.fn(async()=>{})}));
jest.mock('expo-notifications',()=>({SchedulableTriggerInputTypes:{DATE:'date'},cancelScheduledNotificationAsync:jest.fn(async()=>{})}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text,Pressable,View}=require('react-native');return {Notice:({children,actionLabel,onAction}:any)=>R.createElement(View,{testID:'notice'},R.createElement(Text,null,children),R.createElement(Pressable,{accessibilityLabel:actionLabel,onPress:onAction},R.createElement(Text,null,actionLabel)))}});
const {GoogleLinkNotice}=require('../features/routine/GoogleLinkNotice');
const D=24*60*60*1000,T0=Date.UTC(2026,10,19);
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);

async function show(linkedAt:number|null,now:number){
 if(linkedAt===null)delete mockStore['google.linkedAt.v1'];else mockStore['google.linkedAt.v1']=String(linkedAt);
 const go=jest.fn();let tree:any;
 await renderer.act(async()=>{tree=renderer.create(<GoogleLinkNotice onOpen={go} now={now}/>)});
 const notices=tree.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='notice');
 const text=notices.length?tree.root.findAllByType(Text).map((t:any)=>t.props.children).join(' '):'';
 return {tree,go,notices,text};
}

test('hidden with more than a day left, and when nothing was recorded',async()=>{
 for(const [at,now] of [[T0,T0],[T0,T0+6*D-1],[null,T0]] as const){
  const {tree,notices}=await show(at,now);
  expect(notices).toHaveLength(0);
  await renderer.act(async()=>tree.unmount());
 }
});
test('shown within the last 24 hours; the button opens the reconnect screen',async()=>{
 const {tree,go,notices,text}=await show(T0,T0+6*D+60_000);
 expect(notices).toHaveLength(1);
 expect(text).toContain('구글 연결이 곧 끊겨요');
 expect(text).toContain('다시 연결');
 await renderer.act(async()=>tree.root.findByProps({accessibilityLabel:'다시 연결'}).props.onPress());
 expect(go).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});
test('shown after it expired',async()=>{
 const {tree,notices,text}=await show(T0,T0+8*D);
 expect(notices).toHaveLength(1);
 expect(text).toContain('구글 연결이 끊겼어요');
 await renderer.act(async()=>tree.unmount());
});
test('the home screen places it (hidden in showcase) and points it at SettingsHub',()=>{
 const fs=require('fs'),path=require('path');
 const home=fs.readFileSync(path.join(__dirname,'..','features','routine','PriorityHomeScreen.tsx'),'utf8') as string;
 expect(home).toMatch(/showcase\?null:<GoogleLinkNotice refreshKey=\{focused\} onOpen=\{\(\)=>nav\.navigate\('SettingsHub'\)\}\/>/);
});
