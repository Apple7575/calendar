import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {Audio} from 'expo-av';
import {useFocusEffect} from '@react-navigation/native';
import {playbackAudioMode} from '../../lib/focusNoise';
import {deleteAudioFile,openAudioFile} from './challengeAudioFile';

type Playing={path:string;sound:Audio.Sound;close:()=>void};
type Phase='idle'|'starting'|'recording'|'stopping';
const restoreAudio=()=>Audio.setAudioModeAsync(playbackAudioMode()).catch(()=>{});
const discard=(uri:string|null)=>{if(uri)void deleteAudioFile(uri).catch(()=>{})};

export function useChallengeAudio(){
 const [phase,setPhase]=useState<Phase>('idle'),[draft,setDraft]=useState<string>(),[playing,setPlaying]=useState<string>(),[error,setError]=useState('');
 const phaseRef=useRef<Phase>('idle'),recording=useRef<Audio.Recording|undefined>(undefined),draftRef=useRef<string|undefined>(undefined),player=useRef<Playing|undefined>(undefined);
 const recordGeneration=useRef(0),playGeneration=useRef(0);
 const updatePhase=useCallback((next:Phase)=>{phaseRef.current=next;setPhase(next)},[]);
 const stopPlayback=useCallback(async()=>{
  playGeneration.current++;
  const current=player.current;
  player.current=undefined;
  setPlaying(undefined);
  if(current){await current.sound.unloadAsync().catch(()=>{});current.close()}
 },[]);
 const discardDraft=useCallback(()=>{
  discard(draftRef.current??null);
  draftRef.current=undefined;
  setDraft(undefined);
 },[]);

 const interrupt=useCallback(()=>{
  recordGeneration.current++;
  const active=recording.current;
  recording.current=undefined;
  updatePhase('idle');
  if(active)void active.stopAndUnloadAsync().catch(()=>{}).then(()=>discard(active.getURI())).finally(restoreAudio);
  void stopPlayback();
 },[stopPlayback,updatePhase]);

 useFocusEffect(useCallback(()=>{
  const subscription=AppState.addEventListener('change',state=>{if(state==='background')interrupt()});
  return()=>{subscription.remove();interrupt()};
 },[interrupt]));
 useEffect(()=>()=>{discard(draftRef.current??null)},[]);

 const start=async()=>{
  if(phaseRef.current!=='idle'||draftRef.current)return;
  const ticket=++recordGeneration.current;
  updatePhase('starting');
  setError('');
  try{
   await stopPlayback();
   const permission=await Audio.requestPermissionsAsync();
   if(ticket!==recordGeneration.current)return;
   if(!permission.granted)throw new Error('기기 설정에서 마이크 권한을 허용해 주세요.');
   await Audio.setAudioModeAsync({...playbackAudioMode(),allowsRecordingIOS:true,staysActiveInBackground:false});
   if(ticket!==recordGeneration.current){await restoreAudio();return;}
   const {recording:created}=await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
   if(ticket!==recordGeneration.current){await created.stopAndUnloadAsync().catch(()=>{});discard(created.getURI());await restoreAudio();return;}
   recording.current=created;
   updatePhase('recording');
  }catch(e){
   if(ticket===recordGeneration.current){await restoreAudio();if(ticket===recordGeneration.current){updatePhase('idle');setError(e instanceof Error?e.message:'녹음을 시작하지 못했어요.')}}
  }
 };

 const finish=async()=>{
  const active=recording.current;
  if(!active||phaseRef.current!=='recording')return;
  const ticket=recordGeneration.current;
  recording.current=undefined;
  updatePhase('stopping');
  try{
   await active.stopAndUnloadAsync();
   const next=active.getURI();
   if(ticket!==recordGeneration.current){discard(next);return;}
   if(!next)throw new Error('녹음 파일을 만들지 못했어요.');
   draftRef.current=next;
   setDraft(next);
  }catch{if(ticket===recordGeneration.current)setError('녹음을 마치지 못했어요. 다시 시도해 주세요.');}
  finally{await restoreAudio();if(ticket===recordGeneration.current)updatePhase('idle');}
 };

 const play=async(path:string)=>{
  if(phaseRef.current!=='idle')return;
  const previous=player.current?.path;
  const stopped=stopPlayback();
  const ticket=playGeneration.current;
  await stopped;
  if(previous===path||ticket!==playGeneration.current)return;
  setError('');
  let opened:Awaited<ReturnType<typeof openAudioFile>>|undefined;
  try{
   opened=await openAudioFile(path);
   const {sound}=await Audio.Sound.createAsync({uri:opened.uri});
   if(ticket!==playGeneration.current){await sound.unloadAsync().catch(()=>{});opened.close();return;}
   player.current={path,sound,close:opened.close};
   setPlaying(path);
   sound.setOnPlaybackStatusUpdate(status=>{if(status.isLoaded&&status.didJustFinish&&player.current?.sound===sound)void stopPlayback()});
   await sound.playAsync();
  }catch{
   if(ticket===playGeneration.current){void stopPlayback();setError('녹음을 재생하지 못했어요.');}
   opened?.close();
  }
 };
 return {phase,draft,playing,error,start,finish,play,stopPlayback,discardDraft};
}
