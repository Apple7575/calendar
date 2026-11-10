import type {RoutineData} from './routineModel';
import {routineDay} from './routineModel';
import {normalizeHandwriting} from './handwriting';

/**
 * BL-96 (#43) 다음 날 아침 1분 회상. 어제 필기 영수증의 글(handwritingReceipts[].lines)로 질문 3개를 만든다.
 * 이 파일은 기기 안 계산만 한다: 돈·스크린타임·지갑·영수증은 읽기만 하고 바꾸지 않는다.
 * AI 질문은 기본 꺼짐(MORNING_RECALL_AI_DEFAULT=false, 비용 승인 전). 꺼져 있으면 아래 localRecallQuestions(AI 없음, 비용 0)만 쓴다.
 */
export const MORNING_RECALL_AI_DEFAULT=false;
export const MORNING_RECALL_QUESTIONS=3;
/** handwriting-study 서버 검사와 같은 상한(validateHandwritingAnalysis). */
export const MORNING_RECALL_CHARS_MAX=16000;
export type RecallQuestion={q:string;answer:string;lineIndex:number};
export type MorningRecallInput={day:string;subject:string;lines:string[]};

const addDays=(day:string,n:number)=>{const d=new Date(`${day}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};

/** 어제(루틴 날 기준) 읽힌 필기 줄. 사진이 다시 읽혀야 하는 영수증(lines 없음)·빈 줄은 뺀다. 상한을 넘으면 앞에서부터 자른다. 없으면 null. */
export function morningRecallInput(data:Pick<RoutineData,'handwritingReceipts'>,now:Date=new Date(),subject?:string):MorningRecallInput|null{
 const yesterday=addDays(routineDay(now),-1);
 const rows=(data.handwritingReceipts??[]).filter(r=>r.day===yesterday&&(!subject||r.subject===subject));
 if(!rows.length)return null;
 const pick=subject??rows[rows.length-1].subject;
 const lines:string[]=[];
 let total=0;
 for(const r of rows.filter(r=>r.subject===pick))for(const raw of Array.isArray(r.lines)?r.lines:[]){
  const line=typeof raw==='string'?raw.trim():'';
  if(!line||total+line.length>MORNING_RECALL_CHARS_MAX)continue;
  lines.push(line);total+=line.length;
 }
 return lines.length?{day:yesterday,subject:pick,lines}:null;
}

/**
 * 서버(또는 로컬)가 준 질문을 믿기 전에 검사. 질문 3개, 답은 근거 줄(lineIndex)에 실제로 들어 있어야 하고(새 사실 금지),
 * 질문에 원문 줄을 통째로 싣지 않는다. 하나라도 틀리면 통째로 버린다(일부만 쓰면 3개가 안 됨).
 */
export function validateRecallQuestions(input:unknown,lines:string[]):RecallQuestion[]{
 const bad=()=>new Error('회상 질문을 확인하지 못했어요.');
 const list=(input as {questions?:unknown})?.questions;
 if(!Array.isArray(list)||list.length!==MORNING_RECALL_QUESTIONS)throw bad();
 return list.map(item=>{
  const v=item as RecallQuestion;
  if(!v||typeof v.q!=='string'||typeof v.answer!=='string'||!Number.isSafeInteger(v.lineIndex))throw bad();
  const q=v.q.trim(),answer=v.answer.trim();
  if(!q||!answer||q.length>200||answer.length>200||v.lineIndex<0||v.lineIndex>=lines.length)throw bad();
  const src=normalizeHandwriting(lines[v.lineIndex]),ans=normalizeHandwriting(answer);
  if(!ans||!src.includes(ans))throw bad();
  if(normalizeHandwriting(q).includes(src)&&src.length>20)throw bad();
  return {q,answer,lineIndex:v.lineIndex};
 });
}

/**
 * 빈칸으로 삼을 낱말들. 공백으로 나누되, 일본어·중국어처럼 공백이 없는 글(한자·가나가 든 덩어리)은 글자 종류가 바뀌는 곳에서 더 나눈다.
 * 가나(히라가나) 덩어리는 조사·어미라서 뺀다. 한글·영어는 예전 그대로.
 */
const CJK=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const RUNS=/[\p{Script=Han}]+|[\p{Script=Katakana}ー]+|[\p{Script=Hiragana}]+|[^\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}ー]+/gu;
const trimEdge=(w:string)=>w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,'');
export function recallWords(line:string):string[]{
 const out:string[]=[];
 for(const chunk of line.split(/\s+/)){
  if(!CJK.test(chunk)){out.push(trimEdge(chunk));continue;}
  for(const run of chunk.match(RUNS)??[]){
   if(/^[\p{Script=Hiragana}]+$/u.test(run))continue;
   out.push(trimEdge(run));
  }
 }
 return out.filter(w=>Array.from(w).length>=2);
}

/** AI 없이(비용 0) 만드는 빈칸 문제. 가장 긴 낱말을 가리고(줄 안의 같은 글자는 모두), 줄이 겹치지 않게 앞쪽에서 고르게 3개를 뽑는다. 줄이 3개보다 적으면 있는 만큼. */
export function localRecallQuestions(lines:string[]):RecallQuestion[]{
 const cands:RecallQuestion[]=[];
 lines.forEach((line,lineIndex)=>{
  const words=recallWords(line);
  if(words.length<2)return;
  const word=words.reduce((a,b)=>Array.from(b).length>Array.from(a).length?b:a);
  cands.push({q:line.split(word).join('＿＿＿＿'),answer:word,lineIndex});
 });
 if(cands.length<=MORNING_RECALL_QUESTIONS)return cands;
 const step=cands.length/MORNING_RECALL_QUESTIONS;
 return Array.from({length:MORNING_RECALL_QUESTIONS},(_,i)=>cands[Math.floor(i*step)]);
}

/** 오늘 보여 줄 질문: AI 결과가 있고 검사를 통과하면 그것, 아니면 로컬 질문. AI 호출은 여기서 하지 않는다. */
export function morningRecallQuestions(input:MorningRecallInput,ai?:unknown):RecallQuestion[]{
 if(ai!==undefined){try{return validateRecallQuestions(ai,input.lines);}catch{/* 로컬로 */}}
 return localRecallQuestions(input.lines);
}
