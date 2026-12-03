// 한국어 라디오 저장·만들기. 대본은 AsyncStorage, 문장 음성은 기기 문서 폴더(ko-radio/<회차>/<문장>.mp3). Supabase 저장소는 쓰지 않는다.
// 서버(ai-helper)로는 주제·피할 회차 제목·뉴스 분야·영상 자막만 보낸다. 만든 음성은 기기에만 둔다.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import {useSyncExternalStore} from 'react';
import {supabase} from './supabase';
import {todayKey} from './dateUtils';
import {clipSource} from './learnLinkAI';
import {
 addHistory,avoidListFor,bundledKoEpisodes,bumpNews,koAudioPath,koCleanupTargets,koListenedTargets,linesNeedingKoAudio,newKoId,newsLeft,normalizeKoScript,safeKoName,base64Bytes,
 KO_TTS_BATCH,type KoEpisode,type KoHistory,type KoKind,type KoMinutes,type KoNewsCategory,type KoNewsCount,type KoProgressRecord,type KoTopicId,
} from './koRadio';

const KEY='koRadio.v1';
export type KoProgress={done:number;total:number;error?:string};
type State={ready:boolean;episodes:KoEpisode[];history:KoHistory[];news?:KoNewsCount;categories:KoNewsCategory[];progress:Record<string,KoProgress>};
const ALL_CATEGORIES:KoNewsCategory[]=['it','economy','society','world','work'];
let state:State={ready:false,episodes:[],history:[],categories:ALL_CATEGORIES,progress:{}};
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(fn=>fn());
const set=(next:Partial<State>)=>{state={...state,...next};emit()};
let loading:Promise<void>|null=null;

async function persist(){
 try{await AsyncStorage.setItem(KEY,JSON.stringify({episodes:state.episodes,history:state.history,news:state.news,categories:state.categories}));return true}catch{return false}
}
export function loadKoRadio():Promise<void>{
 if(!loading)loading=(async()=>{
  try{
   const raw=await AsyncStorage.getItem(KEY);const saved=raw?JSON.parse(raw) as Partial<State>:{};
   // 앱이 꺼질 때 만들던 회차는 "멈춤"으로: 다시 만들기를 누르면 남은 문장만 이어 만든다.
   const episodes=(Array.isArray(saved.episodes)?saved.episodes:[]).map(ep=>ep.status==='making'?{...ep,status:'failed' as const}:ep);
   const categories=Array.isArray(saved.categories)&&saved.categories.length?saved.categories.filter(c=>ALL_CATEGORIES.includes(c)):ALL_CATEGORIES;
   set({ready:true,episodes,history:Array.isArray(saved.history)?saved.history:[],news:saved.news,categories:categories.length?categories:ALL_CATEGORIES});
  }catch{set({ready:true})}
 })();
 return loading;
}
export function subscribeKoRadio(fn:()=>void){listeners.add(fn);if(!state.ready)void loadKoRadio();return()=>{listeners.delete(fn)}}
export const koRadioState=()=>state;
export function useKoRadio(){return useSyncExternalStore(subscribeKoRadio,koRadioState,koRadioState)}
/** 테스트용 */
export function resetKoRadio(next?:Partial<State>){state={ready:true,episodes:[],history:[],categories:ALL_CATEGORIES,progress:{},...next};loading=Promise.resolve();running.clear();emit()}

async function saveEpisode(ep:KoEpisode){
 set({episodes:[...state.episodes.filter(e=>e.id!==ep.id),ep].sort((a,b)=>a.createdAt-b.createdAt)});await persist();
}
const episodeDir=(id:string)=>FileSystem.documentDirectory?`${FileSystem.documentDirectory}ko-radio/${safeKoName(id)}/`:null;
/** 회차와 음성을 지운다. 제목·요약은 기록에 남겨 새 회차가 같은 이야기를 하지 않게 한다. */
export async function deleteKoEpisodes(ids:readonly string[]){
 const targets=new Set(ids),removed=state.episodes.filter(ep=>targets.has(ep.id));
 if(!removed.length)return true;
 const previousHistory=state.history;
 const history=removed.reduce((value,ep)=>addHistory(value,ep),previousHistory);
 set({episodes:state.episodes.filter(e=>!targets.has(e.id)),history});
 if(!await persist()){
  const remaining=new Set(state.episodes.map(ep=>ep.id));
  const episodes=[...state.episodes,...removed.filter(ep=>!remaining.has(ep.id))].sort((a,b)=>a.createdAt-b.createdAt);
  set({episodes,history:state.history===history?previousHistory:state.history});
  return false;
 }
 for(const ep of removed){const dir=episodeDir(ep.id);if(dir)await FileSystem.deleteAsync(dir,{idempotent:true}).catch(()=>{})}
 return true;
}
export const deleteKoEpisode=(id:string)=>deleteKoEpisodes([id]);
export async function setKoKeep(id:string,keep:boolean){const ep=state.episodes.find(e=>e.id===id);if(ep)await saveEpisode({...ep,keep})}
export async function setKoCategories(categories:KoNewsCategory[]){set({categories:categories.length?categories:ALL_CATEGORIES});await persist()}
/** 자동 정리: 다 들은 지 7일이 지난 회차(보관 제외). 지운 개수. */
export async function cleanupKoRadio(progress:Record<string,KoProgressRecord>,now=Date.now()){
 const ids=koCleanupTargets(state.episodes,progress,now);return await deleteKoEpisodes(ids)?ids.length:0;
}
/** "다 들은 회차 지우기"(보관 제외). */
export async function deleteListenedKo(progress:Record<string,KoProgressRecord>){
 const ids=koListenedTargets(state.episodes,progress);return await deleteKoEpisodes(ids)?ids.length:0;
}

// ---- 서버 호출(오류 글을 그대로 보여 주려고 invokeHelper 대신 직접) ----
export class KoRadioError extends Error{constructor(message:string,readonly code?:string){super(message)}}
async function call<T>(task:string,input:Record<string,unknown>):Promise<T>{
 const {data,error}=await supabase.functions.invoke<{result:T}>('ai-helper',{body:{task,input}});
 if(error){
  const ctx=(error as {context?:{status?:number;json?:()=>Promise<any>}}).context;
  let message='AI 요청이 잘 되지 않았어요. 잠시 뒤 다시 해 주세요.',code:string|undefined;
  try{const d=await ctx?.json?.();if(typeof d?.message==='string')message=d.message;if(typeof d?.error==='string')code=d.error}catch{/* 글 없음 */}
  if(ctx?.status===400&&code==='unknown_task')message='한국어 라디오 서버가 아직 준비 중이에요.';
  throw new KoRadioError(message,code);
 }
 if(data?.result===undefined||data?.result===null)throw new KoRadioError('AI 응답이 비어 있어요. 다시 해 주세요.');
 return data.result;
}

function newEpisode(kind:KoKind,script:ReturnType<typeof normalizeKoScript>,extra:Partial<KoEpisode>={}):KoEpisode{
 return {id:newKoId(`ko-${kind}`),kind,title:script.title,summary:script.summary,minutes:script.minutes,lines:script.lines,sources:script.sources,createdAt:Date.now(),status:'making',keep:false,...extra};
}

/** 주제 새 회차: 이미 있는 회차(번들·만든 것·지운 기록) 제목을 피할 목록으로 보낸다. 대본을 받으면 바로 음성을 만들기 시작한다. */
export async function createKoTopicEpisode(topic:KoTopicId,minutes:KoMinutes):Promise<KoEpisode>{
 const avoid=avoidListFor(topic,bundledKoEpisodes(),state.episodes,state.history);
 const raw=await call<unknown>('ko_episode',{topic,minutes,avoid});
 const ep=newEpisode('topic',normalizeKoScript({minutes,...(raw as object)}),{topic});
 await saveEpisode(ep);void makeKoEpisode(ep.id).catch(()=>{});return ep;
}
/** 오늘 뉴스(deep=15분 두 소식 깊게) / 헤드라인(5분 다섯 소식). 하루 10번(기기에서도 세고 서버도 막는다). */
export async function createKoNewsEpisode(kind:'news'|'headline'):Promise<KoEpisode>{
 const day=todayKey();
 if(newsLeft(state.news,day)<=0)throw new KoRadioError('오늘 뉴스는 10번 모두 만들었어요. 내일 다시 만들 수 있어요.','daily_limit');
 let raw:unknown;
 try{raw=await call<unknown>('ko_news',{kind:kind==='news'?'deep':'headline',categories:state.categories})}
 catch(e){if(e instanceof KoRadioError&&e.code==='daily_limit'){set({news:{day,count:10}});await persist()}throw e}
 set({news:bumpNews(state.news,day)});
 const ep=newEpisode(kind,normalizeKoScript(raw));
 ep.title=`${day} · ${ep.title}`;
 await saveEpisode(ep);void makeKoEpisode(ep.id).catch(()=>{});return ep;
}
/** 유튜브 링크 → 한국어 라디오. 자막(또는 Gemini가 본 영상 노트·붙여 넣은 글)을 받아서. */
export async function createKoLinkEpisode(input:{url:string;sourceTitle:string;sourceText:string;minutes:KoMinutes}):Promise<KoEpisode>{
 const body=clipSource(input.sourceText);
 if(body.length<20)throw new KoRadioError('내용이 너무 짧아요. 기억나는 내용을 조금 더 붙여 넣어 주세요.');
 const raw=await call<unknown>('ko_link',{title:input.sourceTitle.slice(0,200),sourceText:body,minutes:input.minutes});
 const ep=newEpisode('link',normalizeKoScript({minutes:input.minutes,...(raw as object)}),{sourceUrl:input.url,sourceTitle:input.sourceTitle});
 await saveEpisode(ep);void makeKoEpisode(ep.id).catch(()=>{});return ep;
}

// ---- 음성 만들기 ----
const running=new Map<string,Promise<void>>();
const setProgress=(id:string,p:KoProgress|null)=>{const next={...state.progress};if(p)next[id]=p;else delete next[id];set({progress:next})};
/** 음성이 없는 문장만 20개씩 묶어 만든다. 화면을 나가도 계속 돈다. 같은 회차를 두 번 돌리지 않는다. 멈춘 회차는 다시 부르면 남은 것만. */
export function makeKoEpisode(id:string):Promise<void>{
 const already=running.get(id);if(already)return already;
 const job=(async()=>{
  const found=state.episodes.find(e=>e.id===id);if(!found)return;
  const dir=episodeDir(id);if(!dir)throw new Error('이 기기에서는 음성을 저장할 수 없어요.');
  let ep:KoEpisode={...found,status:'making'};
  await saveEpisode(ep);
  const missing=linesNeedingKoAudio(ep.lines),total=ep.lines.length;
  let done=total-missing.length;
  setProgress(id,{done,total});
  try{
   await FileSystem.makeDirectoryAsync(dir,{intermediates:true}).catch(()=>{});
   for(let start=0;start<missing.length;start+=KO_TTS_BATCH){
    const batch=missing.slice(start,start+KO_TTS_BATCH);
    const r=await call<{audio?:unknown}>('radio_tts',{lang:'ko',lines:batch.map(i=>({text:ep.lines[i].text,speaker:ep.lines[i].speaker}))});
    const audio=Array.isArray(r?.audio)?r.audio:[];
    if(audio.length!==batch.length)throw new KoRadioError('음성을 다 받지 못했어요. 다시 만들기를 눌러 주세요.');
    const lines=[...ep.lines];
    for(let k=0;k<batch.length;k++){
     const i=batch[k],name=koAudioPath(id,lines[i].id),b64=String(audio[k]);
     await FileSystem.writeAsStringAsync(`${FileSystem.documentDirectory}${name}`,b64,{encoding:FileSystem.EncodingType.Base64});
     lines[i]={...lines[i],audio:name,bytes:base64Bytes(b64)};
    }
    // 지우기를 눌러 회차가 사라졌으면 멈춘다.
    if(!state.episodes.some(e=>e.id===id)){setProgress(id,null);return}
    ep={...ep,lines};done+=batch.length;
    await saveEpisode(ep);setProgress(id,{done,total});
   }
   ep={...ep,status:'ready'};await saveEpisode(ep);setProgress(id,null);
  }catch(e){
   if(state.episodes.some(x=>x.id===id))await saveEpisode({...ep,status:'failed'});
   setProgress(id,{done,total,error:e instanceof Error&&e.message?e.message:'음성을 만들지 못했어요. 다시 만들기를 눌러 주세요.'});
   throw e;
  }
 })().finally(()=>running.delete(id));
 running.set(id,job);
 return job;
}
