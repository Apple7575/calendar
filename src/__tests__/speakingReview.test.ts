import {yesterdayFix,speakingPace} from '../lib/speakingReview';
import type {RoutineData} from '../lib/routineModel';

const rec=(o:Record<string,unknown>)=>({id:'a',at:'',day:'2026-11-09',topicId:'study',topicTitle:'공부',question:'Q',answer:'A',seconds:60,status:'settled',feedback:{good:'g',missed:'놓친 것',followUp:'왜요?'},...o});
const data=(rows:unknown[])=>({days:{},speakingRecords:rows} as unknown as RoutineData);

describe('yesterdayFix (BL-85)',()=>{
 it('shows the last settled note from the day before',()=>{
  const f=yesterdayFix(data([rec({id:'1'}),rec({id:'2',feedback:{good:'g',missed:'둘째',followUp:'f'}})]),'2026-11-10');
  expect(f?.recordId).toBe('2');expect(f?.missed).toBe('둘째');
 });
 it('crosses month and year ends',()=>{
  expect(yesterdayFix(data([rec({day:'2026-10-31'})]),'2026-11-01')).not.toBeNull();
  expect(yesterdayFix(data([rec({day:'2025-12-31'})]),'2026-01-01')).not.toBeNull();
 });
 it('skips today, two days ago, unsettled and note-less answers',()=>{
  expect(yesterdayFix(data([rec({day:'2026-11-10'}),rec({day:'2026-11-08'}),rec({status:'answered'}),rec({feedback:undefined}),rec({feedback:{good:'g',missed:'  ',followUp:'f'}})]),'2026-11-10')).toBeNull();
 });
 it('survives broken input',()=>{
  expect(yesterdayFix(data([null,{}]),'2026-11-10')).toBeNull();
  expect(yesterdayFix(data([rec({})]),'oops')).toBeNull();
  expect(yesterdayFix({days:{}} as unknown as RoutineData,'2026-11-10')).toBeNull();
 });
});

describe('speakingPace (BL-94)',()=>{
 const long='오늘은 프로젝트에서 테스트를 나눠서 시간을 줄인 이야기를 해 볼게요';
 it('counts characters per minute',()=>{
  const p=speakingPace({answer:long,seconds:30});
  expect(p?.perMinute).toBeGreaterThan(0);
  expect(p?.perMinute).toBe(Math.round(long.replace(/[\s\p{P}\p{S}]/gu,'').length*2));
 });
 it('counts exact filler words only',()=>{
  const p=speakingPace({answer:'음 그 저는 약간 그러니까 그래서 막 어 그리고 음 테스트를 줄였어요 그렇게 했어요',seconds:30});
  expect(p?.fillers).toBe(7);expect(p?.top[0]).toBe('음 2번');
 });
 it('counts English fillers and phrases',()=>{
  const p=speakingPace({answer:'Um, I cut the test time, you know, by splitting uh the suite and I mean the slow part',seconds:20});
  expect(p?.fillers).toBe(4);
 });
 it('counts each adjacent English filler phrase without consuming the shared space',()=>{
  const p=speakingPace({answer:'You know, you know, I mean I mean I finished the project and explained the result.',seconds:30});
  expect(p?.fillers).toBe(4);
  expect(p?.top).toEqual(expect.arrayContaining(['you know 2번','i mean 2번']));
 });
 it('gives nothing for very short answers',()=>{
  expect(speakingPace({answer:long,seconds:5})).toBeNull();
  expect(speakingPace({answer:'음 네',seconds:60})).toBeNull();
  expect(speakingPace({answer:long,seconds:NaN})).toBeNull();
 });
});
