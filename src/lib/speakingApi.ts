import {supabase} from './supabase';
import {claimSpeakingCall,returnSpeakingCall} from './speakingCalls';
import type {SpeakingFeedback,SpeakingVerdict} from './speaking';
import {V2_MAX} from '../../supabase/functions/_shared/speakingFeedback';
import type {SpeakingLanguage} from './speakingTopics';
import {SPEAK_MAX,UNKNOWN_MODE_MESSAGE} from '../../supabase/functions/_shared/speakingSpeech';
import {QUESTIONS_MAX,QUESTIONS_MIN_SOURCE,QUESTIONS_SOURCE_MAX,isQuestionCount,type QuestionCount} from '../../supabase/functions/_shared/speakingQuestions';

export class SpeakingLimitError extends Error{constructor(){super('오늘 AI 답변 100회를 모두 썼어요. 말한 내용은 남아 있고, 내일 이어서 받을 수 있어요.')}}
/** Failed before the model could answer: no cost, so the day's count goes back. */
const neverReachedAi=(status?:number)=>!status||status===401||status===404||status===503;
async function call(day:string,body:Record<string,unknown>){
 if(!await claimSpeakingCall(day))throw new SpeakingLimitError();
 try{
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user)throw Object.assign(new Error('계정에 다시 로그인해 주세요. 말한 내용은 남아 있어요.'),{refund:true});
  const {data,error}=await supabase.functions.invoke('speaking-coach',{body});
  if(error){
   const status:number|undefined=error.context?.status;let message='AI 답변을 받지 못했어요. 말한 내용은 남아 있으니 다시 시도해 주세요.';
   try{const detail=await error.context?.json();if(typeof detail?.message==='string')message=detail.message}catch{}
   throw Object.assign(new Error(message),{refund:neverReachedAi(status),status});
  }
  return data;
 }catch(e){if((e as {refund?:boolean}).refund!==false)returnSpeakingCall(day);throw e}
}
const fine=(v:unknown,max:number)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const badShape=()=>Object.assign(new Error('AI 답변 형식이 맞지 않아요. 말한 내용은 남아 있으니 다시 시도해 주세요.'),{refund:false});
/**
 * BL-44: Korean lines under Japanese feedback. Taken only for a Japanese topic and only when each is a fine string,
 * so an app newer than the server (no lines yet) and a broken line both still show the feedback, just without that line.
 */
const koLines=(d:any,style:SpeakingCoachStyle)=>{
 if(style.language!=='ja-JP')return {};
 const out:Pick<SpeakingFeedback,'goodKo'|'missedKo'|'followUpKo'>={};
 if(fine(d?.goodKo,200))out.goodKo=d.goodKo;
 if(fine(d?.missedKo,200))out.missedKo=d.missedKo;
 if(fine(d?.followUpKo,150))out.followUpKo=d.followUpKo;
 return out;
};
export type SpeakingCoachStyle={language?:SpeakingLanguage;coach?:'reflect'};
export type SpeakingScores={content:number;structure:number;delivery:number};
export type SpeakingCoachResult={feedback:SpeakingFeedback;verdict:SpeakingVerdict;improved?:string;improvedKo?:string;scores?:SpeakingScores;progress?:string};
const score=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=5;
/** v2 fields (build 67+). Each is taken only when it is well formed, so an older server or one bad field still shows the feedback. */
export function v2Fields(d:any,style:SpeakingCoachStyle,sentPrevious=false):Pick<SpeakingCoachResult,'improved'|'improvedKo'|'scores'|'progress'>{
 const out:Pick<SpeakingCoachResult,'improved'|'improvedKo'|'scores'|'progress'>={};
 if(fine(d?.improved,1200))out.improved=d.improved;
 if(style.language==='ja-JP'&&fine(d?.improvedKo,300))out.improvedKo=d.improvedKo;
 const s=d?.scores;if(s&&score(s.content)&&score(s.structure)&&score(s.delivery))out.scores={content:s.content,structure:s.structure,delivery:s.delivery};
 if(sentPrevious&&fine(d?.progress,150))out.progress=d.progress;
 return out;
}
/** The server counts string length (UTF-16 units), so previous is cut by units, never ending on half a surrogate pair. */
export function clipPrevious(text:string):string{
 let t=text.slice(0,V2_MAX.previous);const c=t.charCodeAt(t.length-1);
 if(c>=0xD800&&c<=0xDBFF)t=t.slice(0,-1);
 return t;
}
/** previous: the last attempt's improved answer (see clipPrevious), sent only when there is one. */
export async function coachSpeakingAnswer(day:string,question:string,answer:string,style:SpeakingCoachStyle={},previous?:string):Promise<SpeakingCoachResult>{
 const prev=typeof previous==='string'&&previous.trim()?clipPrevious(previous):undefined;
 const d=await call(day,{mode:'feedback',question,answer,...style,v:2,...(prev?{previous:prev}:{})});
 if(!fine(d?.good,400)||!fine(d?.missed,400)||!fine(d?.followUp,150)||typeof d?.relevant!=='boolean'||typeof d?.repetitive!=='boolean')throw badShape();
 return {feedback:{good:d.good,missed:d.missed,followUp:d.followUp,...koLines(d,style)},verdict:{relevant:d.relevant,repetitive:d.repetitive},...v2Fields(d,style,!!prev)};
}
/** A fixed model answer for one question (asked once per question; counts as one AI call). modelKo only for Japanese. */
export async function askModelAnswer(day:string,question:string,style:SpeakingCoachStyle={}):Promise<{model:string;modelKo?:string}>{
 const d=await call(day,{mode:'model',question,...style});
 if(!fine(d?.model,1500))throw badShape();
 return {model:d.model,...(style.language==='ja-JP'&&fine(d?.modelKo,300)?{modelKo:d.modelKo}:{})};
}
export async function checkSpeakingFollowUp(day:string,question:string,answer:string,followUp:string,followUpAnswer:string,style:SpeakingCoachStyle={}):Promise<SpeakingVerdict>{
 const d=await call(day,{mode:'followup',question,answer,followUp,followUpAnswer,...style});
 if(typeof d?.relevant!=='boolean'||typeof d?.repetitive!=='boolean')throw badShape();
 return {relevant:d.relevant,repetitive:d.repetitive};
}
/** For a topic with no fixed questions. */
export async function askSpeakingQuestion(day:string,topic:string,brief?:string,avoid?:string):Promise<string>{
 const d=await call(day,{mode:'question',topic,brief,avoid});
 if(!fine(d?.question,300))throw badShape();
 return d.question;
}
/** 서버가 아직 mode:'questions'를 모를 때(옛 버전). 다른 기능에는 영향이 없다. */
export const QUESTIONS_NOT_READY='링크로 질문 만들기는 아직 준비 중이에요. 질문 직접 입력은 지금 쓸 수 있어요.';
/** 보내는 원문: 배움 링크와 같은 상한, 길면 앞 3/4와 끝 1/4을 남긴다. */
export function clipQuestionSource(text:string,limit=QUESTIONS_SOURCE_MAX):string{
 const clean=text.trim();
 if(clean.length<=limit)return clean;
 const head=Math.floor(limit*0.75),tail=limit-head-3;
 return `${clean.slice(0,head)}\n…\n${clean.slice(clean.length-tail)}`;
}
/**
 * 11/15 링크로 질문 만들기: 기기에서 확보한 원문(유튜브 자막·붙여 넣은 글)으로 질문 3|5|10개와 짧은 묶음 제목을 받는다. AI 호출 1회.
 * 옛 서버는 모르는 모드(400 '요청을 확인해 주세요.')나 긴 본문(413)을 AI 전에 거절하므로, 그때는 횟수를 돌려주고 "준비 중" 안내를 낸다.
 */
export async function askLinkQuestions(day:string,input:{source:string;count:QuestionCount;language?:SpeakingLanguage;title?:string}):Promise<{title:string;questions:string[]}>{
 const source=clipQuestionSource(input.source);
 if(source.length<QUESTIONS_MIN_SOURCE)throw new Error('내용이 너무 짧아요. 글을 조금 더 붙여 넣어 주세요.');
 if(!isQuestionCount(input.count))throw new Error('질문 개수를 골라 주세요.');
 const title=input.title?.trim().slice(0,QUESTIONS_MAX.sourceTitle);
 let d:any;
 try{d=await call(day,{mode:'questions',source,count:input.count,...(input.language?{language:input.language}:{}),...(title?{title}:{})})}
 catch(e){
  const status=(e as {status?:number}).status;
  if(status===413||(status===400&&(e as Error).message==='요청을 확인해 주세요.')){returnSpeakingCall(day);throw Object.assign(new Error(QUESTIONS_NOT_READY),{notReady:true})}
  throw e;
 }
 if(!fine(d?.title,QUESTIONS_MAX.title)||!Array.isArray(d?.questions)||d.questions.length!==input.count||!d.questions.every((q:unknown)=>fine(q,QUESTIONS_MAX.question)))throw badShape();
 return {title:d.title.trim(),questions:d.questions.map((q:string)=>q.trim())};
}
/** 11/16 질문 읽어 주기: 질문 글이 이보다 길면 서버에 보내지 않는다(서버 SPEAK_MAX와 같은 값). */
export const QUESTION_SPEECH_MAX=SPEAK_MAX;
/** 옛 서버(모르는 모드 400)를 한 번 만나면 앱을 다시 켤 때까지 묻지 않는다. */
let speechUnsupported=false;
/**
 * 11/16 질문 읽어 주기: 질문 글만 보내고(목소리는 보내지 않는다) mp3 base64를 받는다. 하루 AI 답변 횟수는 쓰지 않는다.
 * 실패(오프라인·로그인 필요·서버 오류·옛 서버)는 모두 null: 소리만 없고 말하기는 그대로 된다.
 */
export async function askQuestionSpeech(text:string,language:SpeakingLanguage='ko-KR'):Promise<string|null>{
 const t=text.trim();if(!t||t.length>QUESTION_SPEECH_MAX||speechUnsupported)return null;
 try{
  const {data,error}=await supabase.functions.invoke('speaking-coach',{body:{mode:'speak',text:t,language}});
  if(error){
   if(error.context?.status===400){try{const d=await error.context?.json();if(d?.message===UNKNOWN_MODE_MESSAGE)speechUnsupported=true}catch{}}
   return null;
  }
  return typeof data?.audio==='string'&&data.audio.length>100?data.audio:null;
 }catch{return null}
}
