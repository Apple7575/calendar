import {parseDateKey,toDateKey} from './dateUtils';
import {routineDay,type RoutineData} from './routineModel';

/** Civil keys stay as saved. This module never pays, writes, or reclassifies keys through UTC. */
export function validRecordDate(value:string):boolean{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const parsed=parseDateKey(value);return Number.isFinite(parsed.getTime())&&toDateKey(parsed)===value;
}
export type AnnualCell={date:string|null;column:number;weekday:number};
export type AnnualHalf={cells:AnnualCell[];columns:number;monthLabels:{column:number;label:string}[]};
export function annualRecordGrid(year:number):{year:number;days:number;yearWeeks:number;halves:AnnualHalf[]}{
 if(!Number.isInteger(year)||year<1000||year>9998)throw new Error('연도를 확인해 주세요.');
 const dates:string[]=[];
 for(const date=new Date(year,0,1);date.getFullYear()===year;date.setDate(date.getDate()+1))dates.push(toDateKey(date));
 const halves=[0,6].map(start=>{
  const keys=dates.filter(key=>{const month=Number(key.slice(5,7))-1;return month>=start&&month<start+6});
  const offset=(parseDateKey(keys[0]).getDay()+6)%7,columns=Math.ceil((offset+keys.length)/7);
  const cells=Array.from({length:columns*7},(_,i)=>({date:keys[i-offset]??null,column:Math.floor(i/7),weekday:i%7}));
  const monthLabels=Array.from({length:6},(_,i)=>{
   const month=start+i+1,key=`${year}-${String(month).padStart(2,'0')}-01`;
   return {column:Math.floor((offset+keys.indexOf(key))/7),label:`${month}월`};
  });
  return {cells,columns,monthLabels};
 });
 return {year,days:dates.length,yearWeeks:Math.ceil((((new Date(year,0,1).getDay()+6)%7)+dates.length)/7),halves};
}

export type RecordsDay={responses:number|null;wordSeconds:number|null;focusSeconds:number;focusSessions:number;writingUnits:number;writingPages:number};
export type RecordsIndex={days:Map<string,RecordsDay>;invalidDateCount:number};
const nonnegative=(n:unknown):number|null=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null;
const count=(n:unknown):number|null=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:null;
/** One pass per source, then O(1) lookup per heatmap cell. ReviewEvent seconds are deliberately not added. */
export function buildRecordsIndex(data:RoutineData):RecordsIndex{
 const days=new Map<string,RecordsDay>();let invalidDateCount=0;
 const row=(key:string)=>{
  let value=days.get(key);if(!value){value={responses:0,wordSeconds:0,focusSeconds:0,focusSessions:0,writingUnits:0,writingPages:0};days.set(key,value)}return value;
 };
 for(const [key,day]of Object.entries(data.days)){
  if(!validRecordDate(key)){invalidDateCount++;continue}
  const value=row(key);value.responses=count(day?.responses);value.wordSeconds=nonnegative(day?.studySeconds);
 }
 const sessions=new Set<string>();
 for(const session of data.bookSessions??[]){
  if(!session||count(session.seconds)===null)continue;
  const completed=new Date(session.completedAt);if(!Number.isFinite(completed.getTime())){invalidDateCount++;continue}
  if(typeof session.id==='string'&&session.id){if(sessions.has(session.id))continue;sessions.add(session.id)}
  const value=row(routineDay(completed));value.focusSeconds+=session.seconds;value.focusSessions++;
 }
 const pages=new Set<string>();
 for(const receipt of data.handwritingReceipts??[]){
  if(!receipt||count(receipt.units)===null)continue;
  if(!validRecordDate(receipt.day)){invalidDateCount++;continue}
  if(typeof receipt.id==='string'&&receipt.id){if(pages.has(receipt.id))continue;pages.add(receipt.id)}
  const value=row(receipt.day);value.writingUnits+=receipt.units;value.writingPages++;
 }
 return {days,invalidDateCount};
}
export type RecordsSummary={responses:number;responseDays:number;wordSeconds:number;focusSeconds:number;focusSessions:number;writingUnits:number;writingPages:number;unknownResponseDays:number;unknownWordTimeDays:number};
export function summarizeRecords(index:RecordsIndex,today:string,start?:string,end?:string):RecordsSummary{
 const summary:RecordsSummary={responses:0,responseDays:0,wordSeconds:0,focusSeconds:0,focusSessions:0,writingUnits:0,writingPages:0,unknownResponseDays:0,unknownWordTimeDays:0};
 for(const [key,row]of index.days){
  if(key>today||start&&key<start||end&&key>end)continue;
  if(row.responses===null)summary.unknownResponseDays++;else{summary.responses+=row.responses;if(row.responses>0)summary.responseDays++}
  if(row.wordSeconds===null)summary.unknownWordTimeDays++;else summary.wordSeconds+=row.wordSeconds;
  summary.focusSeconds+=row.focusSeconds;summary.focusSessions+=row.focusSessions;summary.writingUnits+=row.writingUnits;summary.writingPages+=row.writingPages;
 }
 return summary;
}
/** A failed read is never rendered as a verified zero. A loaded known record may keep showing with a warning. */
export function recordsLoadStatus(ready:boolean,error:string|null|undefined,hasRecords:boolean):'loading'|'error'|'empty'|'ready'{
 if(!ready)return error?'error':'loading';if(!hasRecords&&error)return 'error';return hasRecords?'ready':'empty';
}
/** Display bins only, named explicitly in the legend; these are not scores or reward rules. */
export const responseLevel=(responses:number|null|undefined)=>responses==null?-1:responses===0?0:responses<10?1:responses<30?2:responses<60?3:4;
