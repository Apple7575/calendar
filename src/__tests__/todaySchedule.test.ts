// #493XS (11/12): the home "today's schedule" popup rules (display only).
import {shouldShowTodaySchedule,todayScheduleNote,todaySchedulePages,todayScheduleSeenKey,todayScheduleTime} from '../lib/todaySchedule';
import type {CalendarEvent} from '../lib/eventMerge';

const at=(h:number,m=0)=>new Date(2026,10,12,h,m).toISOString();
const ev=(id:string,h:number,extra:Partial<CalendarEvent>={}):CalendarEvent=>({id,source:'local',title:'일정 '+id,startAt:at(h),endAt:at(h,30),allDay:false,...extra});

test('seen key is per account and per 04:00 day key',()=>{
 expect(todayScheduleSeenKey('acc-1','2026-11-12')).toBe('home.todaySchedule.seen.v1:acc-1:2026-11-12');
 expect(todayScheduleSeenKey(undefined,'2026-11-12')).toBe('home.todaySchedule.seen.v1:local:2026-11-12');
 expect(todayScheduleSeenKey('acc-1','2026-11-13')).not.toBe(todayScheduleSeenKey('acc-1','2026-11-12'));
 expect(todayScheduleSeenKey('acc-2','2026-11-12')).not.toBe(todayScheduleSeenKey('acc-1','2026-11-12'));
});
test('pages: one event per page, all-day first then by start, duplicates once',()=>{
 const pages=todaySchedulePages([ev('b',21),ev('a',9),ev('day',0,{allDay:true}),ev('a',9)]);
 expect(pages.map(p=>p.id)).toEqual(['day','a','b']);
});
test('time line: 종일, range, or start only',()=>{
 expect(todayScheduleTime(ev('x',0,{allDay:true}))).toBe('종일');
 expect(todayScheduleTime(ev('x',19))).toBe('19:00–19:30');
 expect(todayScheduleTime(ev('x',19,{endAt:at(19)}))).toBe('19:00');
});
test('place/memo is the first non-empty description line',()=>{
 expect(todayScheduleNote(ev('x',9,{description:'\n  강남역 3층 \n메모'}))).toBe('강남역 3층');
 expect(todayScheduleNote(ev('x',9))).toBeNull();
});
test('shows only when ready, focused, has events, not yet seen today, and nothing else is on screen',()=>{
 const base={ready:true,focused:true,count:2,seen:false as boolean|undefined,busy:false};
 expect(shouldShowTodaySchedule(base)).toBe(true);
 expect(shouldShowTodaySchedule({...base,ready:false})).toBe(false);
 expect(shouldShowTodaySchedule({...base,focused:false})).toBe(false);
 expect(shouldShowTodaySchedule({...base,count:0})).toBe(false);
 expect(shouldShowTodaySchedule({...base,seen:true})).toBe(false);
 expect(shouldShowTodaySchedule({...base,seen:undefined})).toBe(false); // still reading storage
 expect(shouldShowTodaySchedule({...base,busy:true})).toBe(false);
});
