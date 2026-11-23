import type {Audio as AudioType} from 'expo-av';
import type {JapaneseNote} from './japaneseDeck';
import {RADIO_GAP_MS,type RadioContent,type RadioStep} from './commuteRadio';
import {playbackAudioMode,setRadioKeepsAudioAlive} from './focusNoise';
import {cachedRemoteAudio} from './remoteStudyAudio';
import {resolveStudyAudio} from './studyAudio';
import {createRadioMediaControls,type RadioMediaSession} from './radioMediaControls';
export type RadioStatus='idle'|'playing'|'paused';
type Source=Parameters<typeof AudioType.Sound.createAsync>[0];
const av=():typeof AudioType=>require('expo-av').Audio;
/** Keep the voice's pitch when the speed changes: iOS otherwise defaults to Varispeed (faster = higher, like a sped-up record). Spectral (High) is the best algorithm for speech. */
export const speechPitch=()=>av().PitchCorrectionQuality?.High;
export const RADIO_RATES=[0.8,1,1.2,1.5,1.75,2] as const;
let status:RadioStatus='idle',index=0,queue:RadioStep[]=[],notes:ReadonlyMap<string,JapaneseNote>=new Map();
let clip:AudioType.Sound|null=null,keep:AudioType.Sound|null=null,between=false,run=0,rate=1,loading=false,error:string|null=null,keepFailed=false;
let commands:Promise<void>=Promise.resolve();
let content:RadioContent='both';
let repeat=false,finishedClipThisPass=false;
let sessionActive=false;
let media:RadioMediaSession|null=null,mediaPlaying=false;
let watchdog:ReturnType<typeof setInterval>|null=null,lastProgress=0,lastPosition=-1,reloadOnResume=false;
export const RADIO_STALL_MS=6000;
let keepSource:Source=require('../../assets/sounds/noise/white.m4a');
const listeners=new Set<()=>void>();
export type RadioSnapshot={status:RadioStatus;index:number;total:number;card:number;cards:number;step:RadioStep|null;rate:number;content:RadioContent;repeat:boolean;loading:boolean;error:string|null;keepFailed:boolean};
let snapshot:RadioSnapshot={status,index,total:0,card:0,cards:0,step:null,rate,content,repeat,loading,error,keepFailed};
export function radioCardPlace(steps:readonly RadioStep[],at:number){const seen=new Set<string>();let card=0;steps.forEach((s,i)=>{seen.add(s.noteId);if(i<=at)card=seen.size});return {card,cards:seen.size}}
function changed(){
 snapshot={status,index,total:queue.length,...radioCardPlace(queue,index),step:queue[index]??null,rate,content,repeat,loading,error,keepFailed};
 media?.update({status,playing:mediaPlaying,loading,title:queue[index]?.front??'통근 라디오',episode:`통근 라디오 · ${index+1}/${queue.length}`,index,total:queue.length,rate});
 listeners.forEach(fn=>fn());
}
export const radioState=()=>snapshot;
export function setRadioRepeat(value:boolean){repeat=value;changed()}
export function subscribeRadio(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn)}}
/** Serialize native commands: a late pause cannot silence a newer resume. */
function command(task:()=>Promise<void>){const work=commands.catch(()=>{}).then(task);commands=work;return work}
async function mediaTransport(action:()=>Promise<void>,expected:RadioStatus){
 const before=[clip,keep].filter((sound):sound is AudioType.Sound=>sound!==null);
 const work=action(),token=run;await work;if(token!==run||status!==expected)return false;
 const sounds=expected==='playing'?(clip?[clip]:[]):before;if(expected==='playing'&&!sounds.length)return false;
 let results;
 try{results=await Promise.all(sounds.map(sound=>sound.getStatusAsync()))}catch{if(token===run){error='재생 상태를 확인하지 못했어요. 앱에서 확인해 주세요.';changed()}return false}
 const success=token===run&&status===expected&&results.every(s=>expected==='playing'?s.isLoaded&&s.isPlaying:!s.isLoaded||!s.isPlaying);
 if(!success&&token===run&&expected==='paused'&&clip){const actual=results[sounds.indexOf(clip)];if(actual?.isLoaded&&actual.isPlaying){await command(async()=>{if(token===run)await alive(true)});if(token!==run)return false;status='playing';mediaPlaying=true;loading=false;error='일시정지하지 못했어요. 다시 눌러 주세요.';watch(clip,index,token);startWatchdog(clip,token);changed()}}
 return success;
}
async function alive(value:boolean){
 setRadioKeepsAudioAlive(value,'commute-radio');
 // A disabled guard may stop an unused player where the AV native module is unavailable.
 if(!value&&!sessionActive)return;sessionActive=value;
 try{await av().setAudioModeAsync({...playbackAudioMode(),...(value?{interruptionModeIOS:1}:{})})}catch{/* individual sound loads report playback failure */}
}
async function unload(sound:AudioType.Sound|null){if(sound){sound.setOnPlaybackStatusUpdate(null);await sound.pauseAsync().catch(()=>{});await sound.unloadAsync().catch(()=>{})}}
function stopWatchdog(){if(watchdog!==null){clearInterval(watchdog);watchdog=null}}
async function clearSounds(){stopWatchdog();mediaPlaying=false;const old=clip,oldKeep=keep;clip=keep=null;await unload(old);await unload(oldKeep)}
function startWatchdog(sound:AudioType.Sound,token:number){
 stopWatchdog();lastProgress=Date.now();
 watchdog=setInterval(()=>{
  if(token!==run||clip!==sound||status!=='playing'){stopWatchdog();return}
  if(loading||between||Date.now()-lastProgress<RADIO_STALL_MS)return;
  reloadOnResume=true;error='재생이 멈췄어요. 이어 듣기로 현재 녹음을 다시 재생해 주세요.';void pauseRadio();
 },2000);
}
async function ensureKeep(token:number){
 try{if(!keep){const {sound}=await av().Sound.createAsync(keepSource,{shouldPlay:false,isLooping:true,volume:0});if(token!==run){await unload(sound);return}keep=sound}await keep.playAsync()}
 catch{if(token===run){keepFailed=true;changed()}}
}
async function sourceFor(step:RadioStep){const note=notes.get(step.noteId);return note?resolveStudyAudio(note,step.kind)??await cachedRemoteAudio(note,step.kind).catch(()=>null):null}
/** 끝나면 다음 녹음으로. 듣는 중에 앞쪽 녹음이 빠지면(skipRadioNote) 자리가 당겨지므로 끝난 순간의 index를 쓴다(이 녹음이 도는 동안 index는 at). */
function watch(sound:AudioType.Sound,_at:number,token:number){
 lastPosition=-1;lastProgress=Date.now();
 sound.setOnPlaybackStatusUpdate(s=>{
  if(token!==run||clip!==sound||status!=='playing')return;
  if(s.isLoaded&&typeof s.isPlaying==='boolean'){mediaPlaying=s.isPlaying;changed()}
  if(s.isLoaded&&(s.positionMillis!==lastPosition||s.isBuffering)){lastPosition=s.positionMillis;lastProgress=Date.now()}
  if(s.isLoaded?s.didJustFinish:!!s.error){
   if(s.isLoaded)finishedClipThisPass=true;
   stopWatchdog();sound.setOnPlaybackStatusUpdate(null);clip=null;between=true;mediaPlaying=false;loading=true;changed();void unload(sound);
   setTimeout(()=>{if(token===run&&status==='playing')void command(()=>playFrom(index+1,token))},RADIO_GAP_MS);
  }else if(s.isLoaded&&!loading&&!s.isPlaying&&!s.isBuffering&&s.shouldPlay===false){void pauseRadio()}
 });
}
async function playFrom(start:number,token:number){
 let failed=false;
 for(let i=start;i<queue.length;i++){
  if(token!==run)return;index=i;between=false;loading=true;mediaPlaying=false;changed();
  const source=await sourceFor(queue[i]);if(token!==run)return;if(source===null)continue;
  let sound:AudioType.Sound|null=null;
  try{
   ({sound}=await av().Sound.createAsync(source,{shouldPlay:false,rate,shouldCorrectPitch:true,pitchCorrectionQuality:speechPitch(),volume:1,isMuted:false}));
   if(token!==run){await unload(sound);return}clip=sound;watch(sound,i,token);
   const result=await sound.playAsync();if(token!==run)return;mediaPlaying=!!(result?.isLoaded&&result.isPlaying);loading=false;error=null;reloadOnResume=false;startWatchdog(sound,token);changed();return;
  }catch{failed=true;if(clip===sound)clip=null;await unload(sound)}
 }
 if(token!==run)return;
 // A pass can end after skipping an unavailable tail. Only loop if something actually finished.
 if(repeat&&finishedClipThisPass){finishedClipThisPass=false;return playFrom(0,token)}
 status='idle';queue=[];index=0;loading=false;between=false;if(failed)error='녹음을 재생하지 못했어요. 다시 시작해 주세요.';await clearSounds();await alive(false);changed();
}
/** Listening does not change study progress or rewards. */
export function startRadio(steps:RadioStep[],byNote:ReadonlyMap<string,JapaneseNote>,keepalive:Source=require('../../assets/sounds/noise/white.m4a'),options:{content?:RadioContent}={}){
 content=options.content??'both';
 finishedClipThisPass=false;
 const token=++run;stopWatchdog();media?.clear();media=steps.length?createRadioMediaControls('commute-radio',{
  play:()=>mediaTransport(resumeRadio,'playing'),pause:()=>mediaTransport(pauseRadio,'paused'),
  next:()=>mediaTransport(()=>seekRadio(index+1),'playing'),previous:()=>mediaTransport(()=>seekRadio(index-1),'playing'),stop:()=>mediaTransport(stopRadio,'idle')}):null;
 const mediaSession=media;
 queue=[...steps];notes=new Map(byNote);keepSource=keepalive;index=0;between=false;reloadOnResume=false;status=steps.length?'playing':'idle';loading=!!steps.length;mediaPlaying=false;error=null;keepFailed=false;changed();
 return command(async()=>{
  try{await mediaSession?.ready}catch{if(token===run){status='idle';loading=false;error='이전 라디오를 멈추지 못했어요. 다시 시작해 주세요.';changed()}return}
  await clearSounds();if(token!==run)return;if(!steps.length){await alive(false);changed();return}await alive(true);if(token!==run)return;
  await ensureKeep(token);
  await playFrom(0,token);
 });
}
export function pauseRadio(){
 if(status!=='playing')return Promise.resolve();const token=++run;stopWatchdog();status='paused';loading=false;mediaPlaying=false;if(!reloadOnResume)error=null;changed();
 return command(async()=>{if(token!==run)return;await clip?.pauseAsync().catch(()=>{});await keep?.pauseAsync().catch(()=>{});await alive(false)});
}
export function resumeRadio(){
 if(status!=='paused')return Promise.resolve();const token=++run;status='playing';loading=true;mediaPlaying=false;error=null;changed();
 return command(async()=>{
  if(token!==run)return;await alive(true);if(token!==run)return;await ensureKeep(token);if(token!==run)return;
  if(clip&&!between&&!reloadOnResume){const current=clip;watch(current,index,token);try{const result=await current.playAsync();if(token===run){mediaPlaying=!!(result?.isLoaded&&result.isPlaying);loading=false;startWatchdog(current,token);changed()}return}catch{await unload(current);if(clip===current)clip=null;if(token!==run)return}}
  if(clip){const old=clip;clip=null;await unload(old);if(token!==run)return}
  await playFrom(between?index+1:index,token);
 });
}
export function stopRadio(){
 const token=++run;stopWatchdog();status='idle';index=0;queue=[];between=false;loading=false;mediaPlaying=false;error=null;media?.clear();media=null;changed();
 return command(async()=>{if(token!==run)return;await clearSounds();await alive(false);changed()});
}
/** Remote previous/next navigate one actual word/example recording; the queue and learned records are unchanged. */
export function seekRadio(to:number){
 if(status==='idle'||to<0||to>=queue.length)return Promise.resolve();
 const token=++run;stopWatchdog();index=to;status='playing';loading=true;mediaPlaying=false;error=null;reloadOnResume=false;changed();
 return command(async()=>{if(token!==run)return;await alive(true);if(token!==run)return;await ensureKeep(token);if(token!==run)return;
  const old=clip;clip=null;await unload(old);if(token===run)await playFrom(to,token);
 });
}
export function setRadioRate(value:number){
 if(!(RADIO_RATES as readonly number[]).includes(value))return Promise.resolve();rate=value;changed();
 return command(async()=>{try{await clip?.setRateAsync(rate,true,speechPitch())}catch{error='배속을 바꾸지 못했어요. 다시 시작하면 적용돼요.';changed()}});
}
/**
 * #JHKTB: 음성이 이상한 단어를 지금 듣는 순서에서 뺀다(그 노트의 단어·예문 녹음 모두). 지금 그 단어를 듣는 중이면 바로 다음 단어로 넘어간다.
 * 남은 녹음이 없으면 그만 듣는다. 학습 기록은 바꾸지 않는다.
 */
export function skipRadioNote(noteId:string){
 if(status==='idle'||!queue.some(s=>s.noteId===noteId))return Promise.resolve();
 const current=queue[index],kept=queue.filter(s=>s.noteId!==noteId),to=queue.slice(0,index).filter(s=>s.noteId!==noteId).length;
 if(current&&current.noteId!==noteId){queue=kept;index=to;changed();return Promise.resolve()}
 if(to>=kept.length)return stopRadio();
 queue=kept;
 if(status==='paused'){++run;index=to;between=false;reloadOnResume=true;changed();return Promise.resolve()}
 return seekRadio(to);
}
