import {addDays} from '../../lib/dateUtils';
import {routineDay} from '../../lib/routineModel';
import {attachPaperPhoto,createPaperSheet,parsePaperState,paperScope,paperStorageKey,PaperSheet,PaperState} from './model';

export type PaperAdapter={get:(key:string)=>Promise<string|null>;set:(key:string,value:string)=>Promise<void>;copyPhoto:(uri:string,scope:string,id:string)=>Promise<string>;ownsPhoto:(uri:string,scope:string,id:string)=>boolean;now:()=>number};
const queues=new Map<string,Promise<void>>();
function enqueue<T>(key:string,work:()=>Promise<T>):Promise<T>{
 const next=(queues.get(key)??Promise.resolve()).then(work);
 queues.set(key,next.then(()=>{},()=>{}));return next;
}
/** Sessions use a UI owner+generation lease. Queues outlive A→B→A sessions. */
export function paperSession(owner:string,adapter:PaperAdapter,isCurrent:()=>boolean){
 const key=paperStorageKey(owner),scope=paperScope(owner);let loaded=false;
 const guard=()=>{if(!isCurrent())throw new Error('계정이 바뀌었어요. 종이 루틴을 다시 열어 주세요.');};
 const validate=(raw:string|null)=>{
  const state=parsePaperState(raw);
  for(const s of state.sheets)for(const p of [s.nightPhoto,s.morningPhoto])if(p!==undefined&&!adapter.ownsPhoto(p.uri,scope,s.id))throw new Error('사진 저장 위치를 확인하지 못했어요. 기존 기록은 보존했어요.');
  return state;
 };
 const read=async()=>{guard();const raw=await adapter.get(key);guard();try{return validate(raw);}catch(e){loaded=false;throw e;}};
 const load=()=>enqueue(key,async()=>{loaded=false;const state=await read();loaded=true;return state;});
 const change=(fn:(state:PaperState)=>Promise<PaperState>)=>enqueue(key,async()=>{
  guard();if(!loaded)throw new Error('먼저 종이 기록을 다시 불러와 주세요.');
  let state:PaperState;try{state=await read();}catch(e){loaded=false;throw e;}
  const next=await fn(state);guard();validate(JSON.stringify(next));
  await adapter.set(key,JSON.stringify(next));guard();return next;
 });
 return {load,
  create:(id:string,targetDay:string,todos:string[])=>change(async state=>{
   if(targetDay!==addDays(routineDay(new Date(adapter.now())),1))throw new Error('지금 루틴 날짜의 내일 양식만 준비할 수 있어요.');
   if(state.sheets.some(s=>s.id===id))throw new Error('이미 만든 종이 ID예요.');
   if(state.sheets.some(s=>s.targetDay===targetDay))throw new Error('이 날짜의 종이가 있어요. 기존 종이를 열어 주세요.');
   return {...state,sheets:[...state.sheets,createPaperSheet(id,targetDay,todos,new Date(adapter.now()).toISOString())]};
  }),
  attach:(id:string,phase:'night'|'morning',sourceUri:string,confirmedId:string)=>change(async state=>{
   const sheet=state.sheets.find(s=>s.id===id);if(!sheet)throw new Error('종이 기록을 다시 열어 주세요.');
   const day=routineDay(new Date(adapter.now()));
   if(sheet.targetDay!==(phase==='night'?addDays(day,1):day))throw new Error('날짜가 바뀌었어요. 오늘 사용할 종이를 다시 열어 주세요.');
   // Check latest state before copying, including existing attachments and ID confirmation.
   attachPaperPhoto(sheet,phase,{uri:'file:///validation-only.jpg',takenAt:new Date(adapter.now()).toISOString()},confirmedId);
   guard();const uri=await adapter.copyPhoto(sourceUri,scope,id);guard();
   if(!adapter.ownsPhoto(uri,scope,id))throw new Error('사진 저장 위치를 확인하지 못했어요.');
   const next=attachPaperPhoto(sheet,phase,{uri,takenAt:new Date(adapter.now()).toISOString()},confirmedId);
   return {...state,sheets:state.sheets.map(s=>s.id===id?next:s)};
  })};
}
