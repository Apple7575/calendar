// BL-72 (아이디어 #11): 주간 점검 맨 위 숫자 카드. 가짜 기록만 쓴다.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {balanceAtEnd,weeklyNumbers,type KeepReader,type WeeklyNumber} from '../lib/weeklyNumbers';
import {weeklySummary} from '../lib/weeklyReview';
import {bigRecord,record} from './safeLoadLedger.fixture';
import {emptyData} from '../lib/routineModel';

jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('../lib/reservationKeepRate',()=>({reservationKeepRate:jest.fn(()=>({keptRate:0.5,pending:0}))}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 return {CardView:box,Page:box,Copy:({children}:any)=>R.createElement(Text,null,children),Notice:box,LoadingState:box,Action:box,Choice:box,Field:box,Link:box,u:{between:{}}};
});
jest.mock('../features/routine/Celebration',()=>({celebrate:()=>{}}));
let mockData:any;
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:mockData})}));
const renderer=require('react-test-renderer');

const NOW=new Date(2026,10,12,12).getTime(),WEEK='2026-11-02',BEFORE='2026-10-26';
const byId=(rows:WeeklyNumber[])=>Object.fromEntries(rows.map(r=>[r.id,r]));

test('study minutes and the time vault match the week check summary below the card, for both weeks',()=>{
 const d=bigRecord(),n=byId(weeklyNumbers(d,WEEK,NOW)),a=weeklySummary(d,WEEK,NOW),b=weeklySummary(d,BEFORE,NOW);
 expect(n.study.value).toBe(Math.floor(a.studySeconds/60));expect(n.study.previous).toBe(Math.floor(b.studySeconds/60));
 expect(n.vault.value).toBe(a.earnedMinutes-a.penaltyMinutes);expect(n.vault.previous).toBe(b.earnedMinutes-b.penaltyMinutes);
 expect(n.study.value).toBeGreaterThan(0);expect(n.study.previous).toBeGreaterThan(0);
});
test('the balance is what had built up by Sunday night, counted by each line\'s day',()=>{
 const d=bigRecord(),total=d.money!.entries.reduce((s,e)=>s+e.amount,0);
 expect(balanceAtEnd(d,'2026-11-09')).toBe(total);
 const early=d.money!.entries.filter(e=>(e.day??'')<='2026-11-01').reduce((s,e)=>s+e.amount,0);
 expect(balanceAtEnd(d,BEFORE)).toBe(early);
 expect(byId(weeklyNumbers(d,WEEK,NOW)).money).toMatchObject({value:balanceAtEnd(d,WEEK),previous:early});
});
test('arrows say only up, down or same, with the difference; nothing to compare reads as such',()=>{
 const d=record(),n=byId(weeklyNumbers(d,WEEK,NOW));
 expect(n.study.previous).toBe(0);expect(n.study.trend).toBe('up');expect(n.study.delta).toBe(`+${n.study.value}분`);
 const empty=byId(weeklyNumbers(emptyData(),WEEK,NOW));
 expect(empty.study).toMatchObject({value:0,previous:0,trend:'same',delta:'그대로',text:'0분'});
 expect(empty.money).toMatchObject({text:'0원',delta:'그대로'});
 expect(weeklyNumbers(d,WEEK,NOW).map(r=>r.id)).toEqual(['study','vault','money']);
});
test('the reservation rate comes from the reader it is given (BL-70), pending left out, null shows a dash',()=>{
 const calls:string[]=[];
 const keep:KeepReader=(_d,from,to)=>{calls.push(`${from}~${to}`);return from===WEEK?{keptRate:0.75,pending:1}:{keptRate:0.5,pending:0};};
 const n=byId(weeklyNumbers(record(),WEEK,NOW,keep));
 expect(calls).toEqual(['2026-11-02~2026-11-08','2026-10-26~2026-11-01']);
 expect(n.keep).toMatchObject({text:'75%',previous:50,trend:'up',delta:'+25%p',hint:'아직 시간이 남은 예약 1개는 빼고 셌어요'});
 const none=byId(weeklyNumbers(record(),WEEK,NOW,()=>({keptRate:null,pending:0})));
 expect(none.keep).toMatchObject({text:'—',delta:'비교할 기록 없음',trend:null,hint:'지난주에 시각을 고른 예약이 없어요'});
 expect(weeklyNumbers(record(),WEEK,NOW,keep).map(r=>r.id)).toEqual(['study','keep','vault','money']);
});
test('reading the card changes nothing in the record',()=>{
 const d=bigRecord(),before=JSON.stringify(d);weeklyNumbers(d,WEEK,NOW);expect(JSON.stringify(d)).toBe(before);
});

describe('the card',()=>{
 beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
 test('the week check passes the real keep rate to the card',async()=>{
  mockData=record();
  const {WeekNumbers}=require('../features/routine/WeekCheckScreen');
  let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(WeekNumbers,{weekKey:WEEK}))});
  expect(tree.root.findAllByType(Text).map((x:any)=>[x.props.children].flat().join(''))).toContain('예약 지킨 비율');
  await renderer.act(async()=>tree.unmount());
 });
 test('four tiles with label, value and arrow; hints behind one ⓘ; screen reader hears the change in words',async()=>{
  const {WeekNumbersView}=require('../features/routine/WeekCheckScreen');
  const numbers=weeklyNumbers(record(),WEEK,NOW,()=>({keptRate:0.5,pending:0}));
  let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(WeekNumbersView,{numbers}))});
  const t=tree.root.findAllByType(Text).map((x:any)=>[x.props.children].flat().join(''));
  expect(t[0]).toBe('지난주 숫자 · 그 전 주와 비교');
  for(const label of ['공부 시간','예약 지킨 비율','시간 보관함','돈 잔액'])expect(t).toContain(label);
  const study=tree.root.findByProps({testID:'week-number-study'});
  expect(study.props.accessibilityLabel).toMatch(/^공부 시간 \d+분, 그 전 주보다 \+\d+분 늘었어요$/);
  expect(t.some((s:string)=>s.startsWith('▲ +'))).toBe(true);
  expect(t).not.toContain('시간 보관함: 받은 시간에서 벌점을 뺀 값이에요'); // 제목 옆 ⓘ 하나로 모음
  expect([].concat(...tree.root.findAll((n:any)=>n.type==='InfoTip').map((n:any)=>n.props.text)).join(' ')).toContain('시간 보관함: 받은 시간에서 벌점을 뺀 값이에요');
  await renderer.act(async()=>tree.unmount());
 });
});
