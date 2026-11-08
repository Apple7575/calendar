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

describe('a small evening counts as done (Grace review)',()=>{
 const {eveningRequiredDone}=require('../lib/dailyPlan');
 const {homeNowCard}=require('../lib/homeNowCard');
 // the suggested evening: 내일 준비·하루 정리·씻기 are the minimum, 화면 없이 쉬기 is extra
 const checked=(d:RoutineData,c:boolean[],level?:'full'|'min')=>withDay(d,key,x=>({...x,evening:c,...(level?{guidedLevels:{...x.guidedLevels,evening:level}}:{})}));
 test('first day (small by default): the three minimum steps are enough',()=>{
  const d=checked(emptyData(),[true,true,true,false]);
  expect(eveningRequiredDone(d,key)).toBe(true);
  expect(homeNowCard(d,key,at(22)).kind).not.toBe('evening');
 });
 test('picked "전체 목표": every step is still needed',()=>{
  expect(eveningRequiredDone(checked(emptyData(),[true,true,true,false],'full'),key)).toBe(false);
  expect(eveningRequiredDone(checked(emptyData(),[true,true,true,true],'full'),key)).toBe(true);
 });
 test('a later day with no choice is full, as before',()=>{
  const later=used(emptyData(),'2026-11-07');
  expect(eveningRequiredDone(checked(later,[true,true,true,false]),key)).toBe(false);
 });
 test('home list, card and the all-day celebration use the same rule',()=>{
  expect(read('lib/homeNowCard.ts')).toContain('eveningRequiredDone(data,dayKey)');
  expect(read('features/routine/PriorityHomeScreen.tsx')).toContain('eveningRequiredDone(data,dayKey)');
  expect(read('lib/celebrationTriggers.ts')).toContain('eveningRequiredDone(data,dayKey)');
 });
});

describe('the done screen fits the friend, the card and two buttons (Diana·June)',()=>{
 const {celebrationMascotSize}=require('../lib/celebrationSize');
 test('with a result card the friend gives up room on iPhone 13 Pro, never below 120',()=>{
  expect(celebrationMascotSize({width:390,height:844,withCard:true})).toBeCloseTo(168.8,1);
  expect(celebrationMascotSize({width:390,height:500,withCard:true})).toBe(120);
 });
 test('milestones, detailed results and screens without a card keep their size',()=>{
  expect(celebrationMascotSize({width:390,height:844,milestone:true,withCard:true})).toBe(358);
  expect(celebrationMascotSize({width:390,height:844,detailedResult:true,withCard:true})).toBe(194.12);
  expect(celebrationMascotSize({width:390,height:844})).toBeCloseTo(286.96,2);
 });
 test('the content still scrolls with room under the card',()=>{
  const src=read('features/routine/CelebrationSurface.tsx');
  expect(src).toContain('<ScrollView style={{flex:1}} onLayout={e=>setViewport(e.nativeEvent.layout.height)}');
  expect(src).toContain("contentContainerStyle={{flexGrow:1,justifyContent:'center',alignItems:'center',paddingHorizontal:20,paddingBottom:20}}");
 });
});

describe('BL-54: the friend fills the height that is left (Diana)',()=>{
 const {fitCelebrationMascot}=require('../lib/celebrationSize');
 test('normal text: the friend grows into the gap, up to the size it had before',()=>{
  expect(fitCelebrationMascot({viewport:640,used:420,max:287})).toBe(220);
  expect(fitCelebrationMascot({viewport:900,used:300,max:287})).toBe(287);
 });
 test('large text: never below 120, the rest scrolls',()=>{
  expect(fitCelebrationMascot({viewport:640,used:600,max:287})).toBe(120);
 });
 test('before anything is measured it stays at the minimum, so the card is never pushed down',()=>{
  expect(fitCelebrationMascot({viewport:0,used:0,max:287})).toBe(120);
 });
 test('the done screen measures the scroll area, the title block and the card',()=>{
  const src=read('features/routine/CelebrationSurface.tsx');
  expect(src).toContain('fitCelebrationMascot(');
  expect(src).toMatch(/onLayout=\{e=>setViewport\(/);
  expect(src).toMatch(/onLayout=\{e=>setTitleH\(/);
  expect(src).toMatch(/onLayout=\{e=>setCardH\(/);
 });
});
