import React from 'react';
import {Text} from 'react-native';
import {emptyData,withDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {warmRender,WARM_TIMEOUT} from './warmRender';

const mockNavigate=jest.fn();
let mockData:RoutineData;
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate}),useIsFocused:()=>true}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:mockData,dayKey:'2026-11-08'})}));
jest.mock('../features/routine/ui',()=>{const {Text}=require('react-native');return {CharacterPeek:({character,action}:{character:string;action:string})=>require('react').createElement(Text,{testID:'friend'},character+':'+action)};});
jest.mock('../features/routine/PriorityMissionCard',()=>{const {Text}=require('react-native');return {PriorityMissionCard:()=>require('react').createElement(Text,null,'OLD MISSION CARD')};});
jest.mock('../lib/friendNudge',()=>{const real=jest.requireActual('../lib/friendNudge');return {...real,friendNudge:jest.fn(real.friendNudge)};});
jest.mock('../features/routine/FriendNudgeBubble',()=>({FriendNudgeBubble:()=>null,useNudgeClosed:()=>({closed:null,close:()=>{}})}));
jest.mock('../features/routine/PriorityUI',()=>{const R=require('react'),{Pressable,Text}=require('react-native');return {usePriorityVisuals:()=>({paper:'#fff',ink:'#000',muted:'#666',brand:'#0a0',success:'#0b0',line:'#ccc'}),PriorityButton:({label,onPress}:{label:string;onPress:()=>void})=>R.createElement(Pressable,{onPress},R.createElement(Text,null,label))};});
const {HomeNowCard}=require('../features/routine/HomeNowCard');
const {FeatureBoundary}=require('../features/routine/FeatureBoundary');
const renderer=require('react-test-renderer');
const yesterday=(d:RoutineData)=>withDay(d,'2026-11-07',x=>({...x,paid:{...x.paid,morning:10},morning:[true,true,true]}));
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;mockData=yesterday(emptyData())});
beforeAll(()=>warmRender(()=>React.createElement(HomeNowCard)),WARM_TIMEOUT);
beforeEach(()=>{mockNavigate.mockClear();jest.useFakeTimers({doNotFake:['nextTick','setImmediate']});});
afterEach(()=>{jest.useRealTimers()});

async function show(at:Date,data:RoutineData){
 jest.setSystemTime(at);mockData=data;let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(HomeNowCard))});
 const label=(t:any)=>[t.props.children].flat().join('');
 return {tree,texts:()=>tree.root.findAllByType(Text).map(label),press:async(name:string)=>{let n=tree.root.findAllByType(Text).find((t:any)=>label(t)===name);while(!n.props.onPress)n=n.parent;await renderer.act(async()=>n.props.onPress())},done:()=>renderer.act(async()=>tree.unmount())};
}

test('morning 8:00 shows the order bar and the morning routine with the polar bear, and opens it',async()=>{
 const c=await show(new Date(2026,10,8,8),yesterday(emptyData()));
 expect(c.texts()).toEqual(expect.arrayContaining(['아침','아침 루틴','C01:A04']));
 await c.press('아침 루틴 시작');
 expect(mockNavigate).toHaveBeenCalledWith('GuidedRoutine',{slot:'morning'});
 await c.done();
});
test('the first action plays once, then the friend settles into its loop',async()=>{
 const c=await show(new Date(2026,10,8,8),yesterday(emptyData()));
 await renderer.act(async()=>{jest.advanceTimersByTime(3000)});
 expect(c.texts()).toContain('C01:A01');
 await c.done();
});
test('afternoon with a planned subject uses the existing mission card (start and penalty checks unchanged)',async()=>{
 const {savePriorityDay}=require('../lib/priorityPlan');
 const d=savePriorityDay(withDay(yesterday(emptyData()),'2026-11-08',x=>({...x,paid:{...x.paid,morning:10},morning:[true,true,true]})),'2026-11-08',[{id:'a',subject:'전기공사기사 실기',action:'기출 1번',preparation:'',target:'',minimum:120}],new Date(2026,10,8,5));
 const c=await show(new Date(2026,10,8,14),d);
 expect(c.texts()).toContain('OLD MISSION CARD');
 await c.done();
});
test('if the new card fails to draw, the boundary shows the old card',async()=>{
 const spy=jest.spyOn(console,'error').mockImplementation(()=>{}),warn=jest.spyOn(console,'warn').mockImplementation(()=>{});
 const Boom=()=>{throw new Error('boom')};
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(FeatureBoundary,{name:'nowCard',fallback:React.createElement(Text,null,'OLD MISSION CARD')},React.createElement(Boom)))});
 expect(tree.root.findAllByType(Text).map((t:any)=>t.props.children)).toContain('OLD MISSION CARD');
 await renderer.act(async()=>tree.unmount());spy.mockRestore();warn.mockRestore();
});
test('#37: each friend sits on its own tile; during a focus run there is no friend on the card',async()=>{
 const {friendTile}=require('../theme/themes');
 const m=await show(new Date(2026,10,8,8),yesterday(emptyData()));
 const tile=m.tree.root.findAll((n:any)=>n.props.testID==='now-friend'&&typeof n.type==='string')[0];
 expect([tile.props.style].flat().find((s:any)=>s?.backgroundColor)?.backgroundColor).toBe(friendTile.dark.C01); // 테스트의 기본 테마는 다크
 await m.done();
 const {startBookTimer}=require('../lib/bookStudy');
 const f=await show(new Date(2026,10,8,14),startBookTimer(yesterday(emptyData()),'run','수능',new Date(2026,10,8,13,50).getTime(),1500));
 expect(f.texts()).toContain('집중 이어 가기');
 expect(f.tree.root.findAll((n:any)=>n.props.testID==='now-friend').length).toBe(0);
 expect(f.tree.root.findAll((n:any)=>n.props.testID==='friend').length).toBe(0);
 await f.done();
});
test('S2-22: the 18:00·20:30 bubble asks whether you studied today, not whether the whole routine is done (Grace review 2)',async()=>{
 const {friendNudge}=require('../lib/friendNudge');
 // 2분 17초 공부한 날: 공부는 했고(studiedToday) 루틴은 다 안 했다(todayDone false).
 const studied={...yesterday(emptyData()),bookSessions:[{id:'s1',subject:'수능',seconds:137,note:'',rewardMode:'output',completedAt:new Date(2026,10,8,15).toISOString()}]} as unknown as RoutineData;
 friendNudge.mockClear();
 const c=await show(new Date(2026,10,8,18,5),studied);
 expect(friendNudge).toHaveBeenCalled();
 expect(friendNudge.mock.calls.at(-1)[0].todayDone).toBe(true);
 await c.done();
});
test('with a friend on top the card has square top corners, so the seam has no notch (June review 2)',async()=>{
 const {View}=require('react-native');
 const c=await show(new Date(2026,10,8,8),yesterday(emptyData()));
 const card=c.tree.root.findByProps({testID:'now-card'}).findAllByType(View).find((v:any)=>v.props.style?.backgroundColor==='#fff');
 expect(card.props.style).toMatchObject({borderTopLeftRadius:0,borderTopRightRadius:0});
 await c.done();
});
