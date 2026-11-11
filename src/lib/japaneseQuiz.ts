import raw from '../../assets/japanese-quiz/q-01.json';
import n2 from '../../assets/japanese-quiz/n2-100.json';
import {routineDay,type RoutineData} from './routineModel';

/**
 * 일본어 문장 보고 문제 풀기 (BL-67, 설계 Vera·확인 Felix, 문제 Haruka 2026-11-08).
 * - 문장은 Haruka가 새로 쓴 것만 쓴다. N3 덱 예문(교재에서 왔을 수 있음)은 쓰지 않는다(테스트로 막음).
 * - 한 번에 5문제. 고르는 순서: 이미 본 단어(카드 reps>0) 먼저 → 그 안에서 지난번 틀림 → 안 풂 → 맞힘(오래된 것부터).
 *   오늘 이미 푼 문제는 오늘 다시 내지 않는다(4시 경계). 아직 못 본 단어 문제는 뒤로.
 * - 틀려도 정답을 보여 주고 넘어간다(다시 풀기 반복 없음). 보상 없음(대표님 결정 전).
 * - japaneseQuizAnswers(맨 위 목록, 최근 500개)만 쓴다. 단어 카드·FSRS·단어 보상과 섞지 않는다.
 */
export type QuizQuestion={id:string;type:'meaning'|'blank';level?:'N2'|'N3';wordId:string;word:string;sentence:string;target:string;meaning:string;choices:string[];answer:string;reading:string;note?:string};
export type QuizAnswer={id:string;day:string;at:string;picked:string;correct:boolean};
export const QUIZ_QUESTIONS:QuizQuestion[]=[...(raw as {questions:QuizQuestion[]}).questions,...(n2 as {questions:QuizQuestion[]}).questions];
export const QUIZ_SIZE=5;
const KEEP=500;
const byId=new Map(QUIZ_QUESTIONS.map(q=>[q.id,q]));

/** 저장 기록 검사(safeLoad). 답 하나씩 검사해서, 틀린 줄만 따로 보관되게 한다. */
export function validateQuizAnswers(list:unknown):void{
 if(list===undefined)return;
 if(!Array.isArray(list)||list.length>KEEP)throw new Error('문장 문제 기록을 확인해 주세요.');
 for(const a of list as QuizAnswer[])if(!a||typeof a.id!=='string'||typeof a.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(a.day)||!Number.isFinite(Date.parse(a.at))||typeof a.picked!=='string'||typeof a.correct!=='boolean')throw new Error('문장 문제 기록 한 줄을 확인해 주세요.');
}

const answers=(data:RoutineData):QuizAnswer[]=>Array.isArray(data.japaneseQuizAnswers)?data.japaneseQuizAnswers:[];

/** 5문제를 고른다. */
export function pickQuiz(data:RoutineData,now:Date=new Date(),size=QUIZ_SIZE,level?:'N2'|'N3'):QuizQuestion[]{
 const today=routineDay(now),seenWords=new Set(data.words.filter(w=>w.fields&&w.kind!=='sentence'&&w.card.reps>0).map(w=>w.fields!.ID));
 const last=new Map<string,QuizAnswer>();for(const a of answers(data))last.set(a.id,a);
 const rank=(q:QuizQuestion)=>{const a=last.get(q.id),state=!a?1:a.correct?2:0;return (seenWords.has(q.wordId)?0:3)+state;};
 return QUIZ_QUESTIONS.filter(q=>(!level||(q.level??'N3')===level)&&last.get(q.id)?.day!==today)
  .map((q,i)=>({q,i,r:rank(q),t:last.get(q.id)?.at??''}))
  .sort((a,b)=>a.r-b.r||a.t.localeCompare(b.t)||a.i-b.i)
  .slice(0,size).map(x=>x.q);
}
/** 관문 한 문제(Sophie #40, Ian이 붙임). 고르는 규칙은 같다. */
export const pickOneQuestion=(data:RoutineData,now:Date=new Date()):QuizQuestion|undefined=>pickQuiz(data,now,1)[0];

/** 고른 답을 남긴다. 모르는 문제면 그대로 둔다. */
export function recordQuizAnswer(data:RoutineData,id:string,picked:string,now:Date=new Date()):RoutineData{
 const q=byId.get(id);if(!q)return data;
 const row:QuizAnswer={id,day:routineDay(now),at:now.toISOString(),picked,correct:picked===q.answer};
 return {...data,japaneseQuizAnswers:[...answers(data),row].slice(-KEEP)};
}
/** 답한 뒤 보기의 표시: 체크는 진짜 정답에만, 틀리게 고른 보기는 '내가 고른 답'으로만 알린다(Haruka 발견). */
export function quizChoiceState(choice:string,answer:string,picked:string|null){
 return {isAnswer:picked!==null&&choice===answer,wrongPick:picked!==null&&choice===picked&&choice!==answer};
}
export function quizToday(data:RoutineData,now:Date=new Date()){
 const today=routineDay(now),rows=answers(data).filter(a=>a.day===today);
 return {answered:rows.length,correct:rows.filter(a=>a.correct).length};
}

/**
 * 화면에 그릴 문장 조각. mark=true인 조각을 색으로 표시한다.
 * 뜻 문제: target에 밑줄. 빈칸 문제: 답하기 전에는 （　　） 그대로, 답한 뒤에는 정답을 넣은 문장(정답에 색, Haruka 제안).
 */
export function sentenceParts(q:QuizQuestion,answered:boolean):{text:string;mark?:true}[]{
 const hole='（　　）',key=q.type==='blank'?hole:q.target,i=q.sentence.indexOf(key);
 if(i<0||(q.type==='blank'&&!answered))return [{text:q.sentence}];
 const parts:{text:string;mark?:true}[]=[{text:q.sentence.slice(0,i)},{text:q.target,mark:true},{text:q.sentence.slice(i+key.length)}];
 return parts.filter(p=>p.text);
}
