/** BL-134: next-build diagnostic, bounded in memory; no records, params or disk writes. */
export type TabName='Today'|'Study'|'Challenge'|'GoalTab'|'Learn'|'Records';
const names:readonly string[]=['Today','Study','Challenge','GoalTab','Learn','Records'];
type Sample={from:TabName;to:TabName;ms:number;engine:'Hermes'|'other'};
const samples:Sample[]=[];
let pending:{from:TabName;to:TabName;start:number;id:number}|null=null;
let serial=0;
const listeners=new Set<()=>void>();
let deadline:ReturnType<typeof setTimeout>|undefined;
const emit=()=>listeners.forEach(listener=>listener());
const clearPending=()=>{if(deadline!==undefined)clearTimeout(deadline);deadline=undefined;pending=null;emit();};
export const subscribeTabTransitions=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener)};};
export const pendingTabTransition=()=>pending;
const clock=()=>performance.now();
export function beginTabMeasurement(from:string,to:string,start=clock()){
 if(!names.includes(from)||!names.includes(to)||from===to)return;
 if(deadline!==undefined)clearTimeout(deadline);
 pending={from:from as TabName,to:to as TabName,start,id:++serial};
 const id=pending.id;
 deadline=setTimeout(()=>{if(pending?.id===id)clearPending()},10000);
 emit();
}
export function pendingTabMeasurement(to:TabName){return pending?.to===to?pending.id:null;}
export function cancelTabMeasurement(to:TabName,id?:number){if(pending?.to===to&&(id===undefined||pending.id===id))clearPending();}
export function finishTabMeasurement(to:TabName,id:number){
 if(!pending||pending.id!==id||pending.to!==to)return;
 const ms=clock()-pending.start;
 if(Number.isFinite(ms)&&ms>=0&&ms<10000){
  samples.push({from:pending.from,to,ms:Math.round(ms),engine:'HermesInternal' in globalThis?'Hermes':'other'});
  if(samples.length>20)samples.shift();
 }
 clearPending();
}
export function tabPerformanceLines():string[]{
 return samples.length?['탭 누름→첫 그림 추정 ms (개발 측정: layout 뒤 JS 2프레임, 네이티브 표시 보장 아님):',...samples.map(s=>`  ${s.from}→${s.to}: ${s.ms}ms · ${s.engine}`)]:[];
}
