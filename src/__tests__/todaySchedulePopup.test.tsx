// #493XS (11/12): the home schedule popup — once per account+day, waits for other modals, one event per page.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
const renderer=require('react-test-renderer');
const mockSaved=new Map<string,string>();let mockBusy=false;const mockBlocks:string[]=[];
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async(key:string)=>mockSaved.get(key)??null),setItem:jest.fn(async(key:string,value:string)=>{mockSaved.set(key,value)})}));
jest.mock('../features/routine/ExperienceModal',()=>{const R=require('react'),{View}=require('react-native');return {ExperienceModal:({children,visible}:any)=>visible?R.createElement(View,{testID:'modal'},children):null}});
jest.mock('../features/routine/ExperienceNativeModal',()=>({useNativeModalOccupancy:()=>({busy:mockBusy})}));
jest.mock('../features/routine/NudgeToast',()=>({useToastBlock:(active:boolean,reason:string)=>{if(active)mockBlocks.push('toast:'+reason)}}));
jest.mock('../lib/animalPreference',()=>({useAnimalCharacter:()=>'C17'}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text,View,Pressable}=require('react-native');return {
 Mascot:({character}:any)=>R.createElement(View,{testID:'mascot-'+character}),
 Action:({label,onPress}:any)=>R.createElement(Pressable,{accessibilityLabel:label,onPress},R.createElement(Text,null,label)),
 Link:({label,onPress}:any)=>R.createElement(Pressable,{accessibilityLabel:label,onPress},R.createElement(Text,null,label))}});
const {TodaySchedulePopup,useTodaySchedulePopup,TODAY_SCHEDULE_DELAY_MS}=require('../features/routine/TodaySchedulePopup');
const {todayScheduleSeenKey}=require('../lib/todaySchedule');
const at=(h:number,m=0)=>new Date(2026,10,12,h,m).toISOString();
const events=[{id:'e2',source:'google',title:'영어 모의 면접',startAt:at(21),endAt:at(21,30),allDay:false},{id:'e1',source:'local',title:'실기 스터디',startAt:at(19),endAt:at(20),allDay:false,description:'강남역 3층'}];
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{mockSaved.clear();mockBusy=false;mockBlocks.length=0});
const popups=(tree:any)=>tree.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='today-schedule-popup');
const press=async(tree:any,label:string)=>{const node=tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&n.props.onPress)[0];await renderer.act(async()=>node.props.onPress())};

function Harness({accountId='acc',dayKey='2026-11-12',list=events}:{accountId?:string;dayKey?:string;list?:any[]}){
 const popup=useTodaySchedulePopup({events:list,dayKey,accountId,ready:true,focused:true});
 return <TodaySchedulePopup visible={popup.open} events={popup.pages} onClose={popup.close}/>;
}
const mountHarness=async(props:any={})=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(<Harness {...props}/>)});
 await renderer.act(async()=>{await new Promise(resolve=>setTimeout(resolve,TODAY_SCHEDULE_DELAY_MS+50))});
 return tree;
};

test('opens once for the day with the home character, records seen, and does not reopen on a later mount',async()=>{
 const first=await mountHarness();
 expect(popups(first)).toHaveLength(1);
 expect(first.root.findAll((n:any)=>n.props.testID==='mascot-C17').length).toBeGreaterThan(0);
 expect(mockSaved.get(todayScheduleSeenKey('acc','2026-11-12'))).toBe('1');
 expect(mockBlocks).toContain('toast:today-schedule');
 await press(first,'닫기');expect(popups(first)).toHaveLength(0);
 await renderer.act(async()=>first.unmount());
 const again=await mountHarness();expect(popups(again)).toHaveLength(0);
 await renderer.act(async()=>again.unmount());
 const otherAccount=await mountHarness({accountId:'acc-2'});expect(popups(otherAccount)).toHaveLength(1);
 await renderer.act(async()=>otherAccount.unmount());
});
test('waits while another modal or celebration occupies the screen, and stays closed with no events',async()=>{
 mockBusy=true;const busy=await mountHarness();
 expect(popups(busy)).toHaveLength(0);
 expect(mockSaved.has(todayScheduleSeenKey('acc','2026-11-12'))).toBe(false);
 await renderer.act(async()=>busy.unmount());mockBusy=false;
 const empty=await mountHarness({list:[]});expect(popups(empty)).toHaveLength(0);
 await renderer.act(async()=>empty.unmount());
});
test('one event per page in time order with dots; 다음 일정 then 확인했어요 closes',async()=>{
 const onClose=jest.fn();let tree:any;
 await renderer.act(async()=>{tree=renderer.create(<TodaySchedulePopup visible events={events} onClose={onClose}/>)});
 const pages=tree.root.findAll((n:any)=>typeof n.props.testID==='string'&&/^today-schedule-page-\d$/.test(n.props.testID)&&n.props.accessible===true);
 const labels=[...new Set(pages.map((n:any)=>n.props.accessibilityLabel))];
 expect(labels).toEqual(['1번째 일정, 2개 중. 19:00–20:00 실기 스터디. 강남역 3층','2번째 일정, 2개 중. 21:00–21:30 영어 모의 면접']);
 const dots=()=>tree.root.findAll((n:any)=>n.props.testID==='today-schedule-dots')[0].props.accessibilityLabel;
 expect(dots()).toBe('2개 중 1번째');
 await press(tree,'다음 일정');
 expect(dots()).toBe('2개 중 2번째');
 await press(tree,'확인했어요');expect(onClose).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});
