import AsyncStorage from '@react-native-async-storage/async-storage';
import type {RoutineData} from './routineModel';
import {speakingRecords} from './speaking';
import {ENGLISH_CHAR_WEIGHT,speakingTopic,type SpeakingTopic} from './speakingTopics';

/**
 * BL-95: the user's own question lists, asked like a fixed-question topic, so no AI writes a question.
 * In its own key on this phone, not in routine data, which is backed up to the server. Answers are ordinary speaking records.
 * The language is part of the id, so an answer is weighted the same before packs load and after its pack is deleted.
 */
export const SPEAKING_PACKS_KEY='speaking.packs.v1';
/** questionChars is what speaking-coach accepts for a question. A longer line is refused, never cut. */
export const SPEAKING_PACK_LIMITS={nameChars:20,maxPacks:5,maxQuestions:30,questionChars:300,pasteChars:9000} as const;
const L=SPEAKING_PACK_LIMITS;
export type SpeakingPackLanguage='ko'|'en';
export type SpeakingPack={id:string;name:string;language:SpeakingPackLanguage;questions:string[]};
export type PackProblem='empty'|'tooLongText'|'tooLongLine'|'tooMany';
export const makePackId=(language:SpeakingPackLanguage,suffix:string)=>'pack-'+language+'-'+suffix;

/** Only a marker followed by punctuation is a number, so "3번 출구", "1.5배" and "Q1 revenue" keep theirs. */
const NUMBER=/^(?:[qQ]\d{1,3}[.):]|\d{1,3}번[.):]|\d{1,3}\)|\d{1,3}\.(?!\d)|[-*](?=\s)|[•·])\s*/;
const sameKey=(q:string)=>q.replace(/\s+/g,' ').toLowerCase();

export function parsePackQuestions(text:string):{questions:string[];problem?:PackProblem;line?:number}{
 if(text.length>L.pasteChars)return {questions:[],problem:'tooLongText'};
 const questions:string[]=[],seen=new Set<string>();
 const lines=text.normalize('NFC').split(/\r\n|\r|\n/);
 for(let i=0;i<lines.length;i++){
  const q=lines[i].trim().replace(NUMBER,'').trim();if(!q)continue;
  if(q.length>L.questionChars)return {questions:[],problem:'tooLongLine',line:i+1};
  const key=sameKey(q);if(seen.has(key))continue;
  seen.add(key);questions.push(q);
 }
 if(!questions.length)return {questions,problem:'empty'};
 if(questions.length>L.maxQuestions)return {questions,problem:'tooMany'};
 return {questions};
}

const validPack=(p:SpeakingPack|null|undefined):p is SpeakingPack=>!!p&&typeof p==='object'&&(p.language==='ko'||p.language==='en')&&typeof p.id==='string'&&p.id.length>('pack-'+p.language+'-').length&&p.id.startsWith('pack-'+p.language+'-')
 &&typeof p.name==='string'&&!!p.name.trim()&&p.name.length<=L.nameChars&&Array.isArray(p.questions)&&p.questions.length>0&&p.questions.length<=L.maxQuestions&&p.questions.every(q=>typeof q==='string'&&!!q.trim()&&q.length<=L.questionChars);

let packs:SpeakingPack[]=[],broken=false,loading:Promise<void>|null=null;
/** Saved values are never trusted: a value that cannot be read opens as an empty list, and a bad row is skipped. */
function read(raw:string|null){
 if(raw===null)return;
 try{
  const v=JSON.parse(raw);
  if(!Array.isArray(v)){broken=true;return}
  const ids=new Set<string>();
  packs=v.filter(validPack).filter(p=>!ids.has(p.id)&&!!ids.add(p.id)).slice(0,L.maxPacks);
 }catch{broken=true}
}
export function loadSpeakingPacks(){return loading??(loading=AsyncStorage.getItem(SPEAKING_PACKS_KEY).then(read).catch(()=>{broken=true}));}
export const speakingPacks=()=>packs;
export const speakingPacksBroken=()=>broken;
async function store(next:SpeakingPack[]){
 await AsyncStorage.setItem(SPEAKING_PACKS_KEY,JSON.stringify(next));
 packs=next;broken=false;
}
export type AddPackResult={ok:true;pack:SpeakingPack}|{ok:false;problem:PackProblem|'name'|'tooManyPacks'|'save';line?:number};
export async function addSpeakingPack(input:{name:string;language:SpeakingPackLanguage;text:string}):Promise<AddPackResult>{
 await loadSpeakingPacks();
 const name=input.name.trim();
 if(!name||name.length>L.nameChars)return {ok:false,problem:'name'};
 if(packs.length>=L.maxPacks)return {ok:false,problem:'tooManyPacks'};
 const parsed=parsePackQuestions(input.text);
 if(parsed.problem)return {ok:false,problem:parsed.problem,line:parsed.line};
 const pack:SpeakingPack={id:makePackId(input.language,Date.now().toString(36)+Math.random().toString(36).slice(2,8)),name,language:input.language,questions:parsed.questions};
 try{await store([...packs,pack])}catch{return {ok:false,problem:'save'}}
 return {ok:true,pack};
}
/** 11/15 내 질문 만들기: 고른 묶음에 질문 하나를 더한다. 같은 질문이 이미 있으면 그대로 둔다. */
export type AddQuestionResult={ok:true;question:string}|{ok:false;problem:'missing'|'empty'|'tooLongLine'|'tooMany'|'save'};
export async function addQuestionToPack(id:string,question:string):Promise<AddQuestionResult>{
 await loadSpeakingPacks();
 const q=question.normalize('NFC').replace(/\s+/g,' ').trim(),p=packs.find(x=>x.id===id);
 if(!p)return {ok:false,problem:'missing'};
 if(!q)return {ok:false,problem:'empty'};
 if(q.length>L.questionChars)return {ok:false,problem:'tooLongLine'};
 const same=p.questions.find(x=>sameKey(x)===sameKey(q));if(same)return {ok:true,question:same};
 if(p.questions.length>=L.maxQuestions)return {ok:false,problem:'tooMany'};
 try{await store(packs.map(x=>x.id===id?{...x,questions:[...x.questions,q]}:x))}catch{return {ok:false,problem:'save'}}
 return {ok:true,question:q};
}
/** An answer still waiting for its follow-up or reward needs its pack to finish, so the pack stays until then. */
export async function deleteSpeakingPack(data:RoutineData,id:string){
 if(speakingRecords(data).some(r=>r.topicId===id&&r.status==='answered'))return false;
 try{await store(packs.filter(p=>p.id!==id))}catch{return false}
 return true;
}
export function speakingPackTopic(id:string):SpeakingTopic|undefined{
 const p=packs.find(x=>x.id===id);if(!p)return undefined;
 return {id:p.id,title:p.name,description:p.questions.length+'문항 · '+(p.language==='en'?'영어':'한국어'),questions:p.questions,language:p.language==='en'?'en-US':'ko-KR',...(p.language==='en'?{charWeight:ENGLISH_CHAR_WEIGHT}:{})};
}
/** A built-in topic or one of the user's packs. */
export const anySpeakingTopic=(id:string)=>speakingTopic(id)??speakingPackTopic(id);
