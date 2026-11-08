// BL-84 (#60): after a focus run, a 30-second spoken recap is kept as text on that study record; rewards never move.
import {emptyData,type RoutineData} from '../lib/routineModel';
import {openSavedData,validateRoutineData} from '../lib/safeLoad';
import {stopBookTimer} from '../lib/bookStudy';
import {dayRecaps,lastFinishedSession,RECAP_MAX,recapTargetId,saveStudyRecap,studyRecapText} from '../lib/studyRecap';

const at=(h:number,m=0,day=8)=>new Date(2026,10,day,h,m).toISOString();
function data():RoutineData{
 const d=emptyData();
 d.bookSessions=[
  {id:'a',subject:'일본어',startedAt:at(9),completedAt:at(9,25),seconds:1500,note:'',next:''},
  {id:'b',subject:'전기공사기사 실기',startedAt:at(10),completedAt:at(10,25),seconds:1500,note:'변압기 결선',next:'p.40',savedAt:at(10,26)},
  {id:'c',subject:'영어',startedAt:at(20,0,7),completedAt:at(20,25,7),seconds:1500,note:'',next:''},
 ];
 return d;
}

test('the recap goes on that record only, trimmed, with the time it was kept',()=>{
 const before=data(),after=saveStudyRecap(before,'b','  델타 결선은 상전압이 선간전압과 같다. 와이 결선이 헷갈림  ',new Date(2026,10,8,10,27));
 const b=after.bookSessions!.find(s=>s.id==='b')!;
 expect(b.recap).toBe('델타 결선은 상전압이 선간전압과 같다. 와이 결선이 헷갈림');
 expect(b.recapAt).toBe(new Date(2026,10,8,10,27).toISOString());
 // note, next, savedAt and every other record stay as they were
 expect({...b,recap:undefined,recapAt:undefined}).toEqual({...before.bookSessions![1],recap:undefined,recapAt:undefined});
 expect(after.bookSessions!.filter(s=>s.id!=='b')).toEqual(before.bookSessions!.filter(s=>s.id!=='b'));
 expect(before.bookSessions![1].recap).toBeUndefined();
});

test('keeping a recap never changes rewards, days or the wallet',()=>{
 const before=data(),after=saveStudyRecap(before,'a','조사 は 와 が 차이');
 expect(after.days).toBe(before.days);
 expect({...after,bookSessions:undefined}).toEqual({...before,bookSessions:undefined});
});

test('saying it again replaces it; an empty recap takes it off; bad input is refused',()=>{
 const once=saveStudyRecap(data(),'a','첫 번째');
 expect(saveStudyRecap(once,'a','두 번째').bookSessions![0].recap).toBe('두 번째');
 const off=saveStudyRecap(once,'a','   ');
 expect(off.bookSessions![0]).toEqual(data().bookSessions![0]);
 expect(()=>saveStudyRecap(data(),'none','x')).toThrow('정리를 붙일 공부를 찾지 못했어요.');
 expect(()=>saveStudyRecap(data(),'a','가'.repeat(RECAP_MAX+1))).toThrow('정리가 너무 길어요.');
 expect(saveStudyRecap(data(),'a','가'.repeat(RECAP_MAX)).bookSessions![0].recap).toHaveLength(RECAP_MAX);
});

test('the last finished record is the one with the latest end time',()=>{
 expect(lastFinishedSession(data())?.id).toBe('b');
 expect(lastFinishedSession(emptyData())).toBeUndefined();
});

test('night review lists the day\'s recaps in the order they were studied',()=>{
 let d=saveStudyRecap(data(),'b','결선 정리');
 d=saveStudyRecap(d,'a','조사 정리');
 d=saveStudyRecap(d,'c','어제 영어');
 expect(dayRecaps(d,'2026-11-08')).toEqual([{id:'a',subject:'일본어',recap:'조사 정리'},{id:'b',subject:'전기공사기사 실기',recap:'결선 정리'}]);
 expect(dayRecaps(data(),'2026-11-08')).toEqual([]);
});

test('a broken recap never costs the study record: it opens whole and the recap is just not shown (Ada review)',()=>{
 const good=saveStudyRecap(data(),'a','조사 정리');
 expect(()=>validateRoutineData(good)).not.toThrow();
 const bad=data();(bad.bookSessions![0] as any).recap=42;(bad.bookSessions![1] as any).recap={odd:true};bad.bookSessions![2]={...bad.bookSessions![2],recap:'가'.repeat(RECAP_MAX+1)};
 expect(()=>validateRoutineData(bad)).not.toThrow();
 const opened=openSavedData(bad);
 expect(opened.bookSessions!.map(s=>s.id)).toEqual(['a','b','c']);
 expect(opened.bookSessions!.map(s=>s.seconds)).toEqual([1500,1500,1500]);
 expect(opened.setAside??[]).toEqual([]);
 expect(dayRecaps(opened,'2026-11-08')).toEqual([]);
 expect(studyRecapText(opened,'a')).toBeUndefined();
});

describe('a run still open when the reward screen shows',()=>{
 const running=()=>{const d=data();d.bookTimer={id:'run',subject:'수능',startedAt:at(11),phase:'focus',endsAt:Date.parse(at(11,25)),remaining:1500,running:true,duration:1500,rewardMode:'output',focusElapsed:0,focusResumedAt:Date.parse(at(11))};return d;};
 test('the recap belongs to the open run, not the study before it',()=>{
  const before=running();
  expect(recapTargetId(before)).toBe('run');
  const after=saveStudyRecap(before,'run','이번 공부 정리',new Date(2026,10,8,11,10));
  expect(after.bookTimer!.recap).toBe('이번 공부 정리');
  expect(after.bookSessions).toEqual(before.bookSessions);
  expect(studyRecapText(after,'run')).toBe('이번 공부 정리');
 });
 test('it moves onto the record when the run is saved, and off the timer',()=>{
  const saved=stopBookTimer(saveStudyRecap(running(),'run','이번 공부 정리',new Date(2026,10,8,11,10)),Date.parse(at(11,5)));
  const row=saved.bookSessions!.find(s=>s.id==='run')!;
  expect(row.recap).toBe('이번 공부 정리');
  expect(row.recapAt).toBe(new Date(2026,10,8,11,10).toISOString());
  expect(saved.bookTimer!.recap).toBeUndefined();
  expect(saved.bookTimer!.recapAt).toBeUndefined();
  expect(studyRecapText(saved,'run')).toBe('이번 공부 정리');
 });
 test('a run with no recap saves as before',()=>{
  const row=stopBookTimer(running(),Date.parse(at(11,5))).bookSessions!.find(s=>s.id==='run')!;
  expect('recap' in row).toBe(false);
 });
 test('a broken value left on the timer is not carried onto the record',()=>{
  for(const bad of [42,'가'.repeat(RECAP_MAX+1)]){
   const d=running();(d.bookTimer as any).recap=bad;
   expect('recap' in stopBookTimer(d,Date.parse(at(11,5))).bookSessions!.find(s=>s.id==='run')!).toBe(false);
  }
 });
 test('saying nothing clears an open run, and once the run is over the target is its record',()=>{
  const once=saveStudyRecap(running(),'run','첫 번째');
  expect(saveStudyRecap(once,'run','  ').bookTimer!.recap).toBeUndefined();
  expect(recapTargetId(stopBookTimer(running(),Date.parse(at(11,5))))).toBe('run');
  expect(recapTargetId(data())).toBe('b');
  expect(recapTargetId(emptyData())).toBeUndefined();
 });
 test('the night list does not show a run still open',()=>{
  expect(dayRecaps(saveStudyRecap(running(),'run','이번 공부 정리'),'2026-11-08')).toEqual([]);
 });
});
