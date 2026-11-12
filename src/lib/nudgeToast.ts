export type ToastScope=Readonly<{account:string;epoch:object}>;
export type ToastToken=Readonly<{scope:ToastScope;day:string;valid:()=>boolean}>;
export type RewardToastReceipt={eventKey:string;day:string;text:string;savedDeltaSeconds:number;coveredByExistingFeedback?:boolean};
export type RewardToastResult='shown'|'covered'|'duplicate'|'discarded';
export type ToastItem=Readonly<{id:number;text:string;kind:'motivation'|'reward'}>;
export const NUDGE_TOAST_MS=4000;

/** Presentation-only and volatile. No data/ledger writes, no queue, no reward calculation. */
export function createNudgeToastController(){
 let scope:ToastScope|null=null,current:ToastItem|null=null,serial=0,lifecycle=0,foreground=true,nativeBusy=false;
 let currentSource:ToastToken|null=null;
 let timer:ReturnType<typeof setTimeout>|undefined;
 const seen=new Set<string>(),blocks=new Map<object,ToastScope>(),listeners=new Set<()=>void>();
 const emit=()=>listeners.forEach(fn=>fn());
 const clear=()=>{if(timer!==undefined)clearTimeout(timer);timer=undefined;currentSource=null;if(current){current=null;emit()}};
 const valid=(s:ToastScope|null)=>!!s&&s===scope&&!!s.account&&foreground;
 const blocked=()=>nativeBusy||[...blocks.values()].some(s=>s===scope);
 const display=(text:string,kind:ToastItem['kind'],source:ToastToken|null=null)=>{clear();const id=++serial;currentSource=source;current={id,text,kind};timer=setTimeout(clear,NUDGE_TOAST_MS);emit();return id};
 const stamp=(s:ToastScope,day:string,kind:string,key:string)=>JSON.stringify([s.account,day,kind,key]);
 return {
  snapshot:()=>current,
  subscribe:(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)}},
  enter:(account:string):ToastScope=>{clear();scope={account,epoch:{}};return scope},
  leave:(s:ToastScope)=>{if(s===scope){clear();scope=null}},
  setForeground:(value:boolean)=>{if(foreground!==value)lifecycle++;foreground=value;if(!value)clear()},
  setNativeBusy:(value:boolean)=>{nativeBusy=value;if(value)clear()},
  cancel:(id:number)=>{if(current?.id===id)clear()},
  discardInvalidSource:()=>{if(currentSource&&!currentSource.valid())clear()},
  block:(s:ToastScope)=>{const key={};blocks.set(key,s);if(s===scope)clear();return()=>{blocks.delete(key)}},
  motivate:(s:ToastScope,day:string,text:string):number|null=>{
   text=text.trim();if(!valid(s)||!day||!text||blocked()||current?.kind==='reward')return null;
   const key=stamp(s,day,'motivation',text);if(seen.has(key))return null;
   seen.add(key);return display(text,'motivation');
  },
  capture:(s:ToastScope,day:string,live:()=>boolean):ToastToken|null=>{const generation=lifecycle;return valid(s)&&day&&live()?{scope:s,day,valid:()=>valid(s)&&generation===lifecycle&&live()}:null},
  reward:(token:ToastToken|null,r:RewardToastReceipt):RewardToastResult=>{
   if(!token?.valid()||!valid(token.scope)||token.day!==r.day||!r.eventKey?.trim()||!r.text?.trim()||!Number.isSafeInteger(r.savedDeltaSeconds)||r.savedDeltaSeconds<=0)return 'discarded';
   const key=stamp(token.scope,r.day,'reward',r.eventKey);if(seen.has(key))return 'duplicate';
   if(r.coveredByExistingFeedback){seen.add(key);return 'covered'}
   if(blocked())return 'discarded';
   seen.add(key);display(r.text,'reward',token);return 'shown';
  },
 };
}
