import type {RoutineData} from './routineModel';

export type ExperienceKind='focus-start'|'focus-rest'|'review-complete';
export type ExperienceEvent={key:string;kind:ExperienceKind;title:string;result:string;detail:string;next?:{label:string;onPress:()=>void}};
export type FeedbackSaveOptions={penaltyReason:string;nativeConfirmed?:boolean};
export type PenaltyReceipt={key:string;source:'focus'|'emergency'|'promise';reason:string;minutes:number;won:number;at:string;day:string;nativeConfirmed:boolean};
export type FeedbackOverlay=ExperienceEvent|{key:string;kind:'penalty';receipt:PenaltyReceipt};
const whole=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;

/** Copies actual new debit rows, never the preview or the net wallet balance. Caller must await persistence first. */
export function newPenaltyReceipts(before:RoutineData,after:RoutineData,reason:string,nativeConfirmed=false):PenaltyReceipt[]{
 try{
 const oldMoney=new Set((before.money?.entries??[]).map(e=>e.id));
 const money=(id:string)=>{
  if(oldMoney.has(id))return 0;
  const entry=after.money?.entries.find(e=>e.id===id&&e.kind==='adjustment');
  return entry&&Number.isSafeInteger(entry.amount)&&entry.amount<0?-entry.amount:0;
 };
 const out:PenaltyReceipt[]=[];
 const add=(key:string,source:PenaltyReceipt['source'],row:{minutes:number;at:string;day:string},moneyId:string)=>{
  if(!whole(row.minutes)||typeof row.at!=='string'||typeof row.day!=='string')return;
  const won=money(moneyId);if(!row.minutes&&!won)return;
  out.push({key,source,reason,minutes:row.minutes,won,at:row.at,day:row.day,nativeConfirmed:source==='emergency'&&nativeConfirmed});
 };
 const focus=new Set((before.focusPenalties??[]).map(r=>r.id));
 for(const r of after.focusPenalties??[])if(r&&!focus.has(r.id))add('focus:'+r.id,'focus',r,r.id);
 const emergency=new Set((before.emergencyUnlocks??[]).map(r=>r.id));
 for(const r of after.emergencyUnlocks??[])if(r&&!emergency.has(r.id))add('emergency:'+r.id,'emergency',r,'emergency:'+r.id);
 for(const [day,row] of Object.entries(after.dayPromises??{}))if(row?.outcome?.status==='missed'&&!before.dayPromises?.[day]?.outcome)add('promise:'+day,'promise',row.outcome,'promise:'+day);
 return out;
 }catch{
  // A malformed legacy ledger cannot undo a successful save or justify a guessed receipt.
  return [];
 }
}

type PenaltyListener=(owner:string,receipts:PenaltyReceipt[])=>void;
const penaltyListeners=new Set<PenaltyListener>();
export function subscribePenaltyFeedback(listener:PenaltyListener){penaltyListeners.add(listener);return()=>{penaltyListeners.delete(listener)}}
export function publishPenaltyFeedback(owner:string,receipts:PenaltyReceipt[]){if(!receipts.length)return;for(const listener of penaltyListeners)try{listener(owner,receipts)}catch{/* A display cannot turn a saved debit into a failed save. */}}
let visibleOverlays=0;
export const experienceOverlayVisible=()=>visibleOverlays>0;
export function holdExperienceVisibility(){visibleOverlays++;let released=false;return()=>{if(!released){released=true;visibleOverlays--}}}

/** Memory-only UI state. No storage, ledger writes, automatic delays or restart replay. */
export class FeedbackController{
 current:FeedbackOverlay|null=null;
 closing=false;
 constructor(private readonly awaitNativeDismiss=false){}
 private pending:FeedbackOverlay[]=[];
 private seen=new Set<string>();
 private blockers=new Set<symbol>();
 private foreground=true;
 private revision=0;
 private listeners=new Set<()=>void>();
 subscribe=(fn:()=>void)=>{this.listeners.add(fn);return()=>{this.listeners.delete(fn)}};
 snapshot=()=>this.revision;
 private changed(){this.revision++;this.listeners.forEach(fn=>fn())}
 show=(event:ExperienceEvent)=>{
  if(!this.foreground||this.current||this.pending.length||this.blockers.size||this.seen.has(event.key)||!event.key)return false;
  this.seen.add(event.key);this.current=event;this.changed();return true;
 };
 enqueue=(receipt:PenaltyReceipt)=>{
  if(!this.foreground||this.seen.has(receipt.key)||!receipt.minutes&&!receipt.won)return;
  this.seen.add(receipt.key);this.pending.push({key:receipt.key,kind:'penalty',receipt});this.changed();
 };
 flush=()=>{if(this.foreground&&!this.current&&!this.blockers.size&&this.pending.length){this.current=this.pending.shift()!;this.changed()}};
 dismiss=()=>{if(!this.current||this.closing)return;if(this.awaitNativeDismiss)this.closing=true;else this.current=null;this.changed()};
 completeDismiss=(key:string)=>{if(!this.closing||this.current?.key!==key)return false;this.current=null;this.closing=false;this.changed();return true};
 block=(_owner:string)=>{const token=Symbol(_owner);this.blockers.add(token);this.changed();let released=false;return()=>{if(!released){released=true;this.blockers.delete(token);this.changed()}}};
 setForeground=(value:boolean)=>{this.foreground=value;if(!value){if(this.current&&this.awaitNativeDismiss)this.closing=true;else this.current=null;this.pending=[]}this.changed()};
}
