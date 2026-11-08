import type {RoutineData} from './routineModel';
import {emptyDay,routineDay} from './routineModel';
import {reconcileMoneyRewards} from './moneyRewards';
import {openSavedData,type SetAsideRecord} from './safeLoad';

/**
 * Idea #67 (BL-86): shows what safe loading set aside, in plain words, and puts back the lines today's code accepts.
 * A line goes back only into an empty place, and the record is opened again with the same checks as a saved one.
 * The wallet never takes a line back: its balance was already carried over when it was set aside.
 */
export const SET_ASIDE_NOTICE='settings' as const;

const DAY=/^\d{4}-\d{2}-\d{2}$/;
const LIST=/^([A-Za-z]\w*)\[(\d+)\]$/,DAY_FIELD=/^days\.(\d{4}-\d{2}-\d{2})\.(\w+)$/,NOTE=/^days\.(\d{4}-\d{2}-\d{2})\.bonus\.(\w+)$/,DATED=/^([A-Za-z]\w*)\.(\d{4}-\d{2}-\d{2})$/;
const WHOLE=/^[A-Za-z]\w*$/;
const NEVER=new Set(['money','setAside','version','days','__proto__','constructor','prototype']);
/** State of something in progress when the record was saved. Putting it back would start it again. */
const IN_PROGRESS=new Set(['bookTimer','handwritingPending','outputDraft','emergencyPending','studyUndo','pendingStudyAdjustment']);
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
/** days.*.bonus.* holds a day's old total, kept for going back. It is not a line of its own to the person reading. */
const isNote=(r:SetAsideRecord)=>NOTE.test(r.where);
const visible=(rows:SetAsideRecord[])=>rows.filter(r=>!isNote(r)).length;
const rowsOf=(data:RoutineData)=>Array.isArray(data.setAside)?data.setAside:[];

/** No inherited keys: a set-aside line can be named constructor or __proto__. */
const LABEL:Record<string,[string,string]>=Object.assign(Object.create(null),{
 handwritingReceipts:['사진 영수증','장'],words:['단어','장'],bookSessions:['공부 기록','개'],focusPlans:['집중 계획','개'],
 speakingRecords:['말하기 기록','개'],recallNotes:['떠올리기 메모','개'],learningSummaries:['요약','개'],reviewHistory:['채점 기록','개'],
 contentUploads:['콘텐츠 기록','개'],focusBreakPayouts:['쉬는 시간 기록','개'],focusRamp:['집중 단계 기록','개'],
});
const dayLabel=(k:string)=>{const [,m,d]=k.split('-').map(Number);return `${m}월 ${d}일`;};
/** One plain line per kind of record and day, such as "11월 5일 사진 영수증 1장". Never shows what the line held. */
export function asideSummary(data:RoutineData):string[]{
 const counts=new Map<string,{text:string;unit:string;n:number}>();
 for(const r of rowsOf(data)){
  if(isNote(r))continue;
  const list=LIST.exec(r.where),field=DAY_FIELD.exec(r.where),dated=DATED.exec(r.where);
  const v=plain(r.value)?r.value:{},day=field?field[1]:typeof v.day==='string'&&DAY.test(v.day)?v.day:dated?dated[2]:'';
  const [name,unit]=r.where==='money'||r.where.startsWith('money.')?['돈 기록','개']:field?['하루 기록','개']:LABEL[list?.[1]??r.where]??['기록','개'];
  const text=day?`${dayLabel(day)} ${name}`:name,hit=counts.get(text);
  if(hit)hit.n++;else counts.set(text,{text,unit,n:1});
 }
 return [...counts.values()].map(c=>`${c.text} ${c.n}${c.unit}`);
}

export type RestorePlan={back:number;stay:number;next:RoutineData};

/** Puts each set-aside line back where it fits and opens the record again. Without a line to bring back, next is data itself. */
export function planRestore(data:RoutineData,now=new Date()):RestorePlan{
 const rows=rowsOf(data),nothing={back:0,stay:visible(rows),next:data};
 if(!rows.length)return nothing;
 const out=data as unknown as Record<string,unknown>,lists=new Map<string,unknown[]>(),days:Record<string,Record<string,unknown>>={},dated=new Map<string,Record<string,unknown>>();
 const list=(k:string)=>{if(!lists.has(k))lists.set(k,[...(out[k] as unknown[]|undefined)??[]]);return lists.get(k)!;};
 const day=(k:string)=>days[k]??(days[k]={...emptyDay(),...(data.days[k] as unknown as Record<string,unknown>|undefined)});
 const whole:Record<string,unknown>={},back=new Set<SetAsideRecord>(),touched=new Set<string>();
 const touch=(v:unknown)=>{if(plain(v))for(const k of [v.rewardDay,v.day])if(typeof k==='string')touched.add(k);};
 const order=rows.map((r,i)=>({r,i,at:Number(LIST.exec(r.where)?.[2]??0)})).sort((a,b)=>a.at-b.at||a.i-b.i);
 for(const {r} of order){
  const asList=LIST.exec(r.where),asField=isNote(r)?null:DAY_FIELD.exec(r.where),asDated=DATED.exec(r.where);
  if(asList&&!NEVER.has(asList[1])&&(out[asList[1]]===undefined||Array.isArray(out[asList[1]]))){
   const key=asList[1],items=list(key),id=plain(r.value)?r.value.id:undefined;
   if(items.some(x=>id!==undefined?plain(x)&&x.id===id:same(x,r.value)))continue;
   items.splice(Math.min(Number(asList[2]),items.length),0,r.value);back.add(r);touch(r.value);
  }else if(asField&&!NEVER.has(asField[2])){
   const [,k,name]=asField,empty=(emptyDay() as unknown as Record<string,unknown>)[name],slot=day(k)[name];
   if(slot!==undefined&&!same(slot,empty))continue;
   day(k)[name]=r.value;back.add(r);touched.add(k);
  }else if(asDated&&!NEVER.has(asDated[1])&&(out[asDated[1]]===undefined||plain(out[asDated[1]]))){
   const [,key,k]=asDated,place=dated.get(key)??{...(out[key] as Record<string,unknown>|undefined)};
   if(k in place)continue;
   place[k]=r.value;dated.set(key,place);back.add(r);
  }else if(WHOLE.test(r.where)&&!NEVER.has(r.where)&&!IN_PROGRESS.has(r.where)&&out[r.where]===undefined&&!(r.where in whole)){
   whole[r.where]=r.value;back.add(r);
  }
 }
 if(!back.size)return nothing;
 // A day's old total goes back with the lines it counted, so the day earns what was saved and never more.
 const notes=new Set<SetAsideRecord>();
 for(const r of rows){
  const m=NOTE.exec(r.where);
  if(!m||!touched.has(m[1])||typeof r.value!=='number')continue;
  const d=day(m[1]);d.bonus={...(plain(d.bonus)?d.bonus:{}),[m[2]]:r.value};notes.add(r);
 }
 const kept=rows.filter(r=>!back.has(r)&&!notes.has(r));
 const candidate={...data,...whole,...Object.fromEntries(lists),...Object.fromEntries(dated),days:{...data.days,...days}} as RoutineData;
 if(kept.length)candidate.setAside=kept;else delete candidate.setAside;
 let opened:RoutineData;
 try{opened=openSavedData(candidate,now);}catch{return nothing;}
 // Lines set aside again keep their first date. If a line that was fine has dropped out, nothing is changed.
 const again=new Set<SetAsideRecord>();
 for(const r of (opened.setAside??[]).slice(kept.length)){
  const key=(w:string)=>LIST.exec(w)?.[1]??w;
  const first=isNote(r)?[...notes].find(n=>n.where===r.where):[...back].find(n=>!again.has(n)&&key(n.where)===key(r.where)&&same(n.value,r.value));
  if(!first)return nothing;
  again.add(first);
 }
 if(!same(opened.money,data.money))return nothing;
 const left=rows.filter(r=>again.has(r)||!back.has(r)&&!notes.has(r)),count=[...back].filter(r=>!again.has(r)).length;
 if(!count)return nothing;
 const next={...opened};
 if(left.length)next.setAside=left;else delete next.setAside;
 // Every save runs the wallet check, which pays any earned line it has not seen. A line the wallet no longer knows would be paid twice.
 // Compared with the same check on the record as it is, because the check also opens today's row by itself.
 const today=routineDay(now);
 if(!same(reconcileMoneyRewards(data,next,today,now).money,reconcileMoneyRewards(data,data,today,now).money))return nothing;
 return {back:count,stay:visible(left),next};
}
