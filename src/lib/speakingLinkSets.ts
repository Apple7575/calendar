import AsyncStorage from '@react-native-async-storage/async-storage';
import type {SpeakingArchive} from './speakingArchive';
import {questionKey} from './speakingArchive';
import {QUESTIONS_MAX,SOURCE_CONTEXT_MAX,validSourceContext,type SourceContext} from '../../supabase/functions/_shared/speakingQuestions';
import {cleanDigest,type LinkDigest} from '../../supabase/functions/_shared/speakingDigest';

/**
 * 11/19 링크로 만든 질문 보관함(#JD9VT·#CD2FB): 링크로 만든 질문 묶음을 이 폰에 따로 둔다.
 * - 한 질문에 답한 뒤에도 나머지 질문을 링크 화면에서 다시 보고 답할 수 있게(답한 질문은 표시).
 * - 원문 제목과 짧은 요약(없으면 발췌)을 같이 두어, 그 질문의 피드백·모범답안을 받을 때 서버에 참고 자료로 보낸다.
 * 내 질문 묶음(speakingPacks)과 같은 방식: 루틴 데이터가 아닌 자기 키, 읽을 수 없는 값은 빈 목록, 틀린 줄은 버린다.
 * digest(11/20 #5DSYE): AI 정리(영상을 안 봐도 읽을 수 있는 요약). 옛 묶음·옛 서버에서 만든 묶음에는 없고, 나중에 만들어 붙일 수 있다.
 * packId: 이 질문으로 만든 내 질문 묶음. 묶음이 꽉 차 저장하지 못했으면 없다(나중에 묶음으로 만들 수 있다).
 */
export const SPEAKING_LINK_SETS_KEY='speaking.linkSets.v1';
export const LINK_SET_LIMITS={maxSets:30,maxQuestions:10,title:QUESTIONS_MAX.title,url:500} as const;
export type SpeakingLinkSet={id:string;at:string;title:string;language:'ko'|'en';questions:string[];url?:string;packId?:string;context?:SourceContext;digest?:LinkDigest};

const str=(v:unknown,max:number):v is string=>typeof v==='string'&&!!v.trim()&&v.length<=max;
function clean(v:unknown):SpeakingLinkSet|null{
 if(!v||typeof v!=='object'||Array.isArray(v))return null;
 const o=v as Record<string,unknown>;
 if(!str(o.id,80)||!str(o.at,40)||!str(o.title,LINK_SET_LIMITS.title)||(o.language!=='ko'&&o.language!=='en'))return null;
 if(!Array.isArray(o.questions)||!o.questions.length||o.questions.length>LINK_SET_LIMITS.maxQuestions||!o.questions.every(q=>str(q,QUESTIONS_MAX.question)))return null;
 const out:SpeakingLinkSet={id:o.id,at:o.at,title:o.title,language:o.language,questions:o.questions as string[]};
 if(str(o.url,LINK_SET_LIMITS.url))out.url=o.url;
 if(str(o.packId,80)&&o.packId.startsWith('pack-'))out.packId=o.packId;
 if(o.context!==undefined&&validSourceContext(o.context))out.context=o.context as SourceContext;
 // 정리가 틀려도 질문 묶음은 살린다(정리만 뺀다).
 const digest=o.digest===undefined?null:cleanDigest(o.digest);if(digest)out.digest=digest;
 return out;
}
/** 저장된 값을 믿지 않는다: 배열이 아니면 빈 목록, 틀린 줄과 같은 id는 버린다. */
export function parseLinkSets(raw:string|null):SpeakingLinkSet[]{
 if(raw===null)return [];
 try{
  const v=JSON.parse(raw);if(!Array.isArray(v))return [];
  const ids=new Set<string>(),out:SpeakingLinkSet[]=[];
  for(const x of v){const c=clean(x);if(c&&!ids.has(c.id)){ids.add(c.id);out.push(c)}}
  return out.slice(0,LINK_SET_LIMITS.maxSets);
 }catch{return []}
}

let sets:SpeakingLinkSet[]=[],loading:Promise<void>|null=null;
export function loadLinkSets(){return loading??(loading=AsyncStorage.getItem(SPEAKING_LINK_SETS_KEY).then(r=>{sets=parseLinkSets(r)}).catch(()=>{}));}
export const linkSets=()=>sets;
const watchers=new Set<()=>void>();
/** 목록이 바뀔 때 부른다(말하기 화면이 뒤늦게 붙은 정리를 보게). 돌려주는 함수로 그만 듣는다. */
export function watchLinkSets(fn:()=>void){watchers.add(fn);return()=>{watchers.delete(fn)}}
async function store(next:SpeakingLinkSet[]){await AsyncStorage.setItem(SPEAKING_LINK_SETS_KEY,JSON.stringify(next));sets=next;watchers.forEach(fn=>{try{fn()}catch{}});}

/** 원문 맥락: 제목(영상·글 제목, 없으면 묶음 제목)과 요약(없으면 원문 앞뒤 발췌), 상한 안으로 자른다. */
export function makeSourceContext(input:{title?:string;summary?:string;source:string}):SourceContext|undefined{
 const cut=(t:string,n:number)=>{let s=t.slice(0,n);const c=s.charCodeAt(s.length-1);if(c>=0xD800&&c<=0xDBFF)s=s.slice(0,-1);return s.trim()};
 const body=(input.summary?.trim()||input.source.replace(/\s+/g,' ').trim());
 const n=SOURCE_CONTEXT_MAX.text,text=body.length<=n?body:cut(body,Math.floor(n*0.75))+' … '+body.slice(body.length-(n-Math.floor(n*0.75)-3)).trim();
 const title=input.title?.replace(/\s+/g,' ').trim()?cut(input.title.replace(/\s+/g,' ').trim(),SOURCE_CONTEXT_MAX.title):undefined;
 const out:SourceContext={...(title?{title}:{}),text:cut(text,n)};
 return validSourceContext(out)?out:undefined;
}

/** 새 묶음은 맨 앞에. 꽉 차면 가장 오래된 것부터 빠진다(내 질문 묶음은 그대로). */
export async function addLinkSet(input:Omit<SpeakingLinkSet,'id'|'at'>,now=Date.now()):Promise<SpeakingLinkSet|null>{
 await loadLinkSets();
 const set=clean({...input,id:'link-'+now.toString(36)+Math.random().toString(36).slice(2,8),at:new Date(now).toISOString()});
 if(!set)return null;
 try{await store([set,...sets].slice(0,LINK_SET_LIMITS.maxSets))}catch{return null}
 return set;
}
/** 나중에 묶음을 만들었을 때(처음엔 묶음이 꽉 찼던 경우) 묶음 id를 붙인다. */
export async function setLinkSetPack(id:string,packId:string):Promise<boolean>{
 await loadLinkSets();
 if(!sets.some(s=>s.id===id))return false;
 try{await store(sets.map(s=>s.id===id?{...s,packId}:s))}catch{return false}
 return true;
}
/** AI 정리를 묶음에 붙인다(만든 뒤 늦게 도착했거나, 옛 묶음에서 [AI 정리 만들기]를 눌렀을 때). 틀린 정리·없는 묶음은 false. */
export async function setLinkSetDigest(id:string,digest:LinkDigest):Promise<boolean>{
 await loadLinkSets();
 const ok=cleanDigest(digest);
 if(!ok||!sets.some(s=>s.id===id))return false;
 try{await store(sets.map(s=>s.id===id?{...s,digest:ok}:s))}catch{return false}
 return true;
}
/** 이 내 질문 묶음(packId)을 만든 링크 묶음. 말하기 화면이 [AI 정리 보기]를 낼 때 쓴다. loadLinkSets 뒤에 부른다. */
export const linkSetForPack=(topicId?:string)=>topicId&&topicId.startsWith('pack-')?sets.find(s=>s.packId===topicId):undefined;
export async function removeLinkSet(id:string):Promise<boolean>{
 await loadLinkSets();
 try{await store(sets.filter(s=>s.id!==id))}catch{return false}
 return true;
}
/** 피드백·모범답안 요청에 붙일 원문 맥락: 이 묶음(packId)을 만든 링크 질문의 것. 없거나 읽지 못하면 undefined(예전 요청 그대로). */
export async function linkSourceFor(topicId?:string):Promise<SourceContext|undefined>{
 if(!topicId||!topicId.startsWith('pack-'))return undefined;
 try{await loadLinkSets()}catch{return undefined}
 return sets.find(s=>s.packId===topicId&&s.context)?.context;
}
/** 질문마다 답했는지(그 묶음으로 답한 회차가 보관함에 있는지). 묶음이 없으면 모두 false. */
export function answeredInSet(set:SpeakingLinkSet,archive:SpeakingArchive|undefined|null):boolean[]{
 if(!set.packId||!archive)return set.questions.map(()=>false);
 const done=new Set(archive.attempts.map(t=>questionKey(t.topicId,t.question)));
 return set.questions.map(q=>done.has(questionKey(set.packId!,q)));
}
/** 테스트 전용: 모듈 캐시를 비운다. */
export function resetLinkSetsForTest(){sets=[];loading=null;}
