import React,{useEffect,useRef,useState} from 'react';
import {AppState,Platform,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import type {AVPlaybackStatus} from 'expo-av';
import type {AttemptAudio} from '../../lib/speakingArchive';
import {playbackAudioMode} from '../../lib/focusNoise';
import {claimStudyAudio,registerStudyAudio} from '../../lib/studyAudioFocus';
import {audioUri} from '../../lib/speakingArchiveStore';
import {space} from '../../theme/tokens';
import {Action,Copy} from './ui';
import {SpeakPill} from './speaking/SpeakingRows';

type Sound={unloadAsync:()=>Promise<unknown>;playAsync:()=>Promise<unknown>};
/** Only one recording plays at a time across the app: starting one stops the other. */
let active:{stop:()=>void}|null=null;
const clock=(ms:number)=>{const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};

/** Plays an attempt's recording pieces in order (Apple cuts a recording every minute). Press again to stop. */
export function SpeakingAudioButton({audio,label='내 목소리 듣기',pill,text}:{audio?:AttemptAudio[];label?:string;/** 말하기 새 디자인: 흰 알약(white) · 옅은 알약(soft) */pill?:'white'|'soft';/** 알약에 보이는 글(예: "▶ 2:10"). 접근성 이름은 label */text?:string}){
 const [playing,setPlaying]=useState(false),[elapsed,setElapsed]=useState(0),[error,setError]=useState('');
 const run=useRef<{token:number;sound:Sound|null}>({token:0,sound:null}),stopRef=useRef<()=>void>(()=>{});
 const me=useRef<{stop:()=>void}>(null as any);
 if(!me.current)me.current={stop:()=>stopRef.current()}; // stable identity: the 'active' check compares it
 const owner=useRef(Symbol('speaking-audio')).current;
 const stop=()=>{
  run.current.token++;const s=run.current.sound;run.current.sound=null;
  if(s)void s.unloadAsync().catch(()=>{});
  if(active===me.current)active=null;
  setPlaying(false);
 };
 stopRef.current=stop;
 // leaving the screen or the app stops the playback, so it never runs under a new recording
 useFocusEffect(React.useCallback(()=>()=>{stopRef.current()},[]));
 useEffect(()=>{const sub=AppState.addEventListener('change',st=>{if(st!=='active')stopRef.current()});return()=>sub.remove()},[]);
 useEffect(()=>registerStudyAudio(owner,async()=>stopRef.current()),[owner]);
 useEffect(()=>()=>{run.current.token++;const s=run.current.sound;run.current.sound=null;if(s)void s.unloadAsync().catch(()=>{});if(active===me.current)active=null;},[]);
 const files=audio??[];
 if(!files.length)return null;
 if(Platform.OS==='web')return <Copy variant="caption" muted>녹음 듣기는 아이폰에서 할 수 있어요.</Copy>;
 const play=async()=>{
  if(playing){stop();return;}
  active?.stop();active=me.current;
  const token=++run.current.token;setError('');setElapsed(0);setPlaying(true);
  let A:typeof import('expo-av').Audio;
  try{A=require('expo-av').Audio;await claimStudyAudio(owner);await A.setAudioModeAsync(playbackAudioMode());}catch{if(token===run.current.token){setError('녹음을 재생하지 못했어요.');stop();}return;}
  let offset=0;
  for(const piece of files){
   if(token!==run.current.token)return;
   const uri=audioUri(piece.file);if(!uri)continue;
   const base=offset;let length=0;
   const ok=await new Promise<boolean>(resolve=>{
    let done=false;const end=(v:boolean)=>{if(!done){done=true;resolve(v);}};
    A.Sound.createAsync({uri},{shouldPlay:false},(st:AVPlaybackStatus)=>{
     if(token!==run.current.token){end(true);return;}
     if(!st.isLoaded){if(st.error)end(false);return;}
     length=st.durationMillis??st.positionMillis;setElapsed(base+st.positionMillis);
     if(st.didJustFinish)end(true);
    }).then(async({sound})=>{
     if(token!==run.current.token){await sound.unloadAsync().catch(()=>{});end(true);return;}
     run.current.sound=sound;await sound.playAsync();
    }).catch(()=>end(false));
   });
   const s=run.current.sound;run.current.sound=null;if(s)await s.unloadAsync().catch(()=>{});
   if(token!==run.current.token)return;
   if(!ok){setError('녹음 파일을 열지 못했어요.');break;}
   offset=base+length;
  }
  if(token===run.current.token)stop();
 };
 return <View style={{gap:space.xxs}}>
  {pill?<SpeakPill tone={pill} icon={playing?'stop':'play'} text={playing?'멈추기 · '+clock(elapsed):text??label} label={playing?'멈추기':label} onPress={()=>void play()}/>
  :<Action compact secondary icon={playing?'stop':'play'} label={playing?'멈추기 · '+clock(elapsed):label} onPress={()=>void play()}/>}
  {error?<Copy variant="caption" muted>{error}</Copy>:null}
 </View>;
}
