import {addRecallNote,gradeRecall} from './recall';
import {getDay,routineDay,withDay,type Day,type RoutineData} from './routineModel';
import {studyReservations} from './studyReservation';

/**
 * 3줄 꺼내기 A 화면과 보상 (BL-24 A, 대표님 결정 #22·#23, Felix 흐름 felix-flow.md).
 * - 열리는 때: 공부를 마친 직후(예약 질문 전), 실제 집중 2분 이상, 마친 뒤 10분 안, 하루 3번까지. 건너뛸 수 있다.
 * - A: 3줄을 다 쓰면(한 줄 8자 이상, 서로 다름) +2분, 하루 3번. 1~2줄도 노트로는 남긴다(보상 없음).
 * - B: 다시 떠올리기에 답하면 +1분, 하루 5개(gradeRecall이 하루 5개를 지킨다).
 * - Day.bonus.recall(분)과 Day.recallPaid만 쓴다. 필기·벌점·돈·단어 보상 계산은 그대로다.
 * - 주의: routineModel과 서로 가져온다(earned()가 recallBonus를 쓴다). 이 파일 맨 위(모듈 수준)에서 routineModel 값을 쓰지 말 것(Felix 리뷰).
 * - 화면을 연 채 10분이 지나도 저장하면 보상을 준다(쓰는 중이므로, Grace 리뷰 b).
 */
export const RECALL_REWARD={writeMinutes:2,writesPerDay:3,answerMinutes:1,answersPerDay:5,minFocusSeconds:120,windowMs:10*60000,minLine:8} as const;
export type RecallPaid={notes:string[];asks:string[]};
const SKIP_KEEP=300;

/** 지갑에 들어가는 분. day.bonus.recall을 직접 읽는다(timeWalletRows 테스트가 earned()가 읽는 칸을 소스에서 찾는다). */
/** 하루에 받을 수 있는 최대(3×2 + 5×1). 깨진 값(문자·음수·소수)은 0, 너무 크면 이 값으로 읽는다(Felix 리뷰 1). */
export const RECALL_DAY_MAX=RECALL_REWARD.writeMinutes*RECALL_REWARD.writesPerDay+RECALL_REWARD.answerMinutes*RECALL_REWARD.answersPerDay;
export const recallBonus=(day:Day|undefined)=>{const v:unknown=day?.bonus?.recall;return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?Math.min(v,RECALL_DAY_MAX):0;};
const paidOf=(day:Day):RecallPaid=>({notes:Array.isArray(day.recallPaid?.notes)?day.recallPaid!.notes:[],asks:Array.isArray(day.recallPaid?.asks)?day.recallPaid!.asks:[]});
const noteId=(askId:string)=>'recall-'+askId;

/** 저장 기록 검사. 모양이 틀리면 그 날의 이 칸만 따로 보관된다. */
export function validateRecallPaid(v:unknown):void{
 if(v===undefined)return;
 const p=v as RecallPaid;
 if(!p||typeof p!=='object'||!Array.isArray(p.notes)||!Array.isArray(p.asks)||[...p.notes,...p.asks].some(x=>typeof x!=='string')||p.notes.length>100||p.asks.length>100)throw new Error('꺼내기 보상 기록을 확인해 주세요.');
}
export function validateRecallSkips(v:unknown):void{
 if(v===undefined)return;
 if(!Array.isArray(v)||v.length>SKIP_KEEP||v.some(x=>typeof x!=='string'))throw new Error('꺼내기 건너뛴 기록을 확인해 주세요.');
}

/** 지금 3줄 화면을 열지. 마지막 예약 질문(공부를 마친 표시)과 그 공부 기록으로 판단한다. */
export function recallWriteAsk(data:RoutineData,now=Date.now()):{askId:string;subject:string;sessionId:string}|null{
 const ask=studyReservations(data).at(-1);
 if(!ask||ask.choice!==undefined||ask.closedAt!==undefined||now<ask.askedAt||now-ask.askedAt>RECALL_REWARD.windowMs)return null;
 if(data.bookTimer&&data.bookTimer.phase!=='idle')return null;
 if((data.recallSkips??[]).includes(ask.id)||(data.recallNotes??[]).some(n=>n.id===noteId(ask.id)))return null;
 // 이번 공부 = 바로 전에 마친 때 뒤로 끝난 같은 과목의 run 전부(휴식 뒤 짧은 run도 합친다, Felix 리뷰 2).
 const rows=studyReservations(data),since=rows.length>1?rows[rows.length-2].askedAt:-Infinity;
 const runs=(data.bookSessions??[]).filter(s=>s.subject.trim()===ask.subject.trim()&&Date.parse(s.completedAt)>since&&Date.parse(s.completedAt)<=ask.askedAt);
 const session=runs.at(-1);
 if(!session)return null;
 const ended=Date.parse(session.completedAt),focus=runs.reduce((n,s)=>n+(Number.isFinite(s.seconds)?s.seconds:0),0);
 if(focus<RECALL_REWARD.minFocusSeconds||!Number.isFinite(ended)||now-ended>RECALL_REWARD.windowMs)return null;
 const today=routineDay(new Date(now)),written=(data.recallNotes??[]).filter(n=>n.day===today).length;
 if(written>=RECALL_REWARD.writesPerDay)return null;
 return {askId:ask.id,subject:ask.subject.trim(),sessionId:session.id};
}

/** 오늘은 건너뛰기. 같은 공부에는 다시 열지 않는다(건너뛴 비율만 잰다). */
export function skipRecallWrite(data:RoutineData,askId:string,_now=new Date()):RoutineData{
 const skips=data.recallSkips??[];
 if(skips.includes(askId))return data;
 return {...data,recallSkips:[...skips,askId].slice(-SKIP_KEEP)};
}

const fullLines=(lines:string[])=>{
 const clean=lines.map(l=>l.trim()).filter(Boolean);
 return clean.length===3&&clean.every(l=>[...l].length>=RECALL_REWARD.minLine)&&new Set(clean).size===3;
};

/** A: 3줄을 노트로 남기고, 다 채웠으면 +2분(하루 3번, 노트 하나에 한 번). */
export function writeRecall(data:RoutineData,input:{askId:string;lines:string[];now:Date}):RoutineData{
 const ask=studyReservations(data).find(r=>r.id===input.askId);
 if(!ask)return data;
 const session=[...(data.bookSessions??[])].reverse().find(s=>s.subject.trim()===ask.subject.trim());
 const id=noteId(input.askId),next=addRecallNote(data,{id,subject:ask.subject,sessionId:session?.id,lines:input.lines,now:input.now});
 if(next===data||!fullLines(input.lines))return next;
 const key=routineDay(input.now),paid=paidOf(getDay(next,key));
 if(paid.notes.includes(id)||paid.notes.length>=RECALL_REWARD.writesPerDay)return next;
 return withDay(next,key,d=>({...d,bonus:{...d.bonus,recall:recallBonus(d)+RECALL_REWARD.writeMinutes},recallPaid:{...paid,notes:[...paid.notes,id]}}));
}

/** B: 다시 떠올리기에 답하고 +1분(하루 5개, 질문 하나에 하루 한 번). 답이 반영되지 않으면 그대로 둔다. */
export function answerRecall(data:RoutineData,id:string,recalled:0|1|2|3,now=new Date()):RoutineData{
 const next=gradeRecall(data,id,recalled,now);
 if(next===data)return data;
 const key=routineDay(now),ask=`${id}:${key}`,paid=paidOf(getDay(next,key));
 if(paid.asks.includes(ask)||paid.asks.length>=RECALL_REWARD.answersPerDay)return next;
 return withDay(next,key,d=>({...d,bonus:{...d.bonus,recall:recallBonus(d)+RECALL_REWARD.answerMinutes},recallPaid:{...paid,asks:[...paid.asks,ask]}}));
}
