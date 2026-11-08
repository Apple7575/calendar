// BL-17 (lead's decisions 11/8, Diana weekly check W2·W3, check 2 W2-7): the first day starts small, and a deadline
// already gone is not shown. BL-53: the goal total line on the done screen is centred like the lines above it.
import {emptyData,withDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {defaultGuidedLevel,isFirstDay,routineIntro} from '../lib/dailyPlan';

jest.mock('../lib/supabase',()=>({supabase:{}}));
const fs=require('fs'),path=require('path');
const read=(f:string)=>fs.readFileSync(path.join(__dirname,'..',f),'utf8') as string;
const key='2026-11-08',at=(h:number,m=0)=>new Date(2026,10,8,h,m).getTime();
const used=(d:RoutineData,day:string,paid=10)=>withDay(d,day,x=>({...x,paid:{...x.paid,morning:paid},morning:[true,true,true]}));

describe('the first day',()=>{
 test('is a day with no day before it in the record',()=>{
  expect(isFirstDay(emptyData(),key)).toBe(true);
  expect(isFirstDay(withDay(emptyData(),key,x=>x),key)).toBe(true);
  expect(isFirstDay(used(emptyData(),'2026-11-07'),key)).toBe(false);
 });
 test('starts morning and evening at "오늘은 작게"',()=>{
  expect(defaultGuidedLevel(emptyData(),key,'morning')).toBe('min');
  expect(defaultGuidedLevel(emptyData(),key,'evening')).toBe('min');
 });
 test('later days keep the old rule: full, or small on a day back after a missed morning',()=>{
  const yesterdayDone=used(emptyData(),'2026-11-07');
  expect(defaultGuidedLevel(yesterdayDone,key,'morning')).toBe('full');
  expect(defaultGuidedLevel(yesterdayDone,key,'evening')).toBe('full');
  const missedYesterday=used(withDay(emptyData(),'2026-11-07',x=>x),'2026-11-06');
  expect(defaultGuidedLevel(missedYesterday,key,'morning')).toBe('min');
  expect(defaultGuidedLevel(missedYesterday,key,'evening')).toBe('full');
 });
 test('the lead can still pick "전체 목표"; a saved choice always wins',()=>{
  const src=read('features/routine/GuidedRoutineScreen.tsx');
  expect(src).toContain('day.guidedLevels?.[slot]??defaultGuidedLevel(data,dayKey,slot)');
  expect(src).toContain("{id:'full',label:'전체 목표'}");
 });
});

describe('the morning deadline (W2, W2-7)',()=>{
 test('before 07:00 it is said',()=>{
  expect(routineIntro('morning',at(5,30))).toBe('07:00까지 하루를 준비해요.');
  expect(routineIntro('morning',at(6,59))).toBe('07:00까지 하루를 준비해요.');
 });
 test('from 07:00 on, a time already gone is not shown',()=>{
  expect(routineIntro('morning',at(7))).toBe('오늘 하루를 준비해요.');
  expect(routineIntro('morning',at(14))).toBe('오늘 하루를 준비해요.');
 });
 test('the evening words are unchanged, and the screen uses these words',()=>{
  expect(routineIntro('evening',at(21))).toBe('잠들기 전 내일의 나를 챙겨요.');
  const src=read('features/routine/GuidedRoutineScreen.tsx');
  expect(src).toContain('routineIntro(slot,');
  expect(src).not.toContain("'07:00까지 하루를 준비해요.'");
 });
});

describe('BL-53: the done screen totals sit centred under the centred lines',()=>{
 test('both total lines are centred',()=>{
  const src=read('features/routine/CompletionScreen.tsx');
  expect(src).toContain("<Copy size={13} style={{textAlign:'center'}}>오늘 단어 합계");
  expect(src).toContain("<Copy size={13} style={{textAlign:'center'}}>오늘 이 목표에서 받은 합계");
 });
});
