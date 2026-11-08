import {earned,emptyData,getDay,routineDay,type RoutineData} from '../lib/routineModel';
import {recallDue} from '../lib/recall';
import {answerRecall,RECALL_REWARD,recallBonus,recallWriteAsk,skipRecallWrite,writeRecall} from '../lib/recallReward';
import {rewardSyncExtras} from '../lib/focusPenalty';
import {walletRows} from '../lib/timeWallet';
import {openSavedData,validateRoutineData} from '../lib/safeLoad';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/** recall A (BL-24 A, decisions #22·#23): three lines right after study, +2 min a note (3 a day); recalling again +1 min (5 a day). */
const T=new Date(2026,10,9,14,0).getTime(),min=60000,key=routineDay(new Date(T));
const LINES=['적분은 넓이를 구하는 방법','부분적분은 순서가 중요해','치환하면 범위도 바꿔야 해'];
/** A study that just ended: a session of `seconds` and the reservation question it left. */
function finished(seconds=600,at=T,id='s1',d:RoutineData=emptyData()):RoutineData{
 return {...d,bookTimer:{id,subject:'수학',startedAt:new Date(at-seconds*1000).toISOString(),phase:'idle',endsAt:0,remaining:0,running:false},
  bookSessions:[...(d.bookSessions??[]),{id,subject:'수학',startedAt:new Date(at-seconds*1000).toISOString(),completedAt:new Date(at).toISOString(),seconds,note:'',next:''}],
  studyReservations:[...((d.studyReservations as never[])??[]),{id:'ask-'+id,subject:'수학',askedAt:at}] as never};
}
const write=(d:RoutineData,ask='ask-s1',lines=LINES,now=T+min)=>writeRecall(d,{askId:ask,lines,now:new Date(now)});

test('the three-line screen opens right after 2+ minutes of real focus, within 10 minutes',()=>{
 expect(recallWriteAsk(finished(600),T+min)).toMatchObject({askId:'ask-s1',subject:'수학',sessionId:'s1'});
 expect(recallWriteAsk(finished(119),T+min)).toBeNull();
 expect(recallWriteAsk(finished(120),T+min)).not.toBeNull();
 expect(recallWriteAsk(finished(600),T+10*min+1)).toBeNull();
 expect(recallWriteAsk(emptyData(),T)).toBeNull();
});

test('it opens once per study: writing or skipping closes it',()=>{
 expect(recallWriteAsk(write(finished()),T+2*min)).toBeNull();
 const skipped=skipRecallWrite(finished(),'ask-s1',new Date(T+min));
 expect(recallWriteAsk(skipped,T+2*min)).toBeNull();
 expect(skipRecallWrite(skipped,'ask-s1',new Date(T+min))).toBe(skipped);
});

test('three studies a day at most; the fourth goes straight to the reservation question',()=>{
 let d=emptyData();
 for(const [i,id] of ['a','b','c'].entries()){d=finished(600,T+i*30*min,id,d);d=write(d,'ask-'+id,LINES,T+i*30*min+min);}
 d=finished(600,T+100*min,'d',d);
 expect(recallWriteAsk(d,T+101*min)).toBeNull();
});

test('three full lines pay +2 minutes into bonus.recall and save a note',()=>{
 const d=write(finished());
 expect(RECALL_REWARD).toMatchObject({writeMinutes:2,writesPerDay:3,answerMinutes:1,answersPerDay:5});
 expect(recallBonus(getDay(d,key))).toBe(2);
 expect(d.recallNotes).toHaveLength(1);
 expect(d.recallNotes![0]).toMatchObject({id:'recall-ask-s1',subject:'수학',sessionId:'s1',lines:LINES});
});

test('fewer than three lines, short or repeated lines save the note without the reward',()=>{
 expect(recallBonus(getDay(write(finished(),'ask-s1',LINES.slice(0,2)),key))).toBe(0);
 expect(recallBonus(getDay(write(finished(),'ask-s1',['짧다',LINES[1],LINES[2]]),key))).toBe(0);
 expect(recallBonus(getDay(write(finished(),'ask-s1',[LINES[0],LINES[0],LINES[2]]),key))).toBe(0);
 expect(write(finished(),'ask-s1',LINES.slice(0,1)).recallNotes).toHaveLength(1);
});

test('the same note is never paid twice',()=>{
 const once=write(finished());
 expect(write(once)).toBe(once);
});

test('recalling again pays +1 minute per question, five a day',()=>{
 let d=emptyData();
 for(const [i,id] of ['a','b','c','d','e','f'].entries()){d=finished(600,T-3*86400000+i*min,id,d);d=writeRecall(d,{askId:'ask-'+id,lines:LINES,now:new Date(T-3*86400000+i*min)});}
 const before=recallBonus(getDay(d,key)),due=recallDue(d,new Date(T));
 expect(due).toHaveLength(5);
 for(const n of due)d=answerRecall(d,n.id,2,new Date(T));
 expect(recallBonus(getDay(d,key))-before).toBe(5);
 expect(answerRecall(d,'recall-ask-f',3,new Date(T))).toBe(d);
});

test('a question that is not due pays nothing',()=>{
 const d=write(finished());
 expect(answerRecall(d,'recall-ask-s1',3,new Date(T+2*min))).toBe(d);
});

test('the minutes count in the day total, the wallet list and the phone, and nothing else moves',()=>{
 const before=finished(),d=write(before),day=getDay(d,key);
 expect(earned(day)).toBe(earned(getDay(before,key))+2);
 expect(walletRows(day,null)).toEqual(expect.arrayContaining([['3줄 꺼내기',2]]));
 expect(rewardSyncExtras(d,key,{supportsHandwritingRewards:true,supportsMinuteHandwriting:true}).handwriting).toBe(2);
 const {recallNotes:_n,days:_d,...rest}=d,{recallNotes:_b,days:_e,...was}=before;
 expect(rest).toEqual(was);
 expect(getDay(d,key).paid).toEqual(getDay(before,key).paid);
});

test('records with the new fields pass the checks and a broken paid list is set aside alone',()=>{
 const d=write(finished());
 expect(()=>validateRoutineData(d)).not.toThrow();
 const broken={...d,days:{...d.days,[key]:{...getDay(d,key),recallPaid:{notes:'x'}}}} as never as RoutineData;
 const opened=openSavedData(broken,new Date(T));
 expect(opened.recallNotes).toHaveLength(1);
 expect((opened.setAside??[]).map(r=>r.where)).toEqual([`days.${key}.recallPaid`]);
});

test('a broken saved bonus is read as 0 everywhere, never joined as text (Felix review 1)',()=>{
 const d=write(finished()),bad=(v:unknown)=>({...getDay(d,key),bonus:{...getDay(d,key).bonus,recall:v}}) as never;
 for(const v of ['2',-1,1.5,NaN,{}])expect(recallBonus(bad(v))).toBe(0);
 expect(recallBonus(bad(999))).toBe(11);
 const broken={...d,days:{...d.days,[key]:bad('2')}};
 expect(earned(getDay(broken,key))).toBe(earned(getDay(finished(),key)));
 expect(rewardSyncExtras(broken,key,{supportsHandwritingRewards:true,supportsMinuteHandwriting:true}).handwriting).toBe(0);
});

test('the focus counts every run of this study since the last finish, not only the last run (Felix review 2)',()=>{
 // 10 minutes, a rest, then 1 more minute of the same subject, then finish: one study of 11 minutes.
 const earlier=finished(600,T-20*min,'old');               // an earlier, already finished study
 const long:RoutineData={...earlier,bookSessions:[...earlier.bookSessions!,
  {id:'r1',subject:'수학',startedAt:new Date(T-13*min).toISOString(),completedAt:new Date(T-3*min).toISOString(),seconds:600,note:'',next:''}]};
 const d=finished(60,T,'r2',long);
 expect(recallWriteAsk(d,T+min)).toMatchObject({askId:'ask-r2'});
 // The earlier finished study does not count for a 1-minute study now.
 expect(recallWriteAsk(finished(60,T,'r3',earlier),T+min)).toBeNull();
});
