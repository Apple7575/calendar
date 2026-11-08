import {addDeck,emptyData,emptyDay,RoutineData} from '../lib/routineModel';
import {openSavedData,validateRoutineData} from '../lib/safeLoad';
import {addRecallNote,gradeRecall,RECALL_DAILY_MAX,recallDue,recallHomeLine,recallPrompt,recallStats,validateRecallNote} from '../lib/recall';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/** BL-24 (decisions #22·#24·#25): three lines after study come back as questions 1·3·7·30 days later, five a day at most. */
const at=(day:string,time='12:00')=>new Date(`${day}T${time}:00+09:00`);
const base=()=>{const d=addDeck(emptyData(),'단어',[{front:'一',back:'1'}],'d');d.days['2026-11-08']=emptyDay();return d;};
const note=(d:RoutineData,id:string,day='2026-11-08',lines=['적분은 넓이','부분적분 순서','치환하면 범위도'])=>addRecallNote(d,{id,subject:'수학',sessionId:'s-'+id,lines,now:at(day)});
const only=(d:RoutineData,id='a')=>d.recallNotes!.find(n=>n.id===id)!;

test('a note keeps up to three trimmed lines and first comes back the next day',()=>{
 const d=note(base(),'a','2026-11-08',['  적분은 넓이 ','','부분적분 순서']);
 expect(only(d)).toMatchObject({schema:'routine.recall.v1',id:'a',day:'2026-11-08',subject:'수학',sessionId:'s-a',lines:['적분은 넓이','부분적분 순서'],step:1,due:'2026-11-09',reviews:[]});
});

test('a note needs one to three lines of at most 200 letters',()=>{
 expect(()=>note(base(),'a','2026-11-08',['',' '])).toThrow();
 expect(()=>note(base(),'a','2026-11-08',['1','2','3','4'])).toThrow();
 expect(()=>note(base(),'a','2026-11-08',['가'.repeat(201)])).toThrow();
});

test('the same note id is saved once',()=>{
 const once=note(base(),'a'),twice=note(once,'a','2026-11-08',['다른 줄']);
 expect(twice).toBe(once);
});

test('a note written before 04:00 belongs to the day before',()=>{
 const d=addRecallNote(base(),{id:'a',subject:'수학',lines:['한 줄'],now:at('2026-11-09','03:59')});
 expect(only(d)).toMatchObject({day:'2026-11-08',due:'2026-11-09'});
});

test('nothing is asked before the due day',()=>{
 const d=note(base(),'a');
 expect(recallDue(d,at('2026-11-08','23:00'))).toEqual([]);
 expect(recallDue(d,at('2026-11-09','03:59'))).toEqual([]);
 expect(recallDue(d,at('2026-11-09','04:00')).map(n=>n.id)).toEqual(['a']);
});

test('three lines recalled climb the ladder 1·3·7·30 days, then the note is done',()=>{
 let d=note(base(),'a');
 d=gradeRecall(d,'a',3,at('2026-11-09'));expect(only(d)).toMatchObject({step:2,due:'2026-11-11'});
 d=gradeRecall(d,'a',3,at('2026-11-11'));expect(only(d)).toMatchObject({step:3,due:'2026-11-15'});
 d=gradeRecall(d,'a',3,at('2026-11-15'));expect(only(d)).toMatchObject({step:4,due:'2026-12-08'});
 d=gradeRecall(d,'a',3,at('2026-12-08'));expect(only(d).doneAt).toBe(at('2026-12-08').toISOString());
 expect(only(d).reviews.map(r=>[r.day,r.step,r.recalled])).toEqual([['2026-11-09',1,3],['2026-11-11',2,3],['2026-11-15',3,3],['2026-12-08',4,3]]);
 expect(recallDue(d,at('2027-01-30'))).toEqual([]);
});

test('one or two lines repeat the step after the same wait; none goes back to one day',()=>{
 let d=note(base(),'a');
 d=gradeRecall(d,'a',3,at('2026-11-09'));
 d=gradeRecall(d,'a',2,at('2026-11-11'));expect(only(d)).toMatchObject({step:2,due:'2026-11-13'});
 d=gradeRecall(d,'a',1,at('2026-11-13'));expect(only(d)).toMatchObject({step:2,due:'2026-11-15'});
 d=gradeRecall(d,'a',0,at('2026-11-15'));expect(only(d)).toMatchObject({step:1,due:'2026-11-16'});
});

test('a note of two lines climbs when both lines are recalled',()=>{
 let d=note(base(),'a','2026-11-08',['한 줄','두 줄']);
 d=gradeRecall(d,'a',2,at('2026-11-09'));
 expect(only(d)).toMatchObject({step:2,due:'2026-11-11'});
});

test('a late answer counts from the day it was answered, with no penalty',()=>{
 let d=note(base(),'a');
 d=gradeRecall(d,'a',3,at('2026-11-14'));
 expect(only(d)).toMatchObject({step:2,due:'2026-11-16'});
});

test('at most five a day: oldest due first, the rest wait for the next day',()=>{
 expect(RECALL_DAILY_MAX).toBe(5);
 let d=base();
 for(const [i,day] of ['2026-11-01','2026-11-02','2026-11-03','2026-11-04','2026-11-05','2026-11-06','2026-11-07','2026-11-08'].entries())d=note(d,'n'+i,day);
 const day='2026-11-10';
 expect(recallDue(d,at(day)).map(n=>n.id)).toEqual(['n0','n1','n2','n3','n4']);
 d=gradeRecall(d,'n0',3,at(day));d=gradeRecall(d,'n1',3,at(day));
 expect(recallDue(d,at(day)).map(n=>n.id)).toEqual(['n2','n3','n4']);
 for(const id of ['n2','n3','n4'])d=gradeRecall(d,id,3,at(day));
 expect(recallDue(d,at(day))).toEqual([]);
 expect(gradeRecall(d,'n5',3,at(day))).toBe(d);
 expect(recallDue(d,at('2026-11-11')).map(n=>n.id)).toEqual(['n5','n6','n7']);
});

test('a note that is not due, done or unknown is left as it is',()=>{
 const d=note(base(),'a');
 expect(gradeRecall(d,'a',3,at('2026-11-08'))).toBe(d);
 expect(gradeRecall(d,'zzz',3,at('2026-11-09'))).toBe(d);
});

test('recall touches only recall notes: cards, days, wallet and study sessions stay the same',()=>{
 const before=base();before.bookSessions=[{id:'s',subject:'수학',startedAt:'2026-11-08T01:00:00Z',completedAt:'2026-11-08T02:00:00Z',seconds:1500,note:'메모',next:''}];
 let d=note(before,'a');d=gradeRecall(d,'a',2,at('2026-11-09'));
 const {recallNotes:_n,...rest}=d,{recallNotes:_b,...was}=before;
 expect(rest).toEqual(was);
});

test('stats count today\'s answers and the notes waiting',()=>{
 let d=note(note(base(),'a'),'b');
 expect(recallStats(d,at('2026-11-09'))).toEqual({due:2,answeredToday:0,left:5});
 d=gradeRecall(d,'a',3,at('2026-11-09'));
 expect(recallStats(d,at('2026-11-09'))).toEqual({due:1,answeredToday:1,left:4});
});

test('saved notes pass the record check; a broken one is set aside alone',()=>{
 const d=note(note(base(),'a'),'b');
 expect(()=>validateRoutineData(d)).not.toThrow();
 const broken={...d,recallNotes:[d.recallNotes![0],{...d.recallNotes![1],step:9}]} as RoutineData;
 const opened=openSavedData(broken,at('2026-11-09'));
 expect(opened.recallNotes!.map(n=>n.id)).toEqual(['a']);
 expect(opened.setAside).toEqual([{at:at('2026-11-09').toISOString(),where:'recallNotes[1]',value:broken.recallNotes![1]}]);
 expect(opened.words).toHaveLength(1);
});

test('the note check refuses wrong shapes',()=>{
 const good=only(note(base(),'a'));
 expect(()=>validateRecallNote(good)).not.toThrow();
 for(const bad of [{...good,schema:'x'},{...good,lines:[]},{...good,lines:['a','b','c','d']},{...good,due:'2026-13-01'},{...good,step:0},{...good,reviews:[{at:'x',day:'2026-11-09',step:1,recalled:5}]},{...good,subject:'가'.repeat(101)},null])
  expect(()=>validateRecallNote(bad)).toThrow();
});

test('a record from before BL-24 opens without recall notes',()=>{
 const d=base();
 expect(openSavedData(d,at('2026-11-09'))).toBe(d);
 expect(recallDue(d,at('2026-11-09'))).toEqual([]);
});

test('the question shows the day and subject only, never the lines',()=>{
 const n=only(note(base(),'a'));
 expect(recallPrompt(n)).toBe('11/8 수학 공부, 배운 것 3가지를 안 보고 떠올려 보세요.');
 expect(recallPrompt({...n,subject:'',lines:['한 줄']})).toBe('11/8 공부, 배운 것 1가지를 안 보고 떠올려 보세요.');
});

test('the study home line says how many questions wait, or nothing',()=>{
 const d=note(base(),'a');
 expect(recallHomeLine(d,at('2026-11-08'))).toBeNull();
 expect(recallHomeLine(d,at('2026-11-09'))).toBe('다시 꺼내기 1개');
});
