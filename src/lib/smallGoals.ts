import {addDays,weekStartOf} from './dateUtils';
import {getDay,routineDay,smallGoalBonus,withDay} from './routineModel';
import type {RoutineData} from './routineModel';
import {activeGoals,readGoals} from './routineGoals';
import {ruleLiveOff,ruleOffAt} from './ruleSwitches';

/**
 * 작은 목표와 마감 (BL-131, 대표님 확정 2026-11-10). 큰 목표 아래 작은 목표마다 마감을 둔다.
 * 수치는 2주 시험용이라 모두 여기에 있다. 하루 보상 상한 +30분은 대표님 결정 #84다(null이면 상한 없음).
 * 기한 안에 끝내면 그날 원장 bonus.smallGoal에 더하고, 놓친 시간은 벌점 경로(penaltyMinutesOnDay)로 다음 날부터 뺀다.
 * 대표님 확정 2026-11-10: 만든 지 rewardMinAgeMinutes가 지난 뒤 완료한 것만 보상한다. 이 시간은 이자 계산에서 뺀다(commitments.ts settleInterest).
 */
export const SMALL_GOAL_POLICY={
 rewardMinutes:5,
 missMinutes:5,
 dailyMissCapMinutes:15,
 dailyRewardCapMinutes:30 as number|null,
 rewardMinAgeMinutes:30,
 waiversPerWeek:1,
 minLeadMinutes:60,
 soonMinutes:120,
 freeEdits:1,
 perGoalLimit:100,
 titleLimit:60,
};
const P=SMALL_GOAL_POLICY,MIN=60000;

export type SmallGoalMiss={at:string;dueDay:string;kind:'charged'|'waived'|'free';week?:string;chargeDay?:string;minutes?:number};
export type SmallGoal={id:string;goalId:string;title:string;dueAt:string;createdAt:string;editCount?:number;deletedAt?:string;doneAt?:string;rewardMinutes?:number;rewardDay?:string;missed?:SmallGoalMiss};
export type SmallGoalInput={title:string;dueAt:string};

const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const time=(v:unknown):v is string=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const sane=(v:unknown)=>v===undefined||typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=60;
const validMiss=(m:unknown)=>obj(m)&&time(m.at)&&typeof m.dueDay==='string'&&(m.kind==='charged'||m.kind==='waived'||m.kind==='free')&&sane(m.minutes);
/* Saved values are never trusted: a broken row counts as nothing, stays where it is and never blocks loading. */
const validRow=(r:unknown):r is SmallGoal=>obj(r)&&typeof r.id==='string'&&!!r.id&&typeof r.goalId==='string'&&typeof r.title==='string'&&time(r.dueAt)&&(r.doneAt===undefined||time(r.doneAt))&&sane(r.rewardMinutes)&&(r.missed===undefined||validMiss(r.missed));
const rawRows=(data:RoutineData):unknown[]=>Array.isArray(data.smallGoals)?data.smallGoals:[];
export const readSmallGoals=(data:RoutineData):SmallGoal[]=>rawRows(data).filter(validRow);
const replaceRows=(data:RoutineData,changed:Map<string,SmallGoal>):RoutineData=>({...data,smallGoals:rawRows(data).map(r=>validRow(r)&&changed.has(r.id)?changed.get(r.id)!:r) as SmallGoal[]});
const replaceRow=(data:RoutineData,row:SmallGoal)=>replaceRows(data,new Map([[row.id,row]]));
function requireRow(data:RoutineData,id:string){
 const row=readSmallGoals(data).find(r=>r.id===id);
 if(!row)throw new Error('작은 목표를 찾지 못했어요.');
 return row;
}
const minutesLabel=(n:number)=>n%60?`${n}분`:`${n/60}시간`;
function clean(input:SmallGoalInput,now:number,dueChanged=true){
 const title=input.title.trim();
 if(!title)throw new Error('작은 목표 이름을 적어 주세요.');
 if([...title].length>P.titleLimit)throw new Error(`작은 목표 이름은 ${P.titleLimit}자까지 적을 수 있어요.`);
 if(!time(input.dueAt))throw new Error('마감 날짜와 시각을 확인해 주세요.');
 if(dueChanged&&Date.parse(input.dueAt)-now<P.minLeadMinutes*MIN)throw new Error(`마감은 ${minutesLabel(P.minLeadMinutes)} 뒤부터 정할 수 있어요.`);
 return {title,dueAt:new Date(input.dueAt).toISOString()};
}
/** 날짜("YYYY-MM-DD")와 시각("HH:MM")을 이 기기 시간대의 한 순간으로 읽는다. 읽지 못하면 null. */
export function dueAtFrom(dateKey:string,clock:string):string|null{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock))return null;
 const [y,m,d]=dateKey.split('-').map(Number),[h,min]=clock.split(':').map(Number),at=new Date(y,m-1,d,h,min);
 return at.getMonth()===m-1&&at.getDate()===d?at.toISOString():null;
}

export function addSmallGoal(data:RoutineData,goalId:string,input:SmallGoalInput,now=Date.now()):RoutineData{
 if(!activeGoals(readGoals(data).goals).some(g=>g.id===goalId))throw new Error('진행 중인 목표에만 작은 목표를 더할 수 있어요.');
 const fields=clean(input,now),rows=readSmallGoals(data);
 if(rows.filter(r=>r.goalId===goalId&&!r.deletedAt).length>=P.perGoalLimit)throw new Error(`작은 목표는 ${P.perGoalLimit}개까지 둘 수 있어요.`);
 const row:SmallGoal={id:`small-${now}-${rawRows(data).length}`,goalId,...fields,createdAt:new Date(now).toISOString()};
 return {...data,smallGoals:[...rawRows(data),row] as SmallGoal[]};
}
/** 마감 전에 한 번만 무벌점으로 고친다. 끝났거나 지난 약속은 고칠 수 없다. */
export function editSmallGoal(data:RoutineData,id:string,input:SmallGoalInput,now=Date.now()):RoutineData{
 const row=requireRow(data,id);
 if(row.deletedAt||row.doneAt||row.missed||now>Date.parse(row.dueAt))throw new Error('마감 전인 작은 목표만 고칠 수 있어요.');
 if((row.editCount??0)>=P.freeEdits)throw new Error('이 작은 목표는 이미 한 번 고쳤어요.');
 return replaceRow(data,{...row,...clean(input,now,Date.parse(input.dueAt)!==Date.parse(row.dueAt)),editCount:(row.editCount??0)+1});
}
/** 화면에서만 빠진다. 줄은 남아서 지운 약속도 원래 마감에 정산한다. */
export function deleteSmallGoal(data:RoutineData,id:string,now=Date.now()):RoutineData{
 const row=requireRow(data,id);
 return row.deletedAt?data:replaceRow(data,{...row,deletedAt:new Date(now).toISOString()});
}
/** 만든 시각을 읽지 못하면 얼마나 지났는지 모르므로 이른 것으로 본다. */
const tooEarly=(row:SmallGoal,at:number)=>!(at-Date.parse(row.createdAt)>=P.rewardMinAgeMinutes*MIN);
/** 정각까지 기한 안이다. 지났으면 늦은 완료로 남기고 보상은 없다. 만든 지 얼마 안 됐으면 기록만 남긴다. 한 번 끝낸 약속은 다시 지급하지 않는다. */
export function completeSmallGoal(data:RoutineData,id:string,now=Date.now()):RoutineData{
 const settled=settleSmallGoals(data,now),row=requireRow(settled,id);
 if(row.deletedAt)throw new Error('지운 작은 목표예요.');
 if(row.doneAt)return data===settled?data:settled;
 const at=new Date(now).toISOString();
 if(now>Date.parse(row.dueAt))return replaceRow(settled,{...row,doneAt:at});
 const day=routineDay(new Date(now)),cap=P.dailyRewardCapMinutes,room=cap===null?P.rewardMinutes:Math.max(0,cap-smallGoalBonus(getDay(settled,day)));
 const minutes=ruleOffAt(settled,'smallGoal',now)||tooEarly(row,now)?0:Math.min(P.rewardMinutes,room);
 const next=replaceRow(settled,{...row,doneAt:at,rewardMinutes:minutes,rewardDay:day});
 return minutes?withDay(next,day,d=>({...d,bonus:{...d.bonus,smallGoal:smallGoalBonus(d)+minutes}})):next;
}

const byDue=(a:SmallGoal,b:SmallGoal)=>Date.parse(a.dueAt)-Date.parse(b.dueAt)||a.id.localeCompare(b.id);
const chargedRows=(rows:SmallGoal[],key:string)=>rows.filter(r=>r.missed?.kind==='charged'&&r.missed.chargeDay===key);
const minutesOf=(rows:SmallGoal[])=>rows.reduce((n,r)=>n+(r.missed?.minutes??0),0);
const spentWaivers=(rows:SmallGoal[],week:string)=>rows.filter(r=>r.missed?.kind==='waived'&&r.missed.week===week).length;
/**
 * 두 단계로 정산한다. ① 마감이 지나면 놓침으로 적고 면제권을 정한다(같은 주의 첫 놓침에 자동 적용).
 * ② 마감한 날(04시 기준)이 지나 앱이 열린 날에 시간을 뺀다. 휴대폰은 오늘 숫자만 받으므로, 앱이 열린 날로 잡아야 반드시 전해진다.
 * 규칙이 지금 꺼져 있으면 기다리고, 끈 기간에 마감이 지난 약속은 시간과 면제권을 건드리지 않는다. 바뀐 것이 없으면 같은 객체.
 */
export function settleSmallGoals(data:RoutineData,now=Date.now()):RoutineData{
 const rows=readSmallGoals(data);
 if(!rows.length||ruleLiveOff('smallGoal'))return data;
 const today=routineDay(new Date(now)),at=new Date(now).toISOString(),current=new Map(rows.map(r=>[r.id,r])),changed=new Map<string,SmallGoal>();
 const put=(row:SmallGoal)=>{current.set(row.id,row);changed.set(row.id,row);};
 for(const row of rows.filter(r=>!r.doneAt&&!r.missed&&Date.parse(r.dueAt)<now).sort(byDue)){
  const due=Date.parse(row.dueAt),dueDay=routineDay(new Date(due)),week=weekStartOf(dueDay);
  if(ruleOffAt(data,'smallGoal',due)){put({...row,missed:{at,dueDay,kind:'free'}});continue;}
  put({...row,missed:spentWaivers([...current.values()],week)<P.waiversPerWeek?{at,dueDay,kind:'waived',week}:{at,dueDay,kind:'charged'}});
 }
 for(const row of [...current.values()].filter(r=>r.missed&&!r.missed.chargeDay&&today>r.missed.dueDay).sort(byDue)){
  const room=Math.max(0,P.dailyMissCapMinutes-minutesOf(chargedRows([...current.values()],today)));
  put({...row,missed:{...row.missed!,chargeDay:today,minutes:row.missed!.kind==='charged'?Math.min(P.missMinutes,room):0}});
 }
 return changed.size?replaceRows(data,changed):data;
}
/** 그날 빠지는 분의 줄. 벌점 계산과 하루 기록이 같은 값을 읽는다. */
export const smallGoalPenalties=(data:RoutineData,key:string)=>chargedRows(readSmallGoals(data),key).map(r=>({minutes:r.missed!.minutes??0,won:0}));
export const smallGoalPenaltyMinutes=(data:RoutineData,key:string)=>smallGoalPenalties(data,key).reduce((n,p)=>n+p.minutes,0);
export const waiversLeft=(data:RoutineData,today:string)=>Math.max(0,P.waiversPerWeek-spentWaivers(readSmallGoals(data),weekStartOf(today)));

export type SmallGoalStatus='soon'|'open'|'onTime'|'late'|'missed'|'waived'|'free';
export type SmallGoalTone='muted'|'warning'|'success'|'text'|'info';
export type SmallGoalView={row:SmallGoal;status:SmallGoalStatus;line:string;tone:SmallGoalTone;canComplete:boolean;hint?:string};
const pad=(n:number)=>String(n).padStart(2,'0');
const dateLabel=(at:string)=>{const d=new Date(at);return `${d.getMonth()+1}/${d.getDate()}`;};
const clockLabel=(at:string)=>{const d=new Date(at);return `${pad(d.getHours())}:${pad(d.getMinutes())}`;};
function leftLabel(ms:number){
 const minutes=Math.max(1,Math.ceil(ms/MIN)),days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60);
 const rest=minutes%60;
 return days?`${days}일${hours?` ${hours}시간`:''} 남음`:hours?`${hours}시간${rest?` ${rest}분`:''} 남음`:`${minutes}분 남음`;
}
const finishNote=(data:RoutineData,row:SmallGoal)=>ruleOffAt(data,'smallGoal',Date.parse(row.doneAt!))?'':tooEarly(row,Date.parse(row.doneAt!))?`만든 지 ${P.rewardMinAgeMinutes}분이 안 돼 시간 보상은 없어요`:'그날 보상 상한을 채웠어요';
function viewOf(data:RoutineData,row:SmallGoal,now:number):SmallGoalView{
 const left=Date.parse(row.dueAt)-now,miss=row.missed;
 if(row.doneAt&&Date.parse(row.doneAt)<=Date.parse(row.dueAt))return {row,status:'onTime',tone:'success',canComplete:false,line:row.rewardMinutes?`기한 안에 완료 · +${row.rewardMinutes}분`:['기한 안에 완료',finishNote(data,row)].filter(Boolean).join(' · ')};
 if(row.doneAt)return {row,status:'late',tone:'muted',canComplete:false,line:'늦게 완료 · 시간 보상은 없어요'};
 if(miss?.kind==='waived')return {row,status:'waived',tone:'info',canComplete:true,line:'면제권을 썼어요 · 시간은 그대로예요'};
 if(miss?.kind==='free')return {row,status:'free',tone:'info',canComplete:true,line:'놓침 · 규칙이 꺼져 있어 시간은 그대로예요'};
 if(miss||left<0){
  const charged=miss?.chargeDay,line=!charged?`놓침 · 내일 이후 앱을 열면 최대 ${P.missMinutes}분 줄어요`:miss?.minutes?`놓침 · ${miss.minutes}분 줄었어요`:'놓침 · 시간은 더 줄지 않았어요';
  return {row,status:'missed',tone:'text',canComplete:true,line};
 }
 // 완료는 되돌릴 수 없어서, 보상 없는 시간에는 누르기 전에 알린다.
 const hint=tooEarly(row,now)&&!ruleOffAt(data,'smallGoal',now)?{hint:`만든 지 ${P.rewardMinAgeMinutes}분이 지난 뒤 완료하면 +${P.rewardMinutes}분이에요`}:{};
 if(left<=P.soonMinutes*MIN)return {row,status:'soon',tone:'warning',canComplete:true,line:leftLabel(left),...hint};
 return {row,status:'open',tone:'muted',canComplete:true,line:`${leftLabel(left)} · ${dateLabel(row.dueAt)} ${clockLabel(row.dueAt)}`,...hint};
}
const ORDER:Record<SmallGoalStatus,number>={soon:0,open:1,missed:2,waived:2,free:2,late:2,onTime:3};
/** 화면 순서: 임박 → 진행 중 → 놓침·면제·늦은 완료 → 기한 내 완료. 지운 줄은 보이지 않는다. */
export function smallGoalViews(data:RoutineData,goalId:string,now=Date.now()):SmallGoalView[]{
 return readSmallGoals(data).filter(r=>r.goalId===goalId&&!r.deletedAt).map(r=>viewOf(data,r,now)).sort((a,b)=>ORDER[a.status]-ORDER[b.status]||byDue(a.row,b.row));
}
/** 마감 임박이 있으면 그 완료가 이 화면의 주요 행동이다. */
export const hasSoonSmallGoal=(data:RoutineData,goalId:string,now=Date.now())=>smallGoalViews(data,goalId,now).some(view=>view.status==='soon');
/** 직접 쓴 글에 일본어·한자가 있으면 낱말 단위 줄바꿈을 쓰지 않는다(공백이 없으면 줄이 안 바뀌어 넘친다). */
export const wrapsAsKorean=(text:string)=>!/[぀-ヿ㐀-鿿]/.test(text);
/** 끝낸 수 / 지우지 않은 전체. 면제는 끝낸 것에 넣지 않는다. */
export function smallGoalProgress(data:RoutineData,goalId:string){
 const rows=readSmallGoals(data).filter(r=>r.goalId===goalId&&!r.deletedAt);
 return {done:rows.filter(r=>r.doneAt).length,total:rows.length};
}
/** 마감 전인 작은 목표 수. 큰 목표를 지우기 전에 알린다. */
export const openSmallGoals=(data:RoutineData,goalId:string,now=Date.now())=>readSmallGoals(data).filter(r=>r.goalId===goalId&&!r.deletedAt&&!r.doneAt&&Date.parse(r.dueAt)>=now).length;
/** 목표 카드의 한 줄. 마감 전인 것이 없으면 null. */
export function goalDueLine(data:RoutineData,goalId:string,now=Date.now()):{text:string;soon:boolean}|null{
 const open=readSmallGoals(data).filter(r=>r.goalId===goalId&&!r.deletedAt&&!r.doneAt&&!r.missed&&Date.parse(r.dueAt)>=now).sort(byDue);
 if(!open.length)return null;
 const today=routineDay(new Date(now)),next=open[0],count=open.filter(r=>routineDay(new Date(r.dueAt))===today).length;
 return {text:count?`오늘 마감 ${count} · 다음 ${clockLabel(next.dueAt)} ${next.title}`:`다음 마감 ${dateLabel(next.dueAt)} ${clockLabel(next.dueAt)}`,soon:Date.parse(next.dueAt)-now<=P.soonMinutes*MIN};
}

export type SmallGoalNews={tone:'success'|'info';text:string};
/** 그날 하루 보여 줄 안내. 저장값에서 계산하므로 다음 날이면 사라진다. keep으로 어느 줄을 볼지 고른다. */
export function smallGoalNews(data:RoutineData,today:string,keep:(row:SmallGoal)=>boolean):SmallGoalNews[]{
 const rows=readSmallGoals(data).filter(keep),out:SmallGoalNews[]=[];
 const settled=rows.filter(r=>r.missed?.chargeDay===today).sort(byDue);
 if(settled.length){
  const when=settled.every(r=>r.missed!.dueDay===addDays(today,-1))?'어제':'지난번에',minutes=minutesOf(settled),waived=settled.filter(r=>r.missed!.kind==='waived').length;
  if(settled.length===1){
   const row=settled[0];
   out.push({tone:'info',text:waived?`${when} 놓친 '${row.title}'에 이번 주 면제권을 썼어요. 시간은 그대로예요`:minutes?`${when} '${row.title}' 마감을 놓쳐서 오늘 ${minutes}분이 줄었어요`:`${when} '${row.title}' 마감을 놓쳤어요. 시간은 더 줄지 않았어요`});
  }else out.push({tone:'info',text:`${when} ${settled.length}개를 놓쳤어요. `+(waived&&minutes?`${waived}개는 면제권이 막았고 오늘 ${minutes}분이 줄었어요`:waived?`${waived}개는 면제권이 막았어요. 시간은 그대로예요`:minutes?`오늘 ${minutes}분이 줄었어요`:'시간은 더 줄지 않았어요')});
 }
 const finished=rows.filter(r=>r.doneAt&&routineDay(new Date(r.doneAt))===today).sort((a,b)=>Date.parse(b.doneAt!)-Date.parse(a.doneAt!))[0];
 if(finished)out.push(Date.parse(finished.doneAt!)<=Date.parse(finished.dueAt)
  ?{tone:'success',text:finished.rewardMinutes?`기한 안에 끝냈어요. +${finished.rewardMinutes}분 받았어요`:['기한 안에 끝냈어요',finishNote(data,finished)].filter(Boolean).join('. ')}
  :{tone:'info',text:'끝냈어요. 마감이 지나 시간 보상은 없어요'});
 return out;
}
/** 폼에 넣을 날짜·시각 글자. */
export function dueParts(at:number|string){
 const d=new Date(at);
 return {date:`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,clock:`${pad(d.getHours())}:${pad(d.getMinutes())}`};
}
/** 추가 폼의 처음 값: 최소 여유에 30분을 더한 뒤 10분 단위로 올린 시각. 폼을 열어 둔 사이에 최소 여유 안으로 들어오지 않게 한다. */
export const defaultDue=(now=Date.now())=>dueParts(Math.ceil((now+(P.minLeadMinutes+30)*MIN)/(10*MIN))*10*MIN);
