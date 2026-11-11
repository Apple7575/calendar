import {validateEffortPhotos} from './effortPhoto';
import {emptyDay,RoutineData} from './routineModel';
import {breakPayoutMinutes,focusBreakPayouts} from './focusBreakReward';
import {carryOverWallet} from './moneyRewards';
import {validateLearningSummary} from './learningSummary';
import {validateGradeBonus} from './wordGrade';
import {validateRecallNotes} from './recall';
import {validateQuizAnswers} from './japaneseQuiz';
import {validateRecallPaid,validateRecallSkips} from './recallReward';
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
 for(const day of Object.values(d.days))validateGradeBonus(day.gradeBonus);
 for(const day of Object.values(d.days))if(day.guidedLevels&&Object.entries(day.guidedLevels).some(([slot,level])=>!['morning','evening'].includes(slot)||!['full','min'].includes(level)))throw new Error('루틴 목표 설정을 확인해 주세요.');
 if(d.learningSummaries){if(!Array.isArray(d.learningSummaries))throw new Error('요약 형식을 확인해 주세요.');d.learningSummaries.forEach(validateLearningSummary);}
 validateRecallNotes(d.recallNotes);
 validateQuizAnswers(d.japaneseQuizAnswers);
 validateRecallSkips(d.recallSkips);
 for(const day of Object.values(d.days))validateRecallPaid(day.recallPaid);
 validateStudyState(d);
 // BL-101: this list is what stops the same conversation paying twice, so a broken one is set aside rather than read as empty.
 if(d.speakingImports!==undefined&&(!Array.isArray(d.speakingImports)||d.speakingImports.some(r=>!r||typeof r.id!=='string'||!Array.isArray(r.fingerprints)||r.fingerprints.some(f=>typeof f!=='string')||!Number.isSafeInteger(r.confirmedChars)||r.confirmedChars<0||[r.creditedChars,r.stepsPaid,r.minutes].some(n=>n!==undefined&&(!Number.isSafeInteger(n)||n<0)))))throw new Error('외부 대화 기록 형식을 확인해 주세요.');
 validateEffortPhotos(d.effortPhotos);
 const kept=d.setAside;
 if(kept!==undefined&&(!Array.isArray(kept)||kept.length>SET_ASIDE_LIMIT||kept.some(r=>!r||typeof r.where!=='string'||typeof r.at!=='string')))throw new Error('따로 보관한 기록 형식을 확인해 주세요.');
}

const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const DAY=/^\d{4}-\d{2}-\d{2}$/;
/** Keys that would change an object's prototype if assigned (Sophie, S1-08 review). Kept aside, never built into the record. */
const UNSAFE=new Set(['__proto__','constructor','prototype']);
/** Fields no other line depends on, besides each other (a review and the undo that points at it). */
const HEAVY=new Set(['words','reviewHistory','studyUndo','pendingStudyAdjustment']);
const dated=(v:unknown):v is Record<string,unknown>=>plain(v)&&Object.keys(v).every(k=>DAY.test(k));
/** A required field whose own value is set aside opens as its empty value. */
const EMPTY:Record<string,()=>unknown>={decks:()=>[],words:()=>[],days:()=>({}),newLimit:()=>10};

/**
 * The lines a record is made of. A list's items and a dated record's days are lines on their own; the wallet's fields
 * are one line and its entries and days are lines under it; any other field is one line. A day is never taken out
 * whole (PM decision 가): each of its fields is a line, and a field set aside opens as an empty day's value.
 */
type Field=
 |{key:string;kind:'whole';id:number}
 |{key:string;kind:'list';ids:number[]}
 |{key:string;kind:'dated';ids:number[];keys:string[]}
 |{key:'money';kind:'wallet';id:number;entries:number[];days:number[];dayKeys:string[]}
 |{key:string;kind:'unsafe';id:number}
 |{key:'days';kind:'days';dayKeys:string[];ids:number[][];names:string[][];whole:number[];wholeKeys:string[]};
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
  }else if(key==='days'&&plain(v)){
   const f:Extract<Field,{kind:'days'}>={key:'days',kind:'days',dayKeys:[],ids:[],names:[],whole:[],wholeKeys:[]};
   for(const [k,day] of Object.entries(v)){
    if(!DAY.test(k)||!plain(day)){f.wholeKeys.push(k);f.whole.push(line(`days.${k}`,day));continue;}
    const names=Object.keys(day);f.dayKeys.push(k);f.names.push(names);f.ids.push(names.map(n=>UNSAFE.has(n)?-1-line(`days.${k}.${n}`,day[n]):line(`days.${k}.${n}`,day[n])));
   }
   fields.push(f);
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
  const out:Record<string,unknown>={version:data.version};let ghosts:SetAsideRecord[]=[];
  for(const f of fields){
   if(f.kind==='unsafe')continue;
   if(f.kind==='whole'){if(taken[f.id])out[f.key]=values[f.id];else if(EMPTY[f.key])out[f.key]=EMPTY[f.key]();}
   else if(f.kind==='list'&&f.key==='handwritingReceipts'&&f.ids.some(i=>!taken[i])){
    // BL-07 (B): with a receipt set aside, each kept receipt keeps its place as rewardOrder (its index, if it had none), and
    // the set-aside ones go in out.setAside here so the checks count their letters in the carry, as the saved record will.
    out[f.key]=f.ids.flatMap((i,n)=>{if(!taken[i])return [];const r=values[i];return [plain(r)&&r.rewardOrder===undefined?{...r,rewardOrder:n}:r];});
    ghosts=f.ids.flatMap((i,n)=>taken[i]?[]:[{at:'',where:`handwritingReceipts[${n}]`,value:values[i]}]);
   }
   else if(f.kind==='list')out[f.key]=f.ids.filter(i=>taken[i]).map(i=>values[i]);
   else if(f.kind==='days'){
    const days:Record<string,unknown>={};
    f.dayKeys.forEach((k,n)=>{const day:Record<string,unknown>={...emptyDay()};f.ids[n].forEach((i,m)=>{if(i>=0&&taken[i])day[f.names[n][m]]=values[i];});days[k]=day;});
    f.whole.forEach((i,n)=>{if(taken[i])days[f.wholeKeys[n]]=values[i];});
    out.days=days;
   }
   else if(f.kind==='dated')out[f.key]=Object.fromEntries(f.ids.flatMap((i,n)=>taken[i]?[[f.keys[n],values[i]]]:[]));
   else if(taken[f.id])out.money={...(values[f.id] as object),entries:f.entries.filter(i=>taken[i]).map(i=>values[i]),days:Object.fromEntries(f.days.flatMap((i,n)=>taken[i]?[[f.dayKeys[n],values[i]]]:[]))};
  }
  for(const k of Object.keys(EMPTY))if(!(k in out))out[k]=EMPTY[k]();
  if(ghosts.length){const before=data.setAside;out.setAside=[...(Array.isArray(before)?before:[]),...ghosts];}
  recount(out as T);
  return out as T;
 };
 // A day's ledger is the sum of its lines (photos and plans; rests). With a line set aside it is counted again from the
 // lines left, and it may never come out above what was saved: no new or larger reward (PM decision 가).
 let over=false;
 const saved=(k:string,name:'handwriting'|'focusBreak')=>{const n=(data.days as Record<string,{bonus?:Record<string,unknown>}>|undefined)?.[k]?.bonus?.[name];return typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:undefined;};
 const recount=(out:T)=>{
  over=false;
  const hand=new Map<string,number>(),rest=new Map<string,number>(),add=(m:Map<string,number>,k:string,n:unknown)=>m.set(k,(m.get(k)??0)+(n as number));
  for(const p of Array.isArray(out.focusPlans)?out.focusPlans:[])if(p)add(hand,p.day,p.minutes);
  for(const r of Array.isArray(out.handwritingReceipts)?out.handwritingReceipts:[])if(r)add(hand,r.rewardDay??r.day,r.minutes);
  for(const p of focusBreakPayouts(out))add(rest,p.day,breakPayoutMinutes(p));
  for(const [k,day] of Object.entries(out.days)){
   if(!plain(day))continue;
   for(const [name,m] of [['handwriting',hand],['focusBreak',rest]] as const){
    const value=m.get(k)??0,bonus=plain(day.bonus)?day.bonus as Record<string,unknown>:undefined,cap=saved(k,name);
    if(cap!==undefined&&value>cap)over=true;
    if((bonus?.[name]??0)!==value)(day as {bonus?:unknown}).bonus={...bonus,[name]:value};
   }
  }
 };
 const passes=()=>{try{const d=build();if(over)return false;validateRoutineData(d);return true;}catch{return false;}};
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
 const never=new Set(fields.flatMap(f=>f.kind==='unsafe'?[f.id]:f.kind==='days'?f.ids.flat().filter(i=>i<0).map(i=>-1-i):[]));
 const all=where.map((_,i)=>i).filter(i=>!below.has(i)&&!never.has(i));
 const search=(first:number[],then:number[])=>{settle(first);if(wallet&&taken[wallet.id])settle(under);settle(then);};
 // Speed (Ada, real backup: 10.7 s): the cards and reviews are most of a record and checking them is most of each try,
 // but no other line needs them. So the other lines are worked out first without them, then they are added. If that
 // order ever leaves a record that fails, the search runs again over everything at once.
 const heavy=new Set(fields.flatMap(f=>HEAVY.has(f.key)?(f.kind==='list'?f.ids:f.kind==='whole'?[f.id]:[]):[]));
 search(all.filter(i=>!heavy.has(i)),all.filter(i=>heavy.has(i)));
 if(!passes()){taken.fill(false);search(all,[]);}
 // The wallet (Ada, PM decision): a balance must never rise because a line was set aside, and no entry is written to
 // make up for one. An expense and its refund go together. Taking out a reward or a refund only lowers the balance; any
 // other entry (spending, an adjustment, an unknown kind) or a broken wallet day takes the whole wallet aside as one line.
 if(wallet&&taken[wallet.id]){
  const rows=wallet.entries.map(i=>values[i] as Record<string,unknown>|null),id=(i:number)=>plain(rows[i])?rows[i]!.id:undefined;
  for(const [n,i] of wallet.entries.entries()){const r=rows[n];if(!plain(r)||r.kind!=='refund')continue;
   const pair=wallet.entries.filter((_,m)=>m!==n&&id(m)===r.reverses);if([i,...pair].some(x=>!taken[x]))take([i,...pair],false);}
  const gain=(r:unknown)=>plain(r)&&(r.kind==='reward'||r.kind==='refund')&&typeof r.amount==='number'&&r.amount>0;
  const sum=(ids:number[])=>ids.reduce((n,i)=>n+(plain(values[i])&&typeof (values[i] as {amount?:unknown}).amount==='number'?(values[i] as {amount:number}).amount:0),0);
  const lost=wallet.entries.filter(i=>!taken[i]);
  if(lost.some(i=>!gain(values[i]))||wallet.days.some(i=>!taken[i])||sum(wallet.entries.filter(i=>taken[i]))>sum(wallet.entries))take([wallet.id,...wallet.entries,...wallet.days],false);
 }
 const at=now.toISOString(),aside:SetAsideRecord[]=[];
 for(const f of fields){
  if(f.kind==='wallet'&&!taken[f.id]){aside.push({at,where:'money',value:values[f.id]});continue;}
  const ids=f.kind==='whole'||f.kind==='unsafe'?[f.id]:f.kind==='wallet'?[...f.entries,...f.days]:f.kind==='days'?[...f.ids.flat().map(i=>i<0?-1-i:i),...f.whole]:f.ids;
  for(const i of ids)if(!taken[i])aside.push({at,where:where[i],value:values[i]});
 }
 const built=build();
 // A wallet kept aside whole leaves a new one carrying its balance over, so a debt or a balance never changes.
 if(wallet&&!taken[wallet.id]){const next={...built,money:carryOverWallet(values[wallet.id],now)};try{validateRoutineData(next);Object.assign(built,next);}catch{}}
 const opened=built,old=data.days as Record<string,{bonus?:Record<string,unknown>}>;
 // A recounted ledger keeps what was saved, as its own line, unless its whole bonus is already kept aside.
 for(const [k,day] of Object.entries(opened.days))for(const name of ['handwriting','focusBreak'] as const){
  const was=old?.[k]?.bonus?.[name],now=day?.bonus?.[name];
  if(plain(old?.[k]?.bonus)&&(was??0)!==(now??0)&&!aside.some(r=>r.where===`days.${k}.bonus`))aside.push({at,where:`days.${k}.bonus.${name}`,value:was});
 }
 const before=data.setAside,kept:SetAsideRecord[]=before===undefined?[]:Array.isArray(before)?before:[{at,where:'setAside',value:before}];
 return {...opened,setAside:[...kept,...aside]};
}
