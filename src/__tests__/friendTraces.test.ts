import {friendTraceDate,friendTraces} from '../lib/friendTraces';
import {emptyData,emptyDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';

const done=()=>({...emptyDay(),paid:{morning:10,words:0,gym:0}});
const withDays=(...keys:string[]):RoutineData=>({...emptyData(),days:Object.fromEntries(keys.map(key=>[key,done()]))});

describe('friendTraces',()=>{
 it('tells a brand-new user there are no traces yet',()=>{
  const traces=friendTraces(emptyData(),'2026-11-03');
  expect(traces.state).toBe('none');
  expect(traces.totalDays).toBe(0);
  expect(traces.latest).toBeUndefined();
  expect(traces.recent).toHaveLength(7);
 });
 it('lists the last seven days oldest first with today last',()=>{
  const {recent}=friendTraces(emptyData(),'2026-11-03');
  expect(recent[0].key).toBe('2026-10-28');
  expect(recent[0].label).toBe('수');
  expect(recent[6]).toMatchObject({key:'2026-11-03',label:'오늘',isToday:true});
 });
 it('shows the most recent completed day and counts every completed day',()=>{
  const traces=friendTraces(withDays('2026-10-01','2026-10-29','2026-11-01'),'2026-11-03');
  expect(traces.state).toBe('recent');
  expect(traces.totalDays).toBe(3);
  expect(traces.latest?.key).toBe('2026-11-01');
  expect(traces.latest?.titles).toEqual(['아침 루틴']);
 });
 it('keeps older records visible when the last seven days are quiet',()=>{
  const traces=friendTraces(withDays('2026-10-01'),'2026-11-03');
  expect(traces.state).toBe('quiet');
  expect(traces.totalDays).toBe(1);
  expect(traces.latest).toBeUndefined();
 });
 it('does not change saved growth or practice records',()=>{
  const data={...withDays('2026-11-01'),boriStage:'growing' as const},before=JSON.stringify(data);
  friendTraces(data,'2026-11-03');
  expect(JSON.stringify(data)).toBe(before);
 });
 it('formats dates for reading',()=>{expect(friendTraceDate('2026-11-03')).toBe('11월 3일')});
});
