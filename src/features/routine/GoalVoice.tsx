import React,{useEffect,useRef,useState} from 'react';
import {View} from 'react-native';
import {Audio} from 'expo-av';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {GOAL_VOICE_SECONDS,discardGoalVoiceTake,goalVoiceSupported,goalVoiceUri} from '../../lib/goalVoice';
import {useShowcase} from '../../lib/showcase';
import {space} from '../../theme/tokens';
import {FeatureBoundary} from './FeatureBoundary';
import {Action,Copy,Link,Notice} from './ui';

/**
 * BL-64: 목표 이유를 내 목소리로 (lib/goalVoice.ts). 폼은 녹음만 들고 있다가 목표를 저장할 때 파일로 둔다.
 * keep: 손대지 않음, take: 새로 녹음함(저장 때 바꿈), remove: 저장 때 지움.
 */
export type GoalVoiceChoice={kind:'keep'}|{kind:'take';uri:string}|{kind:'remove'};

/** 눌러야만 한 번 튼다. 다 들으면 내려놓는다. */
function usePlayer(){
 const sound=useRef<Audio.Sound|null>(null),[playing,setPlaying]=useState(false);
 const stop=async()=>{const s=sound.current;sound.current=null;setPlaying(false);if(s){try{await s.stopAsync();}catch{}try{await s.unloadAsync();}catch{}}};
 const play=async(uri:string)=>{
  await stop();
  await Audio.setAudioModeAsync({allowsRecordingIOS:false,playsInSilentModeIOS:true});
  const {sound:s}=await Audio.Sound.createAsync({uri},{shouldPlay:true});
  sound.current=s;setPlaying(true);
  s.setOnPlaybackStatusUpdate(status=>{if('didJustFinish' in status&&status.didJustFinish)void stop();});
 };
 useEffect(()=>()=>{void stop();},[]);
 return {playing,play:(uri:string)=>play(uri).catch(()=>setPlaying(false)),stop};
}

const useVoiceOn=()=>{const switches=useFeatureSwitches(),showcase=useShowcase();return !!switches.goalVoice&&!showcase&&goalVoiceSupported();};

/** 목표 폼의 녹음 줄. 15초가 되면 저절로 멈춘다. 저장하지 않고 나가면 녹음은 버린다. */
export function GoalVoiceField({goalId,value,onChange}:{goalId?:string;value:GoalVoiceChoice;onChange:(v:GoalVoiceChoice)=>void}){
 if(!useVoiceOn())return null;
 return <FeatureBoundary name="goal-voice-field" fallback={null}><VoiceField goalId={goalId} value={value} onChange={onChange}/></FeatureBoundary>;
}
function VoiceField({goalId,value,onChange}:{goalId?:string;value:GoalVoiceChoice;onChange:(v:GoalVoiceChoice)=>void}){
 const saved=goalId?goalVoiceUri(goalId):null,current=value.kind==='take'?value.uri:value.kind==='keep'?saved:null;
 const rec=useRef<Audio.Recording|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),latest=useRef(value);latest.current=value;
 const [startedAt,setStartedAt]=useState<number|null>(null),[now,setNow]=useState(Date.now()),[error,setError]=useState('');
 const player=usePlayer();
 useEffect(()=>{if(startedAt===null)return;const id=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(id);},[startedAt]);
 const stop=async(keep:boolean)=>{
  if(timer.current){clearTimeout(timer.current);timer.current=null;}
  const r=rec.current;rec.current=null;setStartedAt(null);if(!r)return;
  try{await r.stopAndUnloadAsync();}catch{}
  try{await Audio.setAudioModeAsync({allowsRecordingIOS:false});}catch{}
  const uri=r.getURI();if(!uri)return;
  if(!keep){discardGoalVoiceTake(uri);return;}
  const old=latest.current;if(old.kind==='take')discardGoalVoiceTake(old.uri);
  onChange({kind:'take',uri});
 };
 const start=async()=>{
  setError('');await player.stop();
  try{
   const perm=await Audio.requestPermissionsAsync();
   if(!perm.granted){setError('마이크 권한이 꺼져 있어요. 아이폰 설정에서 켜 주세요.');return;}
   await Audio.setAudioModeAsync({allowsRecordingIOS:true,playsInSilentModeIOS:true});
   const {recording}=await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
   rec.current=recording;setStartedAt(Date.now());setNow(Date.now());
   timer.current=setTimeout(()=>void stop(true),GOAL_VOICE_SECONDS*1000);
  }catch{setError('녹음을 시작하지 못했어요. 다시 해 주세요.');try{await Audio.setAudioModeAsync({allowsRecordingIOS:false});}catch{}}
 };
 // 화면을 떠나면 녹음 중인 것은 버린다(저장 전 녹음은 GoalForm이 버린다).
 useEffect(()=>()=>{void stop(false);},[]);
 const seconds=startedAt===null?0:Math.min(GOAL_VOICE_SECONDS,Math.floor((now-startedAt)/1000));
 return <View testID="goal-voice-field" style={{gap:space.xs}}>
  <Copy variant="caption" weight="700" muted>{`이유를 내 목소리로 (선택 · ${GOAL_VOICE_SECONDS}초)`}</Copy>
  <Copy variant="caption" muted>녹음은 우리 서버로는 보내지 않아요. 이 폰(과 아이폰 자체 백업)에만 있어요. 긴급 해제 화면에서 누르면 들려요.</Copy>
  {startedAt!==null?<Action dot label={`녹음 중 ${seconds}초 / ${GOAL_VOICE_SECONDS}초 · 멈추기`} onPress={()=>void stop(true)}/>
  :current?<View style={{flexDirection:'row',flexWrap:'wrap',gap:space.md}}>
   <Link label={player.playing?'그만 듣기':'들어 보기'} onPress={()=>void(player.playing?player.stop():player.play(current))}/>
   <Link label="다시 녹음" onPress={()=>void start()}/>
   <Link muted label="지우기" onPress={()=>{void player.stop();if(value.kind==='take')discardGoalVoiceTake(value.uri);onChange(saved?{kind:'remove'}:{kind:'keep'});}}/>
  </View>
  :<Action secondary label="녹음 시작" onPress={()=>void start()}/>}
  {error?<Notice tone="error">{error}</Notice>:null}
 </View>;
}

/** 긴급 해제 카드의 듣기 줄. 목소리가 없으면 아무것도 그리지 않는다. 저절로 틀지 않는다. */
export function GoalVoicePlay({goalId}:{goalId:string}){
 if(!useVoiceOn())return null;
 return <FeatureBoundary name="goal-voice-play" fallback={null}><VoicePlay goalId={goalId}/></FeatureBoundary>;
}
function VoicePlay({goalId}:{goalId:string}){
 const uri=goalVoiceUri(goalId),player=usePlayer();
 if(!uri)return null;
 return <Link label={player.playing?'그만 듣기':'내 목소리로 이유 듣기'} onPress={()=>void(player.playing?player.stop():player.play(uri))}/>;
}
