import {Platform} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import type {AVPlaybackStatus} from 'expo-av';
import {playbackAudioMode} from './focusNoise';
import {claimStudyAudio,registerStudyAudio} from './studyAudioFocus';
import type {SpeakingLanguage} from './speakingTopics';

/**
 * 11/16 질문 읽어 주기. 서버 목소리(speaking-coach mode 'speak')로 만든 mp3를 (언어 + 질문 글 그대로)마다 기기 캐시에 둔다.
 * 같은 질문을 다시 듣거나 다시 답할 때는 서버를 부르지 않는다. 캐시는 최근 200개·20MB까지, 넘으면 오래된 것부터 지운다.
 */
export const QV_MAX_FILES=200,QV_MAX_BYTES=20*1024*1024;
const DIR_NAME='question-voice/';
/** cyrb53: 짧고 빠른 64비트 섞기(보안용 아님, 파일 이름용). */
function mix(str:string,seed:number):string{
 let h1=0xdeadbeef^seed,h2=0x41c6ce57^seed;
 for(let i=0;i<str.length;i++){const ch=str.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677)}
 h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
 h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
 return (h2>>>0).toString(16).padStart(8,'0')+(h1>>>0).toString(16).padStart(8,'0');
}
/** 캐시 파일 이름: 언어와 질문 글(그대로, 한 글자라도 다르면 다른 파일). */
export function questionVoiceName(language:SpeakingLanguage,text:string):string{
 const key=language+'\u001f'+text;
 return 'qv-'+language.slice(0,2)+'-'+mix(key,1)+mix(key,7)+'.mp3';
}
export type CachedVoice={name:string;size:number;at:number};
/** 지울 파일 이름: 새것부터 남기다가 개수나 크기 상한을 넘는 것부터 모두(오래된 쪽). keep은 늘 남긴다. */
export function pruneQuestionVoices(files:CachedVoice[],keep?:string,maxFiles=QV_MAX_FILES,maxBytes=QV_MAX_BYTES):string[]{
 const sorted=[...files].sort((a,b)=>b.at-a.at||(a.name<b.name?-1:1));
 const kept=sorted.find(f=>f.name===keep);
 let count=kept?1:0,bytes=kept?kept.size:0;const drop:string[]=[];
 for(const f of sorted){
  if(f.name===keep)continue;
  if(count+1>maxFiles||bytes+f.size>maxBytes){drop.push(f.name);continue}
  count++;bytes+=f.size;
 }
 return drop;
}
type Fetcher=(text:string,language:SpeakingLanguage)=>Promise<string|null>;
const serverVoice:Fetcher=(text,language)=>(require('./speakingApi') as typeof import('./speakingApi')).askQuestionSpeech(text,language);
const dirUri=()=>FileSystem.cacheDirectory?FileSystem.cacheDirectory+DIR_NAME:null;
async function prune(dir:string,keep:string){
 try{
  const names=(await FileSystem.readDirectoryAsync(dir)).filter(n=>n.endsWith('.mp3'));
  const files:CachedVoice[]=[];
  for(const name of names){try{const i=await FileSystem.getInfoAsync(dir+name);if(i.exists)files.push({name,size:i.size??0,at:i.modificationTime??0})}catch{}}
  for(const name of pruneQuestionVoices(files,keep))await FileSystem.deleteAsync(dir+name,{idempotent:true}).catch(()=>{});
 }catch{/* 캐시 정리 실패는 무시 */}
}
const pending=new Map<string,Promise<string|null>>();
/** 질문 음성 파일 주소. 캐시에 있으면 그대로, 없으면 서버에 한 번 묻고 저장한다. 못 받으면 null(조용히 소리 없음). */
export async function questionVoiceUri(text:string,language:SpeakingLanguage='ko-KR',fetcher:Fetcher=serverVoice):Promise<string|null>{
 const dir=dirUri();if(Platform.OS==='web'||!dir||!text.trim())return null;
 const name=questionVoiceName(language,text),path=dir+name;
 const already=pending.get(name);if(already)return already;
 const task=(async()=>{
  try{const info=await FileSystem.getInfoAsync(path);if(info.exists&&(info.size??0)>100)return path}catch{}
  let audio:string|null=null;try{audio=await fetcher(text,language)}catch{}
  if(!audio)return null;
  try{
   await FileSystem.makeDirectoryAsync(dir,{intermediates:true}).catch(()=>{});
   await FileSystem.writeAsStringAsync(path,audio,{encoding:FileSystem.EncodingType.Base64});
  }catch{return null}
  void prune(dir,name);
  return path;
 })();
 pending.set(name,task);
 try{return await task}finally{pending.delete(name)}
}

export type QuestionVoiceState='idle'|'loading'|'playing'|'failed';
type Sound={playAsync:()=>Promise<unknown>;unloadAsync:()=>Promise<unknown>};
type Loader=(uri:string,onDone:()=>void)=>Promise<Sound>;
const loadSound:Loader=async(uri,onDone)=>{
 const A=(require('expo-av') as typeof import('expo-av')).Audio;
 await A.setAudioModeAsync(playbackAudioMode()); // 음성 인식 뒤(녹음 모드)에도 스피커로 나오게
 const {sound}=await A.Sound.createAsync({uri},{shouldPlay:false},(st:AVPlaybackStatus)=>{if(!st.isLoaded){if(st.error)onDone();return}if(st.didJustFinish)onDone()});
 return sound;
};
/**
 * 질문 읽기 하나. 학습 소리와 같은 한 줄(studyAudioFocus)을 쓴다: 마이크를 열면(startSpeakingCapture가 줄을 가져감) 바로 멈추고,
 * 다른 녹음 듣기를 누르면 멈춘다. stop은 받아 오는 중·불러오는 중·재생 중 어느 때든 소리를 남기지 않는다.
 */
export function createQuestionVoice(owner:symbol,onState:(s:QuestionVoiceState)=>void,deps:{resolve?:(text:string,language:SpeakingLanguage)=>Promise<string|null>;load?:Loader}={}){
 const resolve=deps.resolve??((t,l)=>questionVoiceUri(t,l)),load=deps.load??loadSound;
 let epoch=0,sound:Sound|null=null;
 const unload=async()=>{const s=sound;sound=null;if(s)await s.unloadAsync().catch(()=>{})};
 const stop=async()=>{epoch++;onState('idle');await unload()};
 const unregister=registerStudyAudio(owner,stop);
 const play=async(text:string,language:SpeakingLanguage)=>{
  const token=++epoch;await unload();
  if(token!==epoch)return;
  onState('loading');
  let uri:string|null=null;try{uri=await resolve(text,language)}catch{}
  if(token!==epoch)return;
  if(!uri){onState('failed');return}
  try{
   await claimStudyAudio(owner);if(token!==epoch)return;
   const s=await load(uri,()=>{if(token===epoch){onState('idle');void unload()}});
   if(token!==epoch){await s.unloadAsync().catch(()=>{});return}
   sound=s;onState('playing');await s.playAsync();
  }catch{if(token===epoch){onState('failed');void unload()}}
 };
 return {play,stop,dispose:()=>{unregister();epoch++;void unload()}};
}
/** 라디오(긴 라디오·통근 라디오)가 재생 중이면 질문을 저절로 읽지 않는다(버튼으로는 들을 수 있다). */
export function radioPlayingNow():boolean{
 try{if((require('./longRadioPlayer') as typeof import('./longRadioPlayer')).longRadioState().status==='playing')return true}catch{}
 try{if((require('./commuteRadioPlayer') as typeof import('./commuteRadioPlayer')).radioState().status==='playing')return true}catch{}
 return false;
}
