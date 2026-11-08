import {routineDay,RoutineData} from './routineModel';

/**
 * 3줄 꺼내기 (BL-24, 대표님 결정 #22·#24·#25, 2026-11-08).
 * A: 공부를 마친 직후 "오늘 배운 것 3줄"을 노트 하나로 남긴다(화면·보상은 Felix).
 * B: 그 노트가 1·3·7·30일 뒤 질문으로 돌아온다. 몇 줄 떠올렸는지(0~3)를 스스로 고른다.
 *    3줄 → 다음 단계, 1~2줄 → 같은 단계를 같은 간격 뒤에, 0줄 → 1단계(1일 뒤). 늦게 풀어도 벌칙 없이 푼 날부터 센다.
 * 단어 카드·하루 기록·지갑·공부 기록은 건드리지 않는다. recallNotes만 읽고 쓴다.
 */
export type RecallStep=1|2|3|4;
export type RecallReview={at:string;day:string;step:RecallStep;recalled:0|1|2|3};
export type RecallNote={schema:'routine.recall.v1';id:string;createdAt:string;day:string;subject:string;sessionId?:string;lines:string[];step:RecallStep;due:string;reviews:RecallReview[];doneAt?:string};

/** 쓴 날부터 각 단계까지의 날 수. 단계 사이 간격은 1·2·4·23일. */
export const RECALL_LADDER_DAYS=[1,3,7,30] as const;
export const RECALL_DAILY_MAX=5;
export const RECALL_LINE_MAX=200;
export const RECALL_NOTE_LIMIT=5000;
const SUBJECT_MAX=100,REVIEW_LIMIT=50;
const DAY=/^\d{4}-\d{2}-\d{2}$/;

const realDay=(v:unknown):v is string=>typeof v==='string'&&DAY.test(v)&&new Date(`${v}T00:00:00Z`).toISOString().slice(0,10)===v;
const addDays=(day:string,n:number)=>{const d=new Date(`${day}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
/** 이 단계에 오기 전에 기다린 날 수(1단계 1일, 2단계 2일, 3단계 4일, 4단계 23일). */
const waitOf=(step:RecallStep)=>RECALL_LADDER_DAYS[step-1]-(step>1?RECALL_LADDER_DAYS[step-2]:0);
const isStep=(v:unknown):v is RecallStep=>v===1||v===2||v===3||v===4;

export function validateRecallNote(input:unknown):RecallNote{
 const v=input as RecallNote;
 if(!v||typeof v!=='object'||v.schema!=='routine.recall.v1'||typeof v.id!=='string'||!/^[\w:.-]{1,120}$/.test(v.id))throw new Error('꺼내기 노트 ID를 확인해 주세요.');
 if(!Number.isFinite(Date.parse(v.createdAt))||!realDay(v.day)||!realDay(v.due)||!isStep(v.step))throw new Error('꺼내기 노트 날짜·단계를 확인해 주세요.');
 if(typeof v.subject!=='string'||v.subject.length>SUBJECT_MAX||v.sessionId!==undefined&&(typeof v.sessionId!=='string'||v.sessionId.length>200))throw new Error('꺼내기 노트 과목을 확인해 주세요.');
 if(!Array.isArray(v.lines)||v.lines.length<1||v.lines.length>3||v.lines.some(l=>typeof l!=='string'||!l.trim()||l.length>RECALL_LINE_MAX))throw new Error('꺼내기 노트는 1~3줄이에요.');
 if(!Array.isArray(v.reviews)||v.reviews.length>REVIEW_LIMIT||v.reviews.some(r=>!r||!Number.isFinite(Date.parse(r.at))||!realDay(r.day)||!isStep(r.step)||![0,1,2,3].includes(r.recalled)))throw new Error('꺼내기 기록을 확인해 주세요.');
 if(v.doneAt!==undefined&&!Number.isFinite(Date.parse(v.doneAt)))throw new Error('꺼내기 노트 끝난 시각을 확인해 주세요.');
 return v;
}
/** 저장 기록 검사(safeLoad). 노트 하나씩 검사해서, 틀린 노트만 따로 보관되게 한다. */
export function validateRecallNotes(list:unknown):void{
 if(list===undefined)return;
 if(!Array.isArray(list)||list.length>RECALL_NOTE_LIMIT)throw new Error('꺼내기 노트 목록을 확인해 주세요.');
 list.forEach(validateRecallNote);
 if(new Set(list.map(n=>n.id)).size!==list.length)throw new Error('같은 꺼내기 노트가 두 번 있어요.');
}

const notes=(data:RoutineData)=>data.recallNotes??[];
const save=(data:RoutineData,list:RecallNote[]):RoutineData=>({...data,recallNotes:list});

/** A: 공부를 마친 뒤 3줄. 빈 줄은 빼고 1~3줄이어야 한다. 같은 id는 한 번만 저장한다. */
export function addRecallNote(data:RoutineData,input:{id:string;subject:string;sessionId?:string;lines:string[];now:Date}):RoutineData{
 if(notes(data).some(n=>n.id===input.id))return data;
 const lines=input.lines.map(l=>l.trim()).filter(Boolean),day=routineDay(input.now);
 if(!lines.length)throw new Error('배운 것을 한 줄 이상 써 주세요.');
 if(lines.length>3)throw new Error('3줄까지 쓸 수 있어요.');
 if(lines.some(l=>l.length>RECALL_LINE_MAX))throw new Error(`한 줄은 ${RECALL_LINE_MAX}자까지예요.`);
 if(notes(data).length>=RECALL_NOTE_LIMIT)throw new Error('꺼내기 노트가 너무 많아요.');
 const note:RecallNote={schema:'routine.recall.v1',id:input.id,createdAt:input.now.toISOString(),day,subject:input.subject.trim().slice(0,SUBJECT_MAX),...(input.sessionId?{sessionId:input.sessionId}:{}),lines,step:1,due:addDays(day,waitOf(1)),reviews:[]};
 return save(data,[...notes(data),validateRecallNote(note)]);
}

const answeredOn=(data:RoutineData,day:string)=>notes(data).reduce((n,note)=>n+note.reviews.filter(r=>r.day===day).length,0);

/** B: 오늘 물어볼 노트. 기한이 된 것 중 오래된 기한부터, 오늘 이미 푼 수를 빼고 하루 5개까지. */
export function recallDue(data:RoutineData,now:Date=new Date()):RecallNote[]{
 const day=routineDay(now),left=Math.max(0,RECALL_DAILY_MAX-answeredOn(data,day));
 return notes(data).filter(n=>!n.doneAt&&n.due<=day).sort((a,b)=>a.due.localeCompare(b.due)||a.createdAt.localeCompare(b.createdAt)).slice(0,left);
}
export function recallStats(data:RoutineData,now:Date=new Date()){
 const day=routineDay(now),answeredToday=answeredOn(data,day);
 return {due:recallDue(data,now).length,answeredToday,left:Math.max(0,RECALL_DAILY_MAX-answeredToday)};
}

/** B: 떠올린 줄 수를 반영한다. 오늘 물어볼 노트가 아니면(기한 전·끝남·없음·하루 5개 넘음) 그대로 둔다. */
export function gradeRecall(data:RoutineData,id:string,recalled:0|1|2|3,now:Date=new Date()):RoutineData{
 if(!recallDue(data,now).some(n=>n.id===id))return data;
 const day=routineDay(now);
 return save(data,notes(data).map(n=>{
  if(n.id!==id)return n;
  const reviews=[...n.reviews,{at:now.toISOString(),day,step:n.step,recalled}].slice(-REVIEW_LIMIT);
  // 다 떠올린 줄 수: 노트가 2줄이면 2줄을 떠올린 것도 "다"로 친다.
  const all=recalled>=n.lines.length;
  if(all&&n.step===4)return {...n,reviews,doneAt:now.toISOString()};
  const step:RecallStep=all?(n.step+1) as RecallStep:recalled===0?1:n.step;
  return {...n,reviews,step,due:addDays(day,waitOf(step))};
 }));
}

/** B 질문 문구. 과목과 날짜만 보여 주고 3줄은 가린다. */
export function recallPrompt(note:RecallNote):string{
 const [,m,d]=note.day.split('-').map(Number),subject=note.subject.trim();
 return `${m}/${d} ${subject?subject+' ':''}공부, 배운 것 ${note.lines.length}가지를 안 보고 떠올려 보세요.`;
}
/** 학습 홈 한 줄(결정 #25: 홈 맨 위 카드에는 띄우지 않는다). 물어볼 것이 없으면 null. */
export function recallHomeLine(data:RoutineData,now:Date=new Date()):string|null{
 const n=recallDue(data,now).length;return n?`다시 꺼내기 ${n}개`:null;
}
