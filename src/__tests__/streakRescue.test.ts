import {addDays} from '../lib/dateUtils';
import {isStreakRescueDay,routineStreak,STREAK_RESCUE} from '../lib/routineActivity';
import {checkMorning,emptyData,getDay,RoutineData,withDay} from '../lib/routineModel';
import {streakWithRescue} from '../lib/streaks';
import {achievements} from '../lib/celebrationTriggers';
import {calendarWidgetStreak,streakWidgetPayload,streakWidgetView} from '../lib/streakWidget';

const D='2026-11-10',ago=(n:number)=>addDays(D,-n);
const small=(data:RoutineData,key:string)=>checkMorning(checkMorning(data,key,'min',0),key,'min',1);
const full=(data:RoutineData,key:string)=>[0,1,2].reduce((d,i)=>checkMorning(d,key,'full',i),data);
const focus=(data:RoutineData,key:string,minutes:number)=>({...data,bookSessions:[...(data.bookSessions??[]),{id:`${key}-${minutes}`,subject:'공부',startedAt:`${key}T09:00:00`,completedAt:`${key}T12:00:00`,seconds:minutes*60,note:'',next:''}]});
const doubled=(data:RoutineData,key:string)=>focus(full(data,key),key,STREAK_RESCUE.focusMinutes);
const history=(...keys:string[])=>keys.reduce(small,emptyData());

describe('streakWithRescue',()=>{
 const run=(done:string[],rescued:string[]=[])=>streakWithRescue(done,rescued,D);
 test('plain days count, and a double counts the missed day too',()=>{
  expect(run([ago(2),ago(1),D])).toEqual({current:3,rescue:'none'});
  expect(run([ago(2),D],[D])).toEqual({current:3,rescue:'done'});
 });
 test('a missed day with no double the next day cuts the older days once that day is over',()=>{
  expect(run([ago(3),ago(1),D])).toEqual({current:2,rescue:'none'});
 });
 test('every other day holds with no limit on how many times',()=>{
  expect(run([ago(6),ago(4),ago(2),D],[ago(4),ago(2),D])).toEqual({current:7,rescue:'done'});
 });
 test('two missed days in a row break it even with a double',()=>{
  expect(run([ago(3),D],[D])).toEqual({current:1,rescue:'none'});
 });
 test('today stays open after one missed day, and the older days are held until today ends',()=>{
  expect(run([ago(3),ago(2)])).toEqual({current:2,rescue:'open'});
  expect(run([ago(3),ago(2),D])).toEqual({current:2,rescue:'open'});
 });
 test('nothing to hold means nothing is open',()=>{
  expect(run([])).toEqual({current:0,rescue:'none'});
  expect(run([D])).toEqual({current:1,rescue:'none'});
  expect(run([ago(3)])).toEqual({current:0,rescue:'none'});
 });
 test('a rescue day that was never completed does not count',()=>{
  expect(run([ago(2)],[D])).toEqual({current:1,rescue:'open'});
 });
});

describe('the double day',()=>{
 test('needs the full morning and the doubled focus time',()=>{
  expect(isStreakRescueDay(small(emptyData(),D),D)).toBe(false);
  expect(isStreakRescueDay(full(emptyData(),D),D)).toBe(false);
  expect(isStreakRescueDay(focus(full(emptyData(),D),D,STREAK_RESCUE.focusMinutes-1),D)).toBe(false);
  expect(isStreakRescueDay(focus(small(emptyData(),D),D,STREAK_RESCUE.focusMinutes),D)).toBe(false);
  expect(isStreakRescueDay(doubled(emptyData(),D),D)).toBe(true);
 });
 test('adds up separate focus sessions',()=>{
  expect(isStreakRescueDay(focus(focus(full(emptyData(),D),D,25),D,25),D)).toBe(true);
 });
 test('asks for twice the morning words, or every word there is',()=>{
  const words=(n:number)=>Array.from({length:n},(_,i)=>({id:`w${i}`,deckId:'d'}));
  const withWords=(n:number,finished:number)=>{
   const base={...emptyData(),decks:[{id:'d',name:'덱',active:true}],words:words(n)} as unknown as RoutineData;
   const data=withDay(base,D,day=>({...day,paid:{...day.paid,morning:10},morning:[true,true,true],complete:words(finished).map(w=>w.id)}));
   return focus(data,D,STREAK_RESCUE.focusMinutes);
  };
  expect(getDay(withWords(30,19),D).complete).toHaveLength(19);
  expect(isStreakRescueDay(withWords(30,19),D)).toBe(false);
  expect(isStreakRescueDay(withWords(30,20),D)).toBe(true);
  expect(isStreakRescueDay(withWords(12,12),D)).toBe(true);
 });
});

describe('routineStreak',()=>{
 test('a double the day after a miss joins the older days',()=>{
  const data=doubled(history(ago(3),ago(2)),D);
  expect(routineStreak(data,D)).toMatchObject({current:4,todayDone:true,rescue:'done',bridgedDays:[ago(1)]});
 });
 test('a normal day after a miss holds the number while the double can still happen',()=>{
  const data=small(history(ago(3),ago(2)),D);
  expect(routineStreak(data,D)).toMatchObject({current:2,todayDone:true,rescue:'open'});
 });
 test('the next day that normal day starts over from itself',()=>{
  const data=small(history(ago(3),ago(2)),ago(0));
  expect(routineStreak(data,addDays(D,1))).toMatchObject({current:1,rescue:'none'});
 });
 test('a double that jumps over a milestone still celebrates it',()=>{
  const data=doubled(history(ago(7),ago(6),ago(5),ago(4),ago(3),ago(2)),D);
  expect(routineStreak(data,D).current).toBe(8);
  expect(achievements(data,D).streak).toBe(7);
 });
 test('neither a held day nor a double day is also a comeback',()=>{
  expect(achievements(small(history(ago(3),ago(2)),D),D).comeback).toBe(false);
  expect(achievements(doubled(history(ago(3),ago(2)),D),D).comeback).toBe(false);
 });
 test('a double on an ordinary day changes nothing',()=>{
  const data=doubled(history(ago(1)),D);
  expect(routineStreak(data,D)).toMatchObject({current:2,rescue:'none'});
 });
 test('completedDays still lists only days really done, so the night check keeps its meaning',()=>{
  const data=doubled(history(ago(2)),D);
  expect(routineStreak(data,D).completedDays).toEqual([ago(2),D]);
 });
 test('a held number does not fire its milestone again',()=>{
  const data=small(history(ago(4),ago(3),ago(2)),D);
  expect(routineStreak(data,D)).toMatchObject({current:3,rescue:'open'});
  expect(achievements(data,D).streak).toBeNull();
 });
});

describe('widgets show the app number',()=>{
 test('the home widget tomorrow shows what the app will show tomorrow',()=>{
  const missedToday=streakWidgetPayload(history(ago(2),ago(1)),D);
  expect(missedToday.later).toEqual([{day:addDays(D,1),current:2},{day:addDays(D,2),current:0}]);
  expect(streakWidgetView(missedToday,addDays(D,1),9)).toMatchObject({state:'calm',days:2});
  const secondMiss=streakWidgetPayload(history(ago(3),ago(2)),D);
  expect(secondMiss.later?.[0].current).toBe(0);
  expect(streakWidgetView(secondMiss,addDays(D,1),9)).toMatchObject({state:'zero',days:0});
  const noDouble=streakWidgetPayload(small(history(ago(3),ago(2)),D),D);
  expect(streakWidgetView(noDouble,addDays(D,1),9)).toMatchObject({days:1});
 });
 test('an older saved value without the new field keeps its old behaviour',()=>{
  const old={current:4,todayDone:true,day:D,nextDay:addDays(D,1)};
  expect(streakWidgetView(old,addDays(D,1),9).days).toBe(4);
  expect(streakWidgetView({...old,todayDone:false},addDays(D,1),9).days).toBe(0);
 });
 test('the calendar widget reads the same saved number',()=>{
  const payload=streakWidgetPayload(history(ago(2),ago(1),D),D);
  expect(calendarWidgetStreak(JSON.stringify(payload),D,12)).toBe(3);
  expect(calendarWidgetStreak(JSON.stringify(payload),addDays(D,3),12)).toBe(0);
 });
 test('a missing or broken saved value is zero',()=>{
  expect(calendarWidgetStreak(null,D,12)).toBe(0);
  expect(calendarWidgetStreak('{nope',D,12)).toBe(0);
 });
});
