import {supabase} from './supabase';
import {claimSpeakingCall,returnSpeakingCall} from './speakingCalls';
import type {SpeakingFeedback,SpeakingVerdict} from './speaking';
import {V2_MAX} from '../../supabase/functions/_shared/speakingFeedback';
import type {SpeakingLanguage} from './speakingTopics';
import {SPEAK_MAX,UNKNOWN_MODE_MESSAGE} from '../../supabase/functions/_shared/speakingSpeech';
import {QUESTIONS_MAX,QUESTIONS_MIN_SOURCE,QUESTIONS_SOURCE_MAX,SOURCE_SUMMARY_MAX,cleanFactCheck,isQuestionCount,validSourceContext,type QuestionCount,type SourceContext} from '../../supabase/functions/_shared/speakingQuestions';
import {cleanDigest,DIGEST_MIN_SOURCE,DIGEST_SOURCE_MAX,DIGEST_SOURCE_TITLE_MAX,type LinkDigest} from '../../supabase/functions/_shared/speakingDigest';
import {linkSourceFor} from './speakingLinkSets';
import {clipScope,guideKeyForTopic,INTERVIEWER_ASK_MAX,isGuideKey,validStructureCheck,type GuideKey,type SpeakingScope,type StructureCheckItem} from '../../supabase/functions/_shared/speakingGuides';
import {cleanRuby,type RubySeg} from '../../supabase/functions/_shared/speakingRuby';
import {cleanParts,cleanProjects,type ArchiveModelPart} from './speakingArchive';
import {recordSpeakingAi} from './speakingAiStatus';
import {cleanTranscript,finishScript,SCRIPT_MAX,type PolishedScript,type TranscriptSegment} from '../../supabase/functions/_shared/creatorScript';

export class SpeakingLimitError extends Error{constructor(){super('오늘 AI 답변 100회를 모두 썼어요. 말한 내용은 남아 있고, 내일 이어서 받을 수 있어요.')}}
/** Failed before the model could answer: no cost, so the day's count goes back. */
const neverReachedAi=(status?:number)=>!status||status===401||status===404||status===503;
async function call(day:string,body:Record<string,unknown>){
 const mode=typeof body.mode==='string'?body.mode:undefined;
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
  recordSpeakingAi({ok:true,mode});
  return data;
 }catch(e){
  // 11/19 #QW5ZK: 실패한 호출은 글과 상태 코드를 이 폰에 남긴다(⋯ 메뉴 · 말하기 설정의 "AI 연결 상태").
  recordSpeakingAi({ok:false,mode,message:e instanceof Error?e.message:undefined,status:(e as {status?:number}).status});
  if((e as {refund?:boolean}).refund!==false)returnSpeakingCall(day);throw e;
 }
}
const fine=(v:unknown,max:number)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
/** 받은 답의 모양이 틀리면 그것도 연결 실패로 적는다(앞서 적은 성공을 덮는다). */
const badShape=()=>{const e=Object.assign(new Error('AI 답변 형식이 맞지 않아요. 말한 내용은 남아 있으니 다시 시도해 주세요.'),{refund:false});recordSpeakingAi({ok:false,message:e.message});return e};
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
/**
 * How to coach. 11/16 (all optional, an old server ignores them):
 * - topicId: the topic (or 'today-story@ja-JP' variant) whose answer guide shapes the model answer and the coach's structure check.
 *   Send it for every topic, including 기타·packs·link questions (the server then picks exec/tech/prep and returns guideKey).
 * - guide: for 기타/packs, the guideKey already returned for this question, so the model answer and the coach use the same guide.
 * - ruby: Japanese only; furigana is asked for unless ruby is false (the level setting only changes what is shown, so keep asking).
 */
export type SpeakingCoachStyle={language?:SpeakingLanguage;coach?:'reflect';topicId?:string;guide?:GuideKey;ruby?:boolean};
export type SpeakingScores={content:number;structure:number;delivery:number};
export type SpeakingCoachResult={feedback:SpeakingFeedback;verdict:SpeakingVerdict;improved?:string;improvedKo?:string;scores?:SpeakingScores;progress?:string;
 /** 11/16, only from a new server and only when topicId was sent. structureCheck: one per guide part, in order. */
 guideKey?:GuideKey;structureCheck?:StructureCheckItem[];interviewerAsk?:string;
 /** 11/16 Japanese furigana. improvedRuby joins to improved, answerRuby to the answer text that was sent. */
 improvedRuby?:RubySeg[];answerRuby?:RubySeg[];
 /** 11/19 링크 질문만(원문 맥락을 보냈을 때): 원문과 다르게 기억한 것, 많아야 3개. 없거나 빈 배열이면 칸이 없다. */
 factCheck?:string[]};
/** The model answer. parts: labelled paragraphs of the topic guide (with ruby for Japanese); model is them joined, as before. */
export type SpeakingModelAnswer={model:string;modelKo?:string;guideKey?:GuideKey;parts?:ArchiveModelPart[];modelRuby?:RubySeg[]};
/** Request body fields from the style: undefined left out, ruby asked for Japanese. Without new fields this is the old body. */
function styleBody(style:SpeakingCoachStyle){
 const {ruby,topicId,guide,...rest}=style,out:Record<string,unknown>={};
 for(const [k,v] of Object.entries(rest))if(v!==undefined)out[k]=v;
 if(typeof topicId==='string'&&topicId.trim())out.topicId=topicId.slice(0,100);
 if(isGuideKey(guide))out.guide=guide;
 if(style.language==='ja-JP'&&ruby!==false)out.ruby=true;
 return out;
}
/** The guide the reply is checked against: the topic's own, else the one the server says it picked (기타). */
const keyFor=(d:any,style:SpeakingCoachStyle):GuideKey|undefined=>{
 const fixed=guideKeyForTopic(style.topicId);
 return fixed!=='generic'?fixed:isGuideKey(d?.guideKey)?d.guideKey:undefined;
};
/** 11/16 fields. Each is taken only when well formed; an old server sends none of them and the feedback is still shown. */
export function guideFields(d:any,style:SpeakingCoachStyle,answer:string,improved?:string):Pick<SpeakingCoachResult,'guideKey'|'structureCheck'|'interviewerAsk'|'improvedRuby'|'answerRuby'>{
 const out:Pick<SpeakingCoachResult,'guideKey'|'structureCheck'|'interviewerAsk'|'improvedRuby'|'answerRuby'>={};
 if(style.topicId){
  const key=keyFor(d,style);
  if(key)out.guideKey=key;
  if(key&&validStructureCheck(d?.structureCheck,key))out.structureCheck=d.structureCheck.map((x:StructureCheckItem)=>({label:x.label,state:x.state}));
  if(fine(d?.interviewerAsk,INTERVIEWER_ASK_MAX))out.interviewerAsk=d.interviewerAsk.trim();
 }
 if(style.language==='ja-JP'){
  const ir=improved!==undefined?cleanRuby(d?.improvedRuby,improved):undefined;if(ir)out.improvedRuby=ir;
  const ar=cleanRuby(d?.answerRuby,answer);if(ar)out.answerRuby=ar;
 }
 return out;
}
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
/**
 * previous: the last attempt's improved answer (see clipPrevious), sent only when there is one.
 * answerRuby (Japanese) joins to exactly the answer passed here; show it only where that same text is shown.
 */
/**
 * 11/19(#CD2FB): 링크로 만든 질문(그 묶음 id)이면, 질문을 만든 원문의 제목·요약을 sourceContext로 같이 보낸다.
 * 링크 질문이 아니거나 보관함을 읽지 못하면 아무것도 붙이지 않는다(예전 요청 그대로). 옛 서버는 모르는 칸을 무시한다.
 */
async function sourceBody(topicId?:string):Promise<{sourceContext?:SourceContext}>{
 try{const c=await linkSourceFor(topicId);return c&&validSourceContext(c)?{sourceContext:c}:{}}catch{return {}}
}
export async function coachSpeakingAnswer(day:string,question:string,answer:string,style:SpeakingCoachStyle={},previous?:string):Promise<SpeakingCoachResult>{
 const prev=typeof previous==='string'&&previous.trim()?clipPrevious(previous):undefined,src=await sourceBody(style.topicId);
 const d=await call(day,{mode:'feedback',question,answer,...styleBody(style),v:2,...(prev?{previous:prev}:{}),...src});
 if(!fine(d?.good,400)||!fine(d?.missed,400)||!fine(d?.followUp,150)||typeof d?.relevant!=='boolean'||typeof d?.repetitive!=='boolean')throw badShape();
 const v2=v2Fields(d,style,!!prev),facts=src.sourceContext?cleanFactCheck(d?.factCheck):undefined;
 return {feedback:{good:d.good,missed:d.missed,followUp:d.followUp,...koLines(d,style)},verdict:{relevant:d.relevant,repetitive:d.repetitive},...v2,...guideFields(d,style,answer,v2.improved),...(facts?.length?{factCheck:facts}:{})};
}
/**
 * A fixed model answer for one question (asked once per question; counts as one AI call). modelKo only for Japanese.
 * With style.topicId a new server writes it by the topic guide: parts (labelled paragraphs), guideKey and, for Japanese, ruby.
 * projects: 내 프로젝트 설명 notes, so the model answer can use them.
 */
export async function askModelAnswer(day:string,question:string,style:SpeakingCoachStyle={},projects?:string[]):Promise<SpeakingModelAnswer>{
 const proj=style.topicId?cleanProjects(projects):undefined,src=await sourceBody(style.topicId);
 const d=await call(day,{mode:'model',question,...styleBody(style),...(proj?{projects:proj}:{}),...src});
 if(!fine(d?.model,1500))throw badShape();
 const out:SpeakingModelAnswer={model:d.model,...(style.language==='ja-JP'&&fine(d?.modelKo,300)?{modelKo:d.modelKo}:{})};
 if(style.topicId){
  const key=keyFor(d,style);if(key)out.guideKey=key;
  const parts=cleanParts(d?.parts,key);if(parts)out.parts=parts;
 }
 if(style.language==='ja-JP'){const r=cleanRuby(d?.modelRuby,d.model);if(r)out.modelRuby=r;}
 return out;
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
/**
 * 11/16 AI question with scope. topic·brief·avoid as askSpeakingQuestion. topicId: the topic (scope chips are checked against it).
 * scope: from scopeRequest (speakingSettings), clipped here to the limits. projects: 내 프로젝트 설명 notes (required by a new server
 * for 'my-project'). language: ja-JP asks for questionRuby. An old server ignores all of these and just returns the question.
 */
export type SpeakingQuestionRequest={topic:string;brief?:string;avoid?:string;topicId?:string;scope?:SpeakingScope;projects?:string[];language?:SpeakingLanguage;ruby?:boolean};
export type SpeakingQuestionResult={question:string;questionRuby?:RubySeg[]};
export async function askTopicQuestion(day:string,req:SpeakingQuestionRequest):Promise<SpeakingQuestionResult>{
 const scope=clipScope(req.topicId,req.scope),projects=cleanProjects(req.projects),ja=req.language==='ja-JP'&&req.ruby!==false;
 const d=await call(day,{mode:'question',topic:req.topic,brief:req.brief,avoid:req.avoid,
  ...(req.topicId?{topicId:req.topicId.slice(0,100)}:{}),...(scope?{scope}:{}),...(projects?{projects}:{}),...(req.language?{language:req.language}:{}),...(ja?{ruby:true}:{})});
 if(!fine(d?.question,300))throw badShape();
 const questionRuby=req.language==='ja-JP'?cleanRuby(d?.questionRuby,d.question):undefined;
 return {question:d.question,...(questionRuby?{questionRuby}:{})};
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
export async function askLinkQuestions(day:string,input:{source:string;count:QuestionCount;language?:SpeakingLanguage;title?:string}):Promise<{title:string;questions:string[];summary?:string}>{
 const source=clipQuestionSource(input.source);
 if(source.length<QUESTIONS_MIN_SOURCE)throw new Error('내용이 너무 짧아요. 글을 조금 더 붙여 넣어 주세요.');
 if(!isQuestionCount(input.count))throw new Error('질문 개수를 골라 주세요.');
 const title=input.title?.trim().slice(0,QUESTIONS_MAX.sourceTitle);
 let d:any;
 try{d=await call(day,{mode:'questions',source,count:input.count,summary:true,...(input.language?{language:input.language}:{}),...(title?{title}:{})})}
 catch(e){
  const status=(e as {status?:number}).status;
  if(status===413||(status===400&&(e as Error).message==='요청을 확인해 주세요.')){returnSpeakingCall(day);throw Object.assign(new Error(QUESTIONS_NOT_READY),{notReady:true})}
  throw e;
 }
 if(!fine(d?.title,QUESTIONS_MAX.title)||!Array.isArray(d?.questions)||d.questions.length!==input.count||!d.questions.every((q:unknown)=>fine(q,QUESTIONS_MAX.question)))throw badShape();
 // 11/19: 새 서버는 원문 요약(summary)도 준다. 옛 서버·틀린 요약이면 없이(앱이 원문 발췌로 대신한다).
 return {title:d.title.trim(),questions:d.questions.map((q:string)=>q.trim()),...(fine(d?.summary,SOURCE_SUMMARY_MAX)?{summary:d.summary.trim()}:{})};
}
/**
 * 11/19 자막을 기기에서 못 가져온 유튜브: 서버가 Gemini에게 영상을 보여 주고 내용 노트를 받는다(AI 호출 1회).
 * 옛 서버(모르는 모드 400 '요청을 확인해 주세요.')면 횟수를 돌려주고 null — 화면은 예전처럼 "붙여 넣어 주세요"를 낸다.
 */
export async function askVideoNotes(day:string,videoId:string):Promise<{title:string;text:string}|null>{
 let d:any;
 try{d=await call(day,{mode:'video',videoId})}
 catch(e){
  const status=(e as {status?:number}).status;
  if(status===400&&(e as Error).message==='요청을 확인해 주세요.'){returnSpeakingCall(day);return null}
  throw e;
 }
 if(!fine(d?.text,6000)||typeof d?.title!=='string')throw badShape();
 return {title:d.title.trim().slice(0,80),text:d.text.trim()};
}
/**
 * 11/20 링크 AI 정리(#5DSYE): 질문을 만들 때 쓴 원문으로 읽을거리(한 줄 요약·핵심 내용·기억할 말·주장·따져 볼 점)를 받는다. AI 호출 1회.
 * 옛 서버(모르는 모드 400 '요청을 확인해 주세요.'·긴 본문 413)면 횟수를 돌려주고 null — 질문 만들기는 그대로 되고 정리 줄만 없다.
 */
export async function askLinkDigest(day:string,input:{source:string;title?:string}):Promise<LinkDigest|null>{
 const source=clipQuestionSource(input.source,DIGEST_SOURCE_MAX);
 if(source.length<DIGEST_MIN_SOURCE)throw new Error('정리할 내용이 너무 짧아요.');
 const title=input.title?.trim().slice(0,DIGEST_SOURCE_TITLE_MAX);
 let d:any;
 try{d=await call(day,{mode:'digest',source,...(title?{title}:{})})}
 catch(e){
  const status=(e as {status?:number}).status;
  if(status===413||(status===400&&(e as Error).message==='요청을 확인해 주세요.')){returnSpeakingCall(day);return null}
  throw e;
 }
 const digest=cleanDigest(d);
 if(!digest)throw badShape();
 return digest;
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
/**
 * 11/19 유튜버 연습 · 자막을 기기에서 못 가져온 유튜브: 서버가 Gemini에게 영상을 보여 주고 말한 그대로 받아 적는다(AI 호출 1회).
 * 옛 서버(모르는 모드 400)면 횟수를 돌려주고 null — 화면은 "대본을 직접 붙여 넣어 주세요"를 낸다.
 */
export async function askVideoTranscript(day:string,videoId:string):Promise<{title:string;language:string;segments:TranscriptSegment[]}|null>{
 let d:any;
 try{d=await call(day,{mode:'transcript',videoId})}
 catch(e){
  const status=(e as {status?:number}).status;
  if(status===400&&(e as Error).message==='요청을 확인해 주세요.'){returnSpeakingCall(day);return null}
  throw e;
 }
 const got=cleanTranscript(d);
 if(!got.ok)throw badShape();
 return {title:got.title,language:got.language,segments:got.segments};
}
/** 11/19 유튜버 연습 AI 다듬기: 메모(+제목·목표 초) → 훅·본론·마무리. 사용자가 누를 때만 부른다(AI 호출 1회). 옛 서버면 null. */
export async function askScriptPolish(day:string,input:{notes:string;title?:string;seconds?:number}):Promise<PolishedScript|null>{
 const notes=input.notes.trim().slice(0,SCRIPT_MAX.notes);
 if(!notes)throw new Error('하고 싶은 말을 먼저 적어 주세요.');
 const title=input.title?.trim().slice(0,SCRIPT_MAX.title);
 let d:any;
 try{d=await call(day,{mode:'script',notes,...(title?{title}:{}),...(input.seconds?{seconds:input.seconds}:{})})}
 catch(e){
  const status=(e as {status?:number}).status;
  if(status===400&&(e as Error).message==='요청을 확인해 주세요.'){returnSpeakingCall(day);return null}
  throw e;
 }
 const done=finishScript(d);
 if(!done)throw badShape();
 return done;
}
