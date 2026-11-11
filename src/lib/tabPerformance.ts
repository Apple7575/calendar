/** BL-134: next-build diagnostic, bounded in memory; no records, params or disk writes. */
export type TabName='Today'|'Study'|'GoalTab'|'Records';
const names:readonly string[]=['Today','Study','GoalTab','Records'];
type Sample={from:TabName;to:TabName;ms:number;engine:'Hermes'|'other'};
const samples:Sample[]=[];
let pending:{from:TabName;to:TabName;start:number;id:number}|null=null;
let serial=0;
const clock=()=>performance.now();
export function beginTabMeasurement(from:string,to:string,start=clock()){
 if(!names.includes(from)||!names.includes(to))return;
 pending={from:from as TabName,to:to as TabName,start,id:++serial};
}
export function pendingTabMeasurement(to:TabName){return pending?.to===to?pending.id:null;}
export function cancelTabMeasurement(to:TabName){if(pending?.to===to)pending=null;}
export function finishTabMeasurement(to:TabName,id:number){
 if(!pending||pending.id!==id||pending.to!==to)return;
 const ms=clock()-pending.start;
 if(Number.isFinite(ms)&&ms>=0&&ms<10000){
  samples.push({from:pending.from,to,ms:Math.round(ms),engine:'HermesInternal' in globalThis?'Hermes':'other'});
  if(samples.length>20)samples.shift();
 }
 pending=null;
}
export function tabPerformanceLines():string[]{
 return samples.length?['탭 누름→첫 그림 추정 ms (개발 측정: layout 뒤 JS 2프레임, 네이티브 표시 보장 아님):',...samples.map(s=>`  ${s.from}→${s.to}: ${s.ms}ms · ${s.engine}`)]:[];
}
