import React from 'react';
import {Text} from 'react-native';
import {GoalWrapStep} from '../features/routine/GoalWrap';
import type {GoalWrapUp} from '../lib/goalWrap';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));
// BL-36: 끝맺음 한 장. '닫기'는 글자 대신 X 버튼(CloseControl)이라 접근성 이름으로 찾는다. 숫자는 goalWrapUp 그대로 보여 주고, 버튼은 부르는 쪽(기존 끝내기·고치기)으로 넘긴다.
const renderer=require('react-test-renderer');
const wrap:GoalWrapUp={startedOn:'2026-10-20',endedOn:'2026-11-01',days:13,studiedDays:4,totalSeconds:7200,bestWeek:{weekKey:'2026-10-26',seconds:4800},why:'이직하려고',finished:false};
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeAll(()=>warmRender(()=>React.createElement(GoalWrapStep,{title:'정보처리기사',wrap})),WARM_TIMEOUT);

async function step(props:object){
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(GoalWrapStep,{title:'정보처리기사',wrap,...props}))});
 const label=(t:any)=>[t.props.children].flat().join('');
 const texts=()=>tree.root.findAllByType(Text).map(label) as string[];
 const press=async(name:string)=>{let n=tree.root.findAllByType(Text).find((t:any)=>label(t)===name)??tree.root.findAll((t:any)=>t.props.accessibilityLabel===name&&typeof t.props.onPress==='function')[0];if(!n)throw new Error('no '+name+' in '+texts().join(' | '));while(!n.props.onPress)n=n.parent;await renderer.act(async()=>n.props.onPress())};
 return {texts,press,done:()=>renderer.act(async()=>tree.unmount())};
}

test('the card shows the span, study days, total time, best week and the first reason',async()=>{
 const s=await step({});
 expect(s.texts()).toEqual(expect.arrayContaining(['정보처리기사','2026년 10월 20일 ~ 2026년 11월 1일 · 13일','4일','2시간','2026년 10월 26일 주 · 1시간 20분','이직하려고']));
 await s.done();
});
test('before finishing it offers finishing and a new date; each calls back once',async()=>{
 const onFinish=jest.fn(),onRedate=jest.fn(),onClose=jest.fn(),s=await step({onFinish,onRedate,onClose});
 await s.press('끝맺기');await s.press('날짜 다시 정하기');await s.press('닫기');
 expect(onFinish).toHaveBeenCalledTimes(1);expect(onRedate).toHaveBeenCalledTimes(1);expect(onClose).toHaveBeenCalledTimes(1);
 await s.done();
});
test('a finished goal shows the card read-only, with carrying on to the next goal',async()=>{
 const onNext=jest.fn(),s=await step({wrap:{...wrap,finished:true},onNext});
 expect(s.texts()).not.toContain('끝맺기');expect(s.texts()).not.toContain('날짜 다시 정하기');
 await s.press('다음 목표로 이어 가기');expect(onNext).toHaveBeenCalledTimes(1);
 await s.done();
});
test('no study and no reason: plain zeros, no best week line, no empty reason',async()=>{
 const s=await step({wrap:{...wrap,studiedDays:0,totalSeconds:0,bestWeek:null,why:''}});
 const t=s.texts();
 expect(t).toEqual(expect.arrayContaining(['0일','0분']));
 expect(t).not.toContain('가장 많이 한 주');expect(t).not.toContain('처음 적은 이유');
 await s.done();
});
