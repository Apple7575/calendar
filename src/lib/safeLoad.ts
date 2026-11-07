import {RoutineData} from './routineModel';
import {validateLearningSummary} from './learningSummary';
import {validateStudyState} from './studyHistory';
import {repairSavedData} from './commitments';

/**
 * Safe loading (S1-08). Build 50: one check refused one kind of line, and the whole record would not open.
 * A record that fails the checks now opens with only the failing lines taken out. They are kept, unchanged, in
 * data.setAside (where they were and what they held), so nothing is deleted and a later build can put them back.
 */
export type SetAsideRecord={at:string;where:string;value:unknown};
export const SET_ASIDE_LIMIT=100000;
export const setAsideCount=(data:RoutineData|undefined)=>Array.isArray(data?.setAside)?data!.setAside!.length:0;

/** Every check a saved record or a backup must pass. Throws the first problem found. */
export function validateRoutineData(d:RoutineData):void{
 if(!d||d.version!==1||!Array.isArray(d.words)||!Array.isArray(d.decks)||!d.days||typeof d.days!=='object'||!Number.isInteger(d.newLimit)||d.newLimit<0||d.newLimit>100)throw new Error('백업 데이터 형식이 올바르지 않아요.');
 if(d.words.length>100000||d.decks.length>1000||Object.keys(d.days).length>50000)throw new Error('백업 파일이 너무 커요.');
 if(new Set(d.words.map(w=>w?.id)).size!==d.words.length||d.words.some(w=>!w||typeof w.id!=='string'||typeof w.front!=='string'||typeof w.back!=='string'||!w.card||!Number.isFinite(Date.parse(w.card.due))||!Number.isFinite(w.card.reps)))throw new Error('카드 데이터를 확인하지 못했어요. 원래 기록은 보존했어요.');
 for(const [key,day]of Object.entries(d.days))if(!/^\d{4}-\d{2}-\d{2}$/.test(key)||!day||!day.paid||!Array.isArray(day.complete)||!Array.isArray(day.morning)||!Number.isFinite(day.responses)||Object.values(day.paid).some(n=>!Number.isFinite(n)||n<0))throw new Error('하루 기록을 확인하지 못했어요.');
 if(d.bookSessions&&(!Array.isArray(d.bookSessions)||d.bookSessions.some(s=>!s||typeof s.id!=='string'||typeof s.note!=='string'||typeof s.subject!=='string'||typeof s.next!=='string'||!Number.isFinite(Date.parse(s.completedAt))||!Number.isFinite(s.seconds)||s.seconds<0||s.seconds>86400)))throw new Error('공부 기록 형식을 확인해 주세요.');
 if(d.bookTimer&&(!['focus','break','idle'].includes(d.bookTimer.phase)||!Number.isFinite(d.bookTimer.endsAt)||!Number.isFinite(d.bookTimer.remaining)||d.bookTimer.remaining<0))throw new Error('타이머 기록을 확인해 주세요.');
 if(d.bookTimer?.duration!==undefined&&![120,180,300,600,900,1500,3000].includes(d.bookTimer.duration))throw new Error('집중 시간 설정을 확인해 주세요.');
 // A range, not the rest table (build 50: one shape check blocked the whole backup). The screen reads odd values as 5 minutes.
 if(d.bookTimer?.breakSeconds!==undefined&&!(Number.isSafeInteger(d.bookTimer.breakSeconds)&&d.bookTimer.breakSeconds>=1&&d.bookTimer.breakSeconds<=3600))throw new Error('쉬는 시간 기록을 확인해 주세요.');
 if(d.bookTimer&&([d.bookTimer.focusElapsed,d.bookTimer.targetSeconds].some(n=>n!==undefined&&(!Number.isSafeInteger(n)||n<0||n>86400))||d.bookTimer.focusResumedAt!==undefined&&!Number.isFinite(d.bookTimer.focusResumedAt)))throw new Error('실제 집중 시간 기록을 확인해 주세요.');
 for(const day of Object.values(d.days))if(day.guidedLevels&&Object.entries(day.guidedLevels).some(([slot,level])=>!['morning','evening'].includes(slot)||!['full','min'].includes(level)))throw new Error('루틴 목표 설정을 확인해 주세요.');
 if(d.learningSummaries){if(!Array.isArray(d.learningSummaries))throw new Error('요약 형식을 확인해 주세요.');d.learningSummaries.forEach(validateLearningSummary);}
 validateStudyState(d);
 const kept=d.setAside;
 if(kept!==undefined&&(!Array.isArray(kept)||kept.length>SET_ASIDE_LIMIT||kept.some(r=>!r||typeof r.where!=='string'||typeof r.at!=='string')))throw new Error('따로 보관한 기록 형식을 확인해 주세요.');
}

const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const DAY=/^\d{4}-\d{2}-\d{2}$/;
/** Keys that would change an object's prototype if assigned (Sophie, S1-08 review). Kept aside, never built into the record. */
const UNSAFE=new Set(['__proto__','constructor','prototype']);
const dated=(v:unknown):v is Record<string,unknown>=>plain(v)&&Object.keys(v).every(k=>DAY.test(k));
/** A required field whose own value is set aside opens as its empty value. */
const EMPTY:Record<string,()=>unknown>={decks:()=>[],words:()=>[],days:()=>({}),newLimit:()=>10};

/**
 * The lines a record is made of. A list's items and a dated record's days are lines on their own; the wallet's fields
 * are one line and its entries and days are lines under it; any other field is one line.
 */
type Field=
 |{key:string;kind:'whole';id:number}
 |{key:string;kind:'list';ids:number[]}
 |{key:string;kind:'dated';ids:number[];keys:string[]}
 |{key:'money';kind:'wallet';id:number;entries:number[];days:number[];dayKeys:string[]}
 |{key:string;kind:'unsafe';id:number};
function linesOf(data:RoutineData){
 const where:string[]=[],values:unknown[]=[],fields:Field[]=[],under:number[]=[];
 const line=(w:string,v:unknown)=>{where.push(w);values.push(v);return where.length-1;};
 for(const [key,v] of Object.entries(data as Record<string,unknown>)){
  if(key==='version'||key==='setAside')continue;
  if(UNSAFE.has(key)){fields.push({key,kind:'unsafe',id:line(key,v)});continue;}
  const wallet=key==='money'&&plain(v)&&Array.isArray(v.entries)&&dated(v.days)?{entries:v.entries as unknown[],days:v.days as Record<string,unknown>}:null;
  if(wallet){
   const id=line('money',v),entries=wallet.entries.map((e,i)=>line(`money.entries[${i}]`,e)),dayKeys=Object.keys(wallet.days),days=dayKeys.map(k=>line(`money.days.${k}`,wallet.days[k]));
   under.push(...entries,...days);fields.push({key:'money',kind:'wallet',id,entries,days,dayKeys});
  }else if(Array.isArray(v))fields.push({key,kind:'list',ids:v.map((x,i)=>line(`${key}[${i}]`,x))});
  else if(dated(v)){const keys=Object.keys(v);fields.push({key,kind:'dated',keys,ids:keys.map(k=>line(`${key}.${k}`,v[k]))});}
  else fields.push({key,kind:'whole',id:line(key,v)});
 }
 return {where,values,fields,under};
}

/**
 * Opens a saved record or backup: known build-50 shapes are repaired first (repairSavedData), then any line that still
 * fails a check is set aside. A record that passes comes back as the same object. Throws only when not even an empty
 * record can be built from it (not routine data, or an unknown version).
 */
export function openSavedData<T extends RoutineData>(raw:T,now=new Date()):T{
 const data=plain(raw)?repairSavedData(raw):raw;
 let first:unknown;
 try{validateRoutineData(data);return data;}catch(e){first=e;}
 if(!plain(data)||data.version!==1)throw first;
 const {where,values,fields,under}=linesOf(data),taken=new Array<boolean>(where.length).fill(false);
 const build=():T=>{
  const out:Record<string,unknown>={version:data.version};
  for(const f of fields){
   if(f.kind==='unsafe')continue;
   if(f.kind==='whole'){if(taken[f.id])out[f.key]=values[f.id];else if(EMPTY[f.key])out[f.key]=EMPTY[f.key]();}
   else if(f.kind==='list')out[f.key]=f.ids.filter(i=>taken[i]).map(i=>values[i]);
   else if(f.kind==='dated')out[f.key]=Object.fromEntries(f.ids.flatMap((i,n)=>taken[i]?[[f.keys[n],values[i]]]:[]));
   else if(taken[f.id])out.money={...(values[f.id] as object),entries:f.entries.filter(i=>taken[i]).map(i=>values[i]),days:Object.fromEntries(f.days.flatMap((i,n)=>taken[i]?[[f.dayKeys[n],values[i]]]:[]))};
  }
  for(const k of Object.keys(EMPTY))if(!(k in out))out[k]=EMPTY[k]();
  return out as T;
 };
 const passes=()=>{try{validateRoutineData(build());return true;}catch{return false;}};
 if(!passes())throw first;
 const take=(ids:number[],on:boolean)=>{for(const i of ids)taken[i]=on;};
 // Lines that pass together are taken together; a group that fails is halved until the failing lines are alone.
 const add=(ids:number[],left:number[])=>{
  if(!ids.length)return;
  take(ids,true);if(passes())return;take(ids,false);
  if(ids.length===1){left.push(ids[0]);return;}
  const mid=ids.length>>1;add(ids.slice(0,mid),left);add(ids.slice(mid),left);
 };
 const settle=(ids:number[])=>{
  let left:number[]=[];add(ids,left);
  // A line may need one that came later (a refund and its expense): try the leftovers again until none fits.
  for(let moved=true;moved&&left.length;){moved=false;left=left.filter(i=>{take([i],true);if(passes()){moved=true;return false;}take([i],false);return true;});}
  // Lines that only pass together (a day and its receipts) with one broken among them: leave each one out in turn.
  if(left.length>1&&left.length<=500)for(const out of left){const rest=left.filter(i=>i!==out);take(rest,true);if(passes()){left=[out];break;}take(rest,false);}
  return left;
 };
 // The wallet's own fields first; its entries and days are only tried once it has opened.
 const below=new Set(under),wallet=fields.find((f):f is Extract<Field,{kind:'wallet'}>=>f.kind==='wallet');
 const never=new Set(fields.flatMap(f=>f.kind==='unsafe'?[f.id]:[]));
 settle(where.map((_,i)=>i).filter(i=>!below.has(i)&&!never.has(i)));
 if(wallet&&taken[wallet.id])settle(under);
 const at=now.toISOString(),aside:SetAsideRecord[]=[];
 for(const f of fields){
  if(f.kind==='wallet'&&!taken[f.id]){aside.push({at,where:'money',value:values[f.id]});continue;}
  const ids=f.kind==='whole'||f.kind==='unsafe'?[f.id]:f.kind==='wallet'?[...f.entries,...f.days]:f.ids;
  for(const i of ids)if(!taken[i])aside.push({at,where:where[i],value:values[i]});
 }
 const before=data.setAside,kept:SetAsideRecord[]=before===undefined?[]:Array.isArray(before)?before:[{at,where:'setAside',value:before}];
 return {...build(),setAside:[...kept,...aside]};
}
