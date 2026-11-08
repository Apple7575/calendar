import type {BookSession,BookTimer} from './bookStudy';
import type {RoutineData} from './routineModel';
import {routineDay} from './routineModel';

/** BL-84 (#60): a short spoken recap kept as text on a finished study record. It only sits on that record; rewards never read it. */
export const RECAP_MAX=1000;
export type DayRecap={id:string;subject:string;recap:string};

const withRecap=<T extends {recap?:string;recapAt?:string}>(row:T,recap:string,now:Date):T=>{
 const {recap:_recap,recapAt:_recapAt,...rest}=row;
 return (recap?{...rest,recap,recapAt:now.toISOString()}:rest) as T;
};
/**
 * Saying it again replaces it, and an empty recap takes it off, so nothing holds a blank one. The reward screen can show
 * while its run is still open and has no record yet, so a recap for that run waits on the timer until stopBookTimer saves it.
 */
export function saveStudyRecap(data:RoutineData,id:string,text:string,now=new Date()):RoutineData{
 const sessions=data.bookSessions??[],hasRecord=sessions.some(s=>s.id===id),timer=data.bookTimer;
 if(!hasRecord&&timer?.id!==id)throw new Error('정리를 붙일 공부를 찾지 못했어요.');
 const recap=text.trim();
 if(recap.length>RECAP_MAX)throw new Error('정리가 너무 길어요.');
 if(!hasRecord)return {...data,bookTimer:withRecap(timer!,recap,now)};
 return {...data,bookSessions:sessions.map(s=>s.id===id?withRecap(s,recap,now):s)};
}

const endedAt=(s:BookSession)=>Date.parse(s.completedAt);
/** The newest finished record. */
export function lastFinishedSession(data:RoutineData):BookSession|undefined{
 return (data.bookSessions??[]).reduce<BookSession|undefined>((last,s)=>!last||endedAt(s)>endedAt(last)?s:last,undefined);
}
/** Which study a recap made now belongs to: the run still open if there is one, otherwise the newest record. */
export function recapTargetId(data:RoutineData):string|undefined{
 const t=data.bookTimer;
 if(t?.phase==='focus'&&!(data.bookSessions??[]).some(s=>s.id===t.id))return t.id;
 return lastFinishedSession(data)?.id;
}
export function studyRecapText(data:RoutineData,id:string):string|undefined{
 const held=(data.bookSessions??[]).find(s=>s.id===id)??(data.bookTimer?.id===id?data.bookTimer:undefined);
 return typeof held?.recap==='string'?held.recap:undefined;
}
/** What a run hands to its record. The timer is not checked on load, so a bad value stops here and is dropped. */
export function recapForRecord(t:BookTimer):Pick<BookSession,'recap'|'recapAt'>{
 const {recap,recapAt}=t;
 return typeof recap==='string'&&recap&&recap.length<=RECAP_MAX&&typeof recapAt==='string'?{recap,recapAt}:{};
}
/** One routine day's recaps, in the order they were studied. */
export function dayRecaps(data:RoutineData,key:string):DayRecap[]{
 return (data.bookSessions??[])
  .filter(s=>typeof s.recap==='string'&&routineDay(new Date(s.completedAt))===key)
  .sort((a,b)=>endedAt(a)-endedAt(b))
  .map(s=>({id:s.id,subject:s.subject,recap:s.recap!}));
}
