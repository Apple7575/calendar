import * as Speech from 'expo-speech';
import {Platform} from 'react-native';
import type {Audio as AudioType,AVPlaybackStatus} from 'expo-av';
import {longRadioAudio} from '../../../assets/radio/longRadioAudio';
import type {LongProgram} from '../../lib/longRadio';
import type {RadioPracticeLine} from './radioPodcast';
type DeviceSpeech=Pick<typeof Speech,'stop'|'getAvailableVoicesAsync'|'speak'>;
type Player=Pick<typeof AudioType,'Sound'>&{PitchCorrectionQuality?:{High?:any}};
type Sound=Pick<AudioType.Sound,'unloadAsync'|'playAsync'>;
type Events={onStart:()=>void;onDone:()=>void;onError:(message:string)=>void};
const av=():Player=>require('expo-av').Audio;

/** The recorded clip for this exact line: only a split N2 sentence (its own LongSentence) whose key is in n2SentenceAudio. Grouped paragraphs never borrow a clip. */
export function radioSentenceClip(program:LongProgram,line:RadioPracticeLine,clips:Record<string,number>=longRadioAudio):number|undefined{
 const item=program.sentences[line.parentIndex];
 if(!item||item.paragraph===undefined||!item.audio||line.text!==item.ja||!Object.prototype.hasOwnProperty.call(clips,item.audio))return undefined;
 return clips[item.audio];
}

/** One practice sentence: its own recorded clip when given (device TTS if that clip will not load), else installed Japanese system TTS. Never a slice of the grouped original. */
export function createRadioSentenceReader(api:DeviceSpeech=Speech,supported=Platform.OS==='ios',player:()=>Player=av){
 let epoch=0,clip:Sound|null=null;
 const unload=async()=>{const old=clip;clip=null;if(old)await old.unloadAsync().catch(()=>{})};
 /** Loads paused and plays only while this read is current, so a stop during load never leaks sound. false = could not load/start (caller falls back to TTS). */
 const playClip=async(source:number,token:number,events:Events,speed:number):Promise<boolean>=>{
  const A=player();let ready=false,ended=false;const early:{fn:(()=>void)|null}={fn:null};
  const finish=(fn:()=>void)=>{if(ended||token!==epoch)return;ended=true;if(!ready){early.fn=fn;return}void unload();fn()};
  let sound:Sound;
  try{({sound}=await A.Sound.createAsync(source,{shouldPlay:false,rate:speed,shouldCorrectPitch:true,pitchCorrectionQuality:A.PitchCorrectionQuality?.High},(status:AVPlaybackStatus)=>{
   if(!status.isLoaded){if(status.error)finish(()=>events.onError('문장 녹음을 재생하지 못했어요. 다시 시도해 주세요.'));return}
   if(status.didJustFinish)finish(events.onDone);
  }))}catch{return false}
  if(token!==epoch){await sound.unloadAsync().catch(()=>{});return true}
  clip=sound;try{await sound.playAsync()}catch{if(token!==epoch)return true;await unload();return false}
  if(token!==epoch)return true;
  ready=true;events.onStart();
  if(early.fn){const fn=early.fn;early.fn=null;await unload();if(token===epoch)fn()}
  return true;
 };
 return {
  stop:async()=>{epoch++;await Promise.all([api.stop(),unload()])},
  read:async(text:string,events:Events,source?:number,rate=1)=>{
   const speed=Number.isFinite(rate)&&rate>0?rate:1;
   if(source===undefined&&!supported)throw new Error('한 문장 기기 읽기는 아이폰에서 사용할 수 있어요.');
   if(!text.trim())throw new Error('읽을 문장이 없어요.');
   const token=++epoch;await api.stop();if(clip)await unload();if(token!==epoch)return;
   if(source!==undefined){if(await playClip(source,token,events,speed)||token!==epoch)return;if(!supported)throw new Error('문장 녹음을 열지 못했어요. 원본 구간 듣기를 이용해 주세요.')}
   const voices=await api.getAvailableVoicesAsync();if(token!==epoch)return;
   const voice=voices.find(v=>v.language.replace('_','-').toLowerCase()==='ja-jp'&&v.identifier.startsWith('com.apple.'));
   if(!voice)throw new Error('사용 가능한 일본어 기기 목소리가 없어요. 원본 구간 듣기를 이용해 주세요.');
   api.speak(text,{language:'ja-JP',voice:voice.identifier,rate:speed,useApplicationAudioSession:true,
    onStart:()=>{if(token===epoch)events.onStart()},
    onDone:()=>{if(token===epoch)events.onDone()},
    onStopped:()=>{if(token===epoch)events.onError('기기 읽기를 멈췄어요. 다시 시도해 주세요.')},
    onError:()=>{if(token===epoch)events.onError('일본어 기기 읽기를 시작하지 못했어요. 원본 구간 듣기를 이용해 주세요.')},
   });
  },
 };
}
