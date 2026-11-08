// Diana·June weekly check #2 (team-reports/design/weekly-check-2026-11-15): W2-4 (BL-49), W2-5 (BL-50), W2-6 (BL-51).
import {emptyData,withDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {availableLine} from '../lib/timeWallet';
import {SUGGESTED_MORNING,shownStepDetail} from '../lib/dailyPlan';
import {homeNowCard} from '../lib/homeNowCard';

jest.mock('../lib/supabase',()=>({supabase:{}}));

describe('W2-4: the minutes just earned next to "0 minutes usable" say why',()=>{
 test('before Screen Time is connected the line gives the reason; the figures are unchanged',()=>{
  expect(availableLine({connected:false,available:0})).toBe('지금 사용 가능 0분 · 스크린타임을 연결하면 쓸 수 있어요');
 });
 test('once connected it stays as it was',()=>{
  expect(availableLine({connected:true,available:12})).toBe('지금 사용 가능 12분');
  expect(availableLine({connected:true,available:0})).toBe('지금 사용 가능 0분');
 });
 test('the morning done screen uses it',()=>{
  const src=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/CompletionScreen.tsx'),'utf8');
  expect(src).toContain('availableLine(wallet)');
 });
});

describe('W2-5: the morning study step says what its timer does',()=>{
 test('the suggested step no longer promises 25/5 under a single timer',()=>{
  const study=SUGGESTED_MORNING.find(s=>s.id==='study')!;
  expect(study.detail).not.toMatch(/25분 집중/);
  expect(shownStepDetail(study)).toBe('전기공사기사 우선 · 60분 동안 공부해요.');
 });
 test('a routine saved with the old words shows the timer it really has, even if its minutes were changed',()=>{
  const old={id:'study',title:'아침 공부',detail:'전기공사기사 우선 · 25분 집중 / 5분 휴식.',minimum:false,minutes:45};
  expect(shownStepDetail(old)).toBe('전기공사기사 우선 · 45분 동안 공부해요.');
 });
 test('words the lead wrote are never changed',()=>{
  expect(shownStepDetail({id:'study',title:'아침 공부',detail:'25분 집중 / 5분 휴식으로 해요',minimum:false,minutes:60})).toBe('25분 집중 / 5분 휴식으로 해요');
 });
 test('the routine screen shows the corrected words',()=>{
  const src=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/GuidedRoutineScreen.tsx'),'utf8');
  expect(src).toContain('shownStepDetail(step)');
  expect(src).not.toMatch(/\{step\.detail\}|:step\?\.detail\}/);
 });
});

describe('W2-6: the night card only says everything is done when it is',()=>{
 const key='2026-11-08',at=(h:number)=>new Date(2026,10,8,h).getTime();
 const base=():RoutineData=>withDay({...emptyData(),eveningSteps:['정리','일기']} as unknown as RoutineData,'2026-11-07',x=>({...x,paid:{...x.paid,morning:10},morning:[true,true,true]}));
 const evening=(d:RoutineData)=>withDay(d,key,x=>({...x,evening:[true,true],paid:{...x.paid,morning:10},morning:[true,true,true]}));
 test('steps of my order still left: "오늘 루틴 끝", and the steps show which',()=>{
  const c=homeNowCard(evening(base()),key,at(22));
  expect(c.kind).toBe('done');
  expect(c.steps.some(s=>!s.done)).toBe(true);
  expect(c.title).toBe('오늘 루틴 끝');
 });
 test('nothing of my order left to show (order off): "오늘 할 일 끝" as before',()=>{
  const c=homeNowCard({...evening(base()),habitOrderPolicy:{enabled:false,sequence:['morning','words']}} as unknown as RoutineData,key,at(22));
  expect(c.kind).toBe('done');
  expect(c.steps).toEqual([]);
  expect(c.title).toBe('오늘 할 일 끝');
 });
});
