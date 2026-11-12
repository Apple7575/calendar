jest.mock('../lib/supabase',()=>({supabase:{}}));
import {emptyData,withDay} from '../lib/routineModel';
import {annualRecordGrid,validRecordDate,buildRecordsIndex,summarizeRecords,recordsLoadStatus} from '../lib/recordsReadModel';

test.each([[2024,366],[2025,365],[2012,366]])('annual grid %s contains every civil date once across two Monday-first halves', (year,count)=>{
 const grid=annualRecordGrid(year),dates=grid.halves.flatMap(h=>h.cells.flatMap(c=>c.date?[c.date]:[]));
 expect(dates).toHaveLength(count);expect(new Set(dates).size).toBe(count);expect(dates[0]).toBe(`${year}-01-01`);expect(dates[dates.length-1]).toBe(`${year}-12-31`);
 expect(grid.halves).toHaveLength(2);expect(grid.halves.every(h=>h.columns<=28&&h.cells.length===h.columns*7)).toBe(true);
 expect(grid.halves[0].monthLabels.map(m=>m.label)).toEqual(['1월','2월','3월','4월','5월','6월']);
 expect(grid.halves[1].monthLabels.map(m=>m.label)).toEqual(['7월','8월','9월','10월','11월','12월']);
 expect(grid.halves[0].cells.findIndex(c=>c.date===`${year}-01-01`)%7).toBe((new Date(year,0,1).getDay()+6)%7);
 if(year===2012)expect(grid.yearWeeks).toBe(54);
});
test('date validation rejects rollover and unpadded keys',()=>{
 expect(validRecordDate('2024-02-29')).toBe(true);expect(validRecordDate('2025-02-29')).toBe(false);expect(validRecordDate('2024-02-30')).toBe(false);expect(validRecordDate('2024-2-01')).toBe(false);
});
test('read index separates response time, completed focus and raw writing without reward or history double counting',()=>{
 let data=withDay(emptyData(),'2024-02-29',d=>({...d,responses:3,studySeconds:40,paid:{...d.paid,words:777}}));
 data={...data,reviewHistory:[{id:'undo',day:'2024-02-29',seconds:999,voidedAt:'later'}] as any,bookSessions:[
  {id:'s1',completedAt:new Date(2024,2,1,3,59).toISOString(),seconds:120,note:''},
  {id:'s1',completedAt:new Date(2024,2,1,3,59).toISOString(),seconds:400,note:''},
  {id:'s2',completedAt:new Date(2024,2,1,4,0).toISOString(),seconds:60,note:''},
  {id:'future',completedAt:new Date(2024,2,3,8).toISOString(),seconds:600,note:''},
 ] as any,handwritingReceipts:[{id:'p1',day:'2024-02-29',rewardDay:'2024-03-02',rewardStatus:'pending',units:100}] as any};
 const before=JSON.stringify(data),index=buildRecordsIndex(data),summary=summarizeRecords(index,'2024-03-01');
 expect(index.days.get('2024-02-29')).toMatchObject({responses:3,wordSeconds:40,focusSeconds:120,focusSessions:1,writingUnits:100,writingPages:1});
 expect(summary).toMatchObject({responses:3,wordSeconds:40,focusSeconds:180,focusSessions:2,writingUnits:100});
 expect(JSON.stringify(data)).toBe(before);
});
test('future and invalid dates are excluded without manufacturing unknown legacy response counts',()=>{
 const data=emptyData();(data.days as any)['2025-02-30']={responses:500};(data.days as any)['2025-03-01']={responses:undefined,studySeconds:undefined};(data.days as any)['2025-03-03']={responses:99,studySeconds:999};
 const index=buildRecordsIndex(data),s=summarizeRecords(index,'2025-03-01');
 expect(index.invalidDateCount).toBe(1);expect(index.days.get('2025-03-01')?.responses).toBeNull();expect(s.responses).toBe(0);expect(s.unknownResponseDays).toBe(1);expect(s.unknownWordTimeDays).toBe(1);
});
test('loading, read failure and verified empty data are different states',()=>{
 expect(recordsLoadStatus(false,null,false)).toBe('loading');expect(recordsLoadStatus(false,'failed',false)).toBe('error');expect(recordsLoadStatus(true,null,false)).toBe('empty');expect(recordsLoadStatus(true,'failed',false)).toBe('error');expect(recordsLoadStatus(true,'warning',true)).toBe('ready');
});
