import {claimSpeakingCall} from './speakingCalls';
import type {SpeakingFeedback,SpeakingVerdict} from './speaking';
import type {SpeakingCoachResult,SpeakingCoachStyle,SpeakingModelAnswer,SpeakingQuestionRequest,SpeakingQuestionResult} from './speakingApi';
import {SPEAKING_GUIDES,topicGuide} from '../../supabase/functions/_shared/speakingGuides';
import {V2_MAX} from '../../supabase/functions/_shared/speakingFeedback';

/** Web preview only: sample replies with no server, so the flow can be looked at. It never sends anything. */
export class SpeakingLimitError extends Error{constructor(){super('오늘 AI 답변 100회를 모두 썼어요. 말한 내용은 남아 있고, 내일 이어서 받을 수 있어요.')}}
const wait=()=>new Promise(r=>setTimeout(r,500));
export async function coachSpeakingAnswer(day:string,_question:string,_answer:string,style:SpeakingCoachStyle={},previous?:string):Promise<SpeakingCoachResult>{
 if(!await claimSpeakingCall(day))throw new SpeakingLimitError();
 await wait();
 const g=style.topicId?topicGuide(style.topicId,style.guide):undefined;
 return {...(g?{guideKey:g.key,structureCheck:g.parts.map((label,i)=>({label,state:(['yes','partial','no'] as const)[i%3]})),interviewerAsk:'[예시] 그래서 결과가 실제로 얼마나 달라졌나요?'}:{}),feedback:{good:'[예시] 역할을 먼저 말하고 이유를 이어서 설명한 순서가 분명했어요.',missed:style.coach==='reflect'?'[예시] 다른 사람의 입장에서 보면 어떻게 달라질지도 생각해 볼 수 있어요.':'[예시] 직접 겪은 사례가 무엇이었는지는 말하지 않았어요.',followUp:'[예시] 방금 말한 문제 정의를 실제로 해 본 적이 있나요?'},verdict:{relevant:true,repetitive:false},improved:'[예시] 저는 팀에서 일정 관리를 맡았고, 그 이유는 마감이 자주 밀렸기 때문입니다. 그래서 주간 점검 표를 만들었고, 결과적으로 늦어지는 일이 줄었습니다.',...(style.language==='ja-JP'?{improvedKo:'[예시] 일정 관리를 맡아 점검 표를 만들었어요.'}:{}),scores:{content:3,structure:4,delivery:3},progress:previous?'[예시] 지난번보다 이유가 분명해졌고, 결과 숫자는 아직 빠졌어요.':''};
}
export async function askModelAnswer(day:string,_question:string,style:SpeakingCoachStyle={},_projects?:string[]):Promise<SpeakingModelAnswer>{
 if(!await claimSpeakingCall(day))throw new SpeakingLimitError();
 await wait();
 if(style.topicId){
  const g=topicGuide(style.topicId,style.guide),parts=SPEAKING_GUIDES[g.key].parts.map(label=>({label,text:'[예시] '+label+'에 해당하는 문장을 여기에 말해요.'}));
  return {model:parts.map(p=>p.text).join('\n\n'),guideKey:g.key,parts,...(style.language==='ja-JP'?{modelKo:'[예시] 결론, 이유, 예 순서로 말해요.'}:{})};
 }
 return {model:'[예시] 먼저 결론을 말하고, [내 경험: 맡았던 역할]을 이유와 함께 설명한 뒤, 결과와 배운 점으로 마무리합니다.',...(style.language==='ja-JP'?{modelKo:'[예시] 결론, 경험, 결과 순서로 말해요.'}:{})};
}
/** Same as the native one: the server counts UTF-16 units, so previous never ends on half a surrogate pair. */
export function clipPrevious(text:string):string{let t=text.slice(0,V2_MAX.previous);const c=t.charCodeAt(t.length-1);if(c>=0xD800&&c<=0xDBFF)t=t.slice(0,-1);return t}
export async function checkSpeakingFollowUp(day:string,_question:string,_answer:string,_followUp:string,_followUpAnswer:string,_style:object={}):Promise<SpeakingVerdict>{
 if(!await claimSpeakingCall(day))throw new SpeakingLimitError();
 await wait();
 return {relevant:true,repetitive:false};
}
export async function askTopicQuestion(day:string,req:SpeakingQuestionRequest):Promise<SpeakingQuestionResult>{
 const question=await askSpeakingQuestion(day,req.topic,req.brief,req.avoid);
 if(req.language==='ja-JP'&&question.startsWith('[例] 週末'))return {question,questionRuby:[{t:'[例] '},{t:'週末',r:'しゅうまつ',lv:'h',m:'주말'},{t:'はどのように'},{t:'過',r:'す',lv:'h',m:'보내다'},{t:'ごすことが'},{t:'多',r:'おお',lv:'e'},{t:'いですか。'}]};
 return {question};
}
export async function askSpeakingQuestion(day:string,topic:string,brief?:string,_avoid?:string):Promise<string>{
 if(!await claimSpeakingCall(day))throw new SpeakingLimitError();
 await wait();
 if(brief?.includes('hiring interviewer'))return '[Sample] Tell me about a time you had to deliver something with a tight deadline. What did you do?';
 return topic==='일본어 말하기'?'[例] 週末はどのように過ごすことが多いですか。':'[예시] '+topic+'에 대해 가장 중요하다고 생각하는 점을 설명해 주세요.';
}
export const QUESTIONS_NOT_READY='링크로 질문 만들기는 아직 준비 중이에요. 질문 직접 입력은 지금 쓸 수 있어요.';
export const clipQuestionSource=(text:string)=>text.trim().slice(0,20000);
export async function askLinkQuestions(day:string,input:{source:string;count:number}):Promise<{title:string;questions:string[]}>{
 if(!await claimSpeakingCall(day))throw new SpeakingLimitError();
 await wait();
 return {title:'[예시] 읽은 글 질문',questions:Array.from({length:input.count},(_,i)=>'[예시] 이 글의 '+(i+1)+'번째 생각을 내 말로 설명해 주세요.')};
}

/** Web preview: no server voice. */
export const QUESTION_SPEECH_MAX=400;
export async function askQuestionSpeech(_text:string,_language?:string):Promise<string|null>{return null}
/** Web preview (유튜버 연습): 서버 없이 null = "준비 중" 안내. */
export async function askVideoTranscript(_day:string,_videoId:string):Promise<null>{return null}
export async function askScriptPolish(_day:string,_input:{notes:string;title?:string;seconds?:number}):Promise<null>{return null}
