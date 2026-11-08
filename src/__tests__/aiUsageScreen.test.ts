// BL-22: 설정 탭 "AI 사용·비용" 화면 내용과 80% 알림 하루 1번.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {summarizeAiUsage,type LimitRow} from '../lib/aiUsage';

jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 return {CardView:box,Page:({title,children}:any)=>R.createElement(View,null,R.createElement(Text,null,title),children),Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),LoadingState:({label}:any)=>R.createElement(Text,null,label)};
});
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const {AiUsagePanel,notifyAiUsageOnce}=require('../features/routine/AiUsageScreen');
const renderer=require('react-test-renderer');

const TODAY='2026-11-08';
const limits:LimitRow[]=[{fn:'speaking-coach',daily:100,enforce:false},{fn:'ai-report',daily:10,enforce:false}];
async function texts(el:React.ReactElement){
 let tree:any;await renderer.act(async()=>{tree=renderer.create(el)});
 const out=tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
 await renderer.act(async()=>tree.unmount());return out as string[];
}
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);

describe('AiUsagePanel',()=>{
 it('읽기에 실패하면 "아직 집계 없음" 대신 "불러오지 못했어요"',async()=>{
  const t=await texts(React.createElement(AiUsagePanel,{summary:null,loading:false,failed:true}));
  expect(t.join(' ')).toContain('불러오지 못했어요');
  expect(t.join(' ')).not.toContain('아직 집계 없음');
  expect(t.join(' ')).toContain('AI 기능은 그대로');
 });
 it('집계가 없으면 "아직 집계 없음"과 AI 기능은 그대로 쓸 수 있다는 안내',async()=>{
  const t=await texts(React.createElement(AiUsagePanel,{summary:null,loading:false}));
  expect(t).toContain('아직 집계 없음');
  expect(t.join(' ')).toContain('AI 기능은 그대로');
 });
 it('기능별 오늘 n/상한, 이번 달 원, 제안·추정 표시',async()=>{
  const s=summarizeAiUsage([{day:TODAY,fn:'speaking-coach',calls:12,tokens_in:0,tokens_out:0,cost_micros:3_000_000}],limits,TODAY);
  const t=(await texts(React.createElement(AiUsagePanel,{summary:s,loading:false}))).join(' | ');
  expect(t).toContain('말하기 AI');
  expect(t).toContain('12/100회');
  expect(t).toContain('약 4,500원');
  expect(t).toContain('제안');
  expect(t).toContain('실제 청구액이 아니에요');
  expect(t).not.toContain('상한의 80%');
 });
 it('80%를 넘으면 위에 경고를 보여 준다',async()=>{
  const s=summarizeAiUsage([{day:TODAY,fn:'ai-report',calls:8,tokens_in:0,tokens_out:0,cost_micros:0}],limits,TODAY);
  const t=(await texts(React.createElement(AiUsagePanel,{summary:s,loading:false}))).join(' | ');
  expect(t).toContain('AI 리포트 오늘 8/10회');
 });
});

describe('notifyAiUsageOnce',()=>{
 const warned=summarizeAiUsage([{day:TODAY,fn:'ai-report',calls:9,tokens_in:0,tokens_out:0,cost_micros:0}],limits,TODAY);
 function deps(last:string|null){
  const store:{[k:string]:string}={};if(last)store['aiUsage.alertDay']=last;
  const sent:string[]=[];
  return {store,sent,d:{getItem:async(k:string)=>store[k]??null,setItem:async(k:string,v:string)=>{store[k]=v;},notify:async(body:string)=>{sent.push(body);},today:TODAY}};
 }
 it('경고가 있으면 오늘 한 번 보내고 날짜를 적는다',async()=>{
  const x=deps('2026-11-07');await notifyAiUsageOnce(warned,x.d);
  expect(x.sent).toHaveLength(1);expect(x.store['aiUsage.alertDay']).toBe(TODAY);
 });
 it('같은 날 두 번째는 보내지 않는다',async()=>{
  const x=deps(TODAY);await notifyAiUsageOnce(warned,x.d);expect(x.sent).toHaveLength(0);
 });
 it('알림이 실패해도 던지지 않는다',async()=>{
  const x=deps(null);await expect(notifyAiUsageOnce(warned,{...x.d,notify:async()=>{throw new Error('no permission');}})).resolves.toBeUndefined();
 });
});
