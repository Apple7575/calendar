// 링크 라디오 저장·만들기. 대본은 AsyncStorage, 문장 음성은 기기 문서 폴더(link-radio/<에피소드>/<문장>.mp3).
// 서버로는 영상 자막(또는 붙여 넣은 글)과 대본 문장만 보낸다. 만든 음성은 기기에만 둔다.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import {useSyncExternalStore} from 'react';
import {invokeHelper} from './aiHelper';
import {clipSource} from './learnLinkAI';
import {fetchYouTubeTranscript,youtubeVideoId} from './youtubeTranscript';
import {cleanLines,linesNeedingAudio,linesNeedingKo,linkLang,newLinkId,normalizeLinkScript,LINK_DEFAULT_COVER,linkAudioPath,migrateLinkEpisode,safeLinkName,type LinkCreateLang,type LinkCustomProgram,type LinkEpisode,type LinkLang,type LinkMinutes,type LinkProgramId} from './linkRadio';

const KEY='linkRadio.v1';
export const LINK_TTS_BATCH=10;
export type LinkProgress={done:number;total:number;error?:string};
type State={ready:boolean;episodes:LinkEpisode[];programs:LinkCustomProgram[];progress:Record<string,LinkProgress>;/** 링크 붙이기 화면에서 마지막에 고른 말(다음에 열 때 그대로). */createLang:LinkCreateLang};
let state:State={ready:false,episodes:[],programs:[],progress:{},createLang:'ja'};
const validLang=(v:unknown):LinkCreateLang=>v==='ko'||v==='en'?v:'ja';
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(fn=>fn());
const set=(next:Partial<State>)=>{state={...state,...next};emit()};
let loading:Promise<void>|null=null;

async function persist(){
 try{await AsyncStorage.setItem(KEY,JSON.stringify({episodes:state.episodes,programs:state.programs,createLang:state.createLang}));return true}catch{return false}
}
export function loadLinkRadio():Promise<void>{
 if(!loading)loading=(async()=>{
  try{
   const raw=await AsyncStorage.getItem(KEY);const saved=raw?JSON.parse(raw) as Partial<State>:{};
   // 앱이 꺼질 때 만들던 회차는 "편집 중"으로 돌려 다시 만들 수 있게 한다(이미 만든 음성은 남는다).
   // 예전 절대 경로 음성은 문서 폴더 기준 이름으로 바꿔 읽는다(앱 업데이트 뒤 폴더 경로가 바뀌어도 찾게).
   const episodes=(Array.isArray(saved.episodes)?saved.episodes:[]).map(migrateLinkEpisode).map(ep=>ep.status==='making'?{...ep,status:'draft' as const}:ep);
   set({ready:true,episodes,programs:Array.isArray(saved.programs)?saved.programs:[],createLang:validLang(saved.createLang)});
  }catch{set({ready:true})}
 })();
 return loading;
}
export function subscribeLinkRadio(fn:()=>void){listeners.add(fn);if(!state.ready)void loadLinkRadio();return()=>{listeners.delete(fn)}}
export const linkRadioState=()=>state;
export function useLinkRadio(){return useSyncExternalStore(subscribeLinkRadio,linkRadioState,linkRadioState)}
/** 테스트용 */
export function resetLinkRadio(next?:Partial<State>){state={ready:true,episodes:[],programs:[],progress:{},createLang:'ja',...next};loading=Promise.resolve();emit()}

/** 고른 말을 기억한다(일본어·한국어·영어). */
export async function setLinkCreateLang(lang:LinkCreateLang){if(state.createLang===lang)return;set({createLang:lang});await persist()}

export async function saveLinkEpisode(ep:LinkEpisode){
 const others=state.episodes.filter(e=>e.id!==ep.id);
 set({episodes:[...others,ep].sort((a,b)=>a.createdAt-b.createdAt)});await persist();
}
export async function deleteLinkEpisode(id:string){
 const removed=state.episodes.find(e=>e.id===id);
 if(!removed)return true;
 set({episodes:state.episodes.filter(e=>e.id!==id)});
 if(!await persist()){
  if(!state.episodes.some(e=>e.id===id))set({episodes:[...state.episodes,removed].sort((a,b)=>a.createdAt-b.createdAt)});
  return false;
 }
 const dir=episodeDir(id);if(dir)await FileSystem.deleteAsync(dir,{idempotent:true}).catch(()=>{});
 return true;
}
export async function addLinkProgram(title:string,cover=LINK_DEFAULT_COVER):Promise<LinkCustomProgram>{
 const program={id:newLinkId('p'),title:title.trim().slice(0,30)||'새 프로그램',cover};
 set({programs:[...state.programs,program]});await persist();return program;
}

// ---- 대본 만들기 ----
export type LinkSource={ok:true;title:string;text:string;videoUrl:string}|{ok:false;reason:'not_youtube'|'network'|'no_captions';title?:string};
/** 유튜브 자막을 가져온다. 실패하면 이유와 (알면) 제목. */
export async function fetchLinkSource(url:string):Promise<LinkSource>{
 if(!youtubeVideoId(url))return {ok:false,reason:'not_youtube'};
 const r=await fetchYouTubeTranscript(url).catch(()=>({ok:false as const,reason:'network' as const}));
 return r.ok?{ok:true,title:r.title,text:r.text,videoUrl:url}:{ok:false,reason:r.reason,title:'title' in r?r.title:undefined};
}
export async function draftLinkEpisode(input:{url:string;sourceTitle:string;sourceText:string;minutes:LinkMinutes;program:LinkProgramId;cover?:string;/** 없으면 일본어 */lang?:LinkLang}):Promise<LinkEpisode>{
 const en=input.lang==='en';
 const body=clipSource(input.sourceText);
 if(body.length<20)throw new Error('내용이 너무 짧아요. 기억나는 내용을 조금 더 붙여 넣어 주세요.');
 // 일본어는 예전과 똑같이 부른다(lang 없음). 영어만 lang:'en'.
 const raw=await invokeHelper<unknown>('radio_script',{title:input.sourceTitle.slice(0,200),sourceText:body,minutes:input.minutes,...(en?{lang:'en'}:{})});
 // 서버가 아직 영어를 모르면(옛 함수) 일본어 대본이 온다: 영어 회차로 저장하지 않고 알려 준다.
 if(en&&(raw as {lang?:unknown}|null)?.lang!=='en')throw new Error('영어 라디오는 아직 준비 중이에요. 조금 뒤에 다시 시도해 주세요.');
 const script=normalizeLinkScript(raw,en?'en':'ja');
 const ep:LinkEpisode={id:newLinkId('link'),program:input.program,title:script.titleKo,titleJa:script.titleJa,cover:input.cover??LINK_DEFAULT_COVER,
  sourceUrl:input.url,sourceTitle:input.sourceTitle,...(en?{lang:'en' as const}:{}),minutes:input.minutes,summary:script.summary,lines:script.lines,words:script.words,createdAt:Date.now(),status:'draft'};
 await saveLinkEpisode(ep);return ep;
}

// ---- 음성 만들기 ----
function episodeDir(id:string){return FileSystem.documentDirectory?`${FileSystem.documentDirectory}link-radio/${safeLinkName(id)}/`:null}
const running=new Map<string,Promise<void>>();
const setProgress=(id:string,p:LinkProgress|null)=>{const next={...state.progress};if(p)next[id]=p;else delete next[id];set({progress:next})};

/** 해석이 빈 문장은 AI로 채우고, 음성이 없는 문장만 10개씩 묶어 만든다. 화면을 나가도 계속 돈다. 같은 회차를 두 번 돌리지 않는다. */
export function makeLinkEpisode(id:string):Promise<void>{
 const already=running.get(id);if(already)return already;
 const job=(async()=>{
  const found=state.episodes.find(e=>e.id===id);if(!found)return;
  const dir=episodeDir(id);if(!dir)throw new Error('이 기기에서는 음성을 저장할 수 없어요.');
  const lang=linkLang(found),langInput=lang==='en'?{lang:'en'}:{};
  let ep:LinkEpisode={...found,lines:cleanLines(found.lines,lang),status:'making'};
  await saveLinkEpisode(ep);
  const missing=linesNeedingAudio(ep.lines),total=ep.lines.length;
  setProgress(id,{done:total-missing.length,total});
  try{
   const needKo=linesNeedingKo(ep.lines);
   if(needKo.length){
    const r=await invokeHelper<{ko?:unknown}>('radio_ko',{lines:needKo.map(i=>ep.lines[i].ja),...langInput});
    const ko=Array.isArray(r?.ko)?r.ko:[];
    ep={...ep,lines:ep.lines.map((l,i)=>{const at=needKo.indexOf(i);return at>=0&&typeof ko[at]==='string'?{...l,ko:String(ko[at]).slice(0,300)}:l})};
    await saveLinkEpisode(ep);
   }
   await FileSystem.makeDirectoryAsync(dir,{intermediates:true}).catch(()=>{});
   let done=total-missing.length;
   for(let start=0;start<missing.length;start+=LINK_TTS_BATCH){
    const batch=missing.slice(start,start+LINK_TTS_BATCH);
    const r=await invokeHelper<{audio?:unknown}>('radio_tts',{lines:batch.map(i=>({text:ep.lines[i].ja,speaker:ep.lines[i].speaker})),...langInput});
    const audio=Array.isArray(r?.audio)?r.audio:[];
    if(audio.length!==batch.length)throw new Error('음성을 다 받지 못했어요.');
    const lines=[...ep.lines];
    for(let k=0;k<batch.length;k++){
     const i=batch[k],name=linkAudioPath(id,lines[i].id);
     await FileSystem.writeAsStringAsync(`${FileSystem.documentDirectory}${name}`,String(audio[k]),{encoding:FileSystem.EncodingType.Base64});
     lines[i]={...lines[i],audio:name};
    }
    ep={...ep,lines};done+=batch.length;
    await saveLinkEpisode(ep);setProgress(id,{done,total});
   }
   ep={...ep,status:'ready'};await saveLinkEpisode(ep);setProgress(id,null);
  }catch(e){
   await saveLinkEpisode({...ep,status:'draft'});
   setProgress(id,{done:state.progress[id]?.done??0,total,error:e instanceof Error&&e.message?e.message:'음성을 만들지 못했어요. 다시 눌러 주세요.'});
   throw e;
  }
 })().finally(()=>running.delete(id));
 running.set(id,job);
 return job;
}
