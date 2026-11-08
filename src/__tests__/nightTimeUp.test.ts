// Lead's decision #46 (Diana weekly check 2 W2-1): when a routine step's time is up, the night (21:00–04:30) keeps the night
// colours and only the ring and digits stand out; the day keeps the whole-screen flip as it is.
import {ROUTINE_NIGHT,isRoutineNight,routineTimeUpLook} from '../lib/routineTimes';

const at=(h:number,m=0)=>new Date(2026,10,8,h,m).getTime();
const read=(f:string)=>require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8') as string;

describe('the night window',()=>{
 test('is 21:00 to 04:30, next to the routine times',()=>{
  expect(ROUTINE_NIGHT).toEqual({fromHour:21,untilMinute:4*60+30});
  expect(isRoutineNight(at(20,59))).toBe(false);
  expect(isRoutineNight(at(21))).toBe(true);
  expect(isRoutineNight(at(23,30))).toBe(true);
  expect(isRoutineNight(at(2))).toBe(true);
  expect(isRoutineNight(at(4,29))).toBe(true);
  expect(isRoutineNight(at(4,30))).toBe(false);
  expect(isRoutineNight(at(12))).toBe(false);
 });
});

describe('the time-up look',()=>{
 test('before time is up nothing changes, day or night',()=>{
  expect(routineTimeUpLook(false,at(10))).toBe('none');
  expect(routineTimeUpLook(false,at(22))).toBe('none');
 });
 test('day: the whole screen flips as before',()=>{
  expect(routineTimeUpLook(true,at(7))).toBe('invert');
  expect(routineTimeUpLook(true,at(20,59))).toBe('invert');
 });
 test('night: only the ring and digits stand out',()=>{
  expect(routineTimeUpLook(true,at(22,30))).toBe('emphasize');
  expect(routineTimeUpLook(true,at(4,10))).toBe('emphasize');
 });
 test('the routine screen flips the theme only for "invert" and lights the ring and digits for "emphasize"',()=>{
  const src=read('features/routine/GuidedRoutineScreen.tsx');
  expect(src).toContain('routineTimeUpLook(overtime,');
  expect(src.match(/<ThemeOverride theme=\{look==='invert'\?overtimeTheme:undefined\}>/g)).toHaveLength(2);
  expect(src).not.toContain('theme={overtime?overtimeTheme:undefined}');
  expect(src).toContain("look==='emphasize'?{text:c.primary,muted:c.textMuted,accent:c.primary,track:c.border}");
 });
});
