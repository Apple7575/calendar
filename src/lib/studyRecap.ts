import type {BookSession} from './bookStudy';
import type {RoutineData} from './routineModel';
import {routineDay} from './routineModel';

/** BL-84 (#60): a short spoken recap kept as text on a finished study record. It only sits on that record; rewards never read it. */
export const RECAP_MAX=1000;
export type DayRecap={id:string;subject:string;recap:string};

/** Saying it again replaces it, and an empty recap takes it off, so a record never holds a blank one. */
export function saveStudyRecap(data:RoutineData,id:string,text:string,now=new Date()):RoutineData{
 const sessions=data.bookSessions??[];
 if(!sessions.some(s=>s.id===id))throw new Error('정리를 붙일 공부를 찾지 못했어요.');
 const recap=text.trim();
 if(recap.length>RECAP_MAX)throw new Error('정리가 너무 길어요.');
 return {...data,bookSessions:sessions.map(s=>{
  if(s.id!==id)return s;
  const {recap:_recap,recapAt:_recapAt,...rest}=s;
  return recap?{...rest,recap,recapAt:now.toISOString()}:rest;
 })};
}

const endedAt=(s:BookSession)=>Date.parse(s.completedAt);
/** The record a recap made right after a run belongs to. */
export function lastFinishedSession(data:RoutineData):BookSession|undefined{
 return (data.bookSessions??[]).reduce<BookSession|undefined>((last,s)=>!last||endedAt(s)>endedAt(last)?s:last,undefined);
}
/** One routine day's recaps, in the order they were studied. */
export function dayRecaps(data:RoutineData,key:string):DayRecap[]{
 return (data.bookSessions??[])
  .filter(s=>typeof s.recap==='string'&&routineDay(new Date(s.completedAt))===key)
  .sort((a,b)=>endedAt(a)-endedAt(b))
  .map(s=>({id:s.id,subject:s.subject,recap:s.recap!}));
}
