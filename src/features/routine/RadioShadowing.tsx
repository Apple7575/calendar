import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AppState,Pressable,StyleSheet,Switch,Text,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Audio} from 'expo-av';
import type {LongProgram} from '../../lib/longRadio';
import {pauseLongRadio} from '../../lib/longRadioPlayer';
import {stopRadio} from '../../lib/commuteRadioPlayer';
import {playbackAudioMode} from '../../lib/focusNoise';
import {useTheme} from '../../theme/ThemeContext';
import {radioTranscriptMatches,shadowLines} from './radioPodcast';
import {createRadioSpeechSession,radioSpeechModule,type RadioSpeechSession} from './radioShadowSpeech';
import {createRadioSentenceReader,radioSentenceClip} from './radioSentenceReader';
import {RadioIconButton} from './RadioPodcastUI';
import {Copy,Notice} from './ui';

/** Practice UI only: real on-device transcript, no grading, audio-file storage, model download or reward. */
export function RadioShadowing({program,initialIndex,canStart,onExit,onOriginal}:{program:LongProgram;initialIndex:number;canStart:boolean;onExit:()=>void;onOriginal?:(parentIndex:number)=>void}){
 const {colors:c}=useTheme(),lines=useMemo(()=>shadowLines(program),[program]);
 const [at,setAt]=useState(()=>Math.max(0,lines.findIndex(l=>l.parentIndex===initialIndex))),[phase,setPhase]=useState<'ready'|'listened'|'confirmed'>('ready');
 const [pending,setPending]=useState(false),[listening,setListening]=useState(false),[heard,setHeard]=useState(''),[error,setError]=useState(''),[info,setInfo]=useState(false);
 const [reading,setReading]=useState(false),[showKo,setShowKo]=useState(false);
 const reader=useRef<ReturnType<typeof createRadioSentenceReader>|null>(null),commandEpoch=useRef(0);
 if(!reader.current)reader.current=createRadioSentenceReader();
 const session=useRef<RadioSpeechSession|null>(null),alive=useRef(true);
 const draining=useRef<Promise<boolean>>(Promise.resolve(true));
 const cancel=useCallback(()=>{
  commandEpoch.current++;const old=session.current;session.current=null;
  const wait=Promise.all([draining.current,old?.cancel()??Promise.resolve(),reader.current?.stop()??Promise.resolve()]).then(async([previous])=>{
   if(!previous)return false;await Audio.setAudioModeAsync(playbackAudioMode());return true;
  }).catch(()=>{if(alive.current)setError('이전 음성 인식의 종료를 확인하지 못했어요. 지금은 다시 시작하지 않아요.');return false});
  draining.current=wait;return wait;
 },[]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;cancel()}},[cancel]);
 useFocusEffect(useCallback(()=>()=>{void cancel()},[cancel]));
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state!=='active'){cancel();setReading(false);setListening(false);setPending(false);setError('연습을 멈췄어요. 다시 시작해 주세요.')}});return()=>sub.remove()},[cancel]);
 useEffect(()=>{if(!canStart){cancel();setReading(false);setListening(false);setPending(false)}},[canStart,cancel]);
 useEffect(()=>{if(!listening)return;const timer=setTimeout(()=>{cancel();setListening(false);setError('연습을 멈췄어요. 들린 말을 확인하거나 다시 시도해 주세요.')},30000);return()=>clearTimeout(timer)},[listening,cancel]);
 const line=lines[at];
 if(!line)return <Notice tone="info">따라 말할 원문이 없어요.</Notice>;
 const clip=radioSentenceClip(program,line),hasClip=clip!==undefined;
 const replay=async()=>{
  const stopping=cancel(),token=commandEpoch.current;setReading(false);setListening(false);setError('');setHeard('');setPhase('ready');if(!canStart)return;setPending(true);
  try{if(!await stopping||!alive.current||token!==commandEpoch.current)return;await pauseLongRadio();await stopRadio();if(!alive.current||token!==commandEpoch.current)return;await reader.current!.read(line.text,{onStart:()=>{if(alive.current)setReading(true)},onDone:()=>{if(alive.current){setReading(false);setPhase('listened')}},onError:message=>{if(alive.current){setReading(false);setError(message)}}},clip)}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:hasClip?'한 문장 듣기를 시작하지 못했어요.':'기기 읽기를 시작하지 못했어요.')}
  finally{if(alive.current&&token===commandEpoch.current)setPending(false)}
 };
 const begin=async()=>{
  if(pending||listening||!canStart)return;
  const module=radioSpeechModule();
  if(!module){setError(`${langName} 기기 내 음성 인식은 지원하는 아이폰 빌드에서 사용할 수 있어요.`);return}
  const stopping=cancel(),token=commandEpoch.current;setPending(true);setHeard('');setError('');
  const current:RadioSpeechSession=createRadioSpeechSession(module,text=>{if(alive.current&&session.current===current)setHeard(text)},message=>{if(alive.current&&session.current===current)setError(message)},()=>{if(alive.current&&session.current===current){setListening(false);if(!current.text())setError(previous=>previous||'들린 말이 없어요. 마이크를 눌러 다시 시도해 주세요.')}},program.lang==='en'?'en-US':'ja-JP');
  session.current=current;
  try{if(!await stopping||!alive.current||token!==commandEpoch.current){void current.cancel();return}await reader.current!.stop();setReading(false);await pauseLongRadio();await stopRadio();const active=await current.start();if(active&&alive.current&&session.current===current&&token===commandEpoch.current)setListening(true)}catch(e){void current.cancel();if(alive.current&&session.current===current)setError(e instanceof Error?e.message:'음성 인식을 시작하지 못했어요.')}
  finally{if(alive.current&&token===commandEpoch.current)setPending(false)}
 };
 const confirm=async()=>{
  const current=session.current,token=commandEpoch.current;if(!current)return;setPending(true);
  try{const text=await current.finish();if(!alive.current||session.current!==current||token!==commandEpoch.current)return;session.current=null;setListening(false);await Audio.setAudioModeAsync(playbackAudioMode());if(!text.trim()){setError('들린 말이 없어요. 마이크를 눌러 다시 시도해 주세요.');return}setHeard(text);setPhase('confirmed')}
  catch(e){if(alive.current&&session.current===current)setError(e instanceof Error?e.message:'음성 인식 종료를 확인하지 못했어요.')}
  finally{if(alive.current&&token===commandEpoch.current)setPending(false)}
 };
 const next=()=>{cancel();void pauseLongRadio();setListening(false);setPending(false);setHeard('');setError('');setPhase('ready');setAt(n=>Math.min(n+1,lines.length-1))};
 const langName=program.lang==='en'?'영어':'일본어';
 const listen=hasClip?{stop:'멈추기',once:'한 문장 듣기',again:'한 문장 다시 듣기'}:{stop:'기기 읽기 멈추기',once:'일본어 한 문장 기기 읽기',again:'일본어 한 문장 다시 기기 읽기'};
 const label=reading?listen.stop:phase==='ready'?listen.once:phase==='confirmed'?listen.again:listening||heard?'들린 말 확인':`${langName} 따라 말하기 시작`;
 const icon=reading?'pause':phase==='ready'?'play':phase==='confirmed'?'refresh':listening||heard?'checkmark':'mic';
 return <View style={s.root}>
  <View style={s.row}><Text accessibilityRole="header" style={[s.title,{color:c.text}]}>따라 말하기</Text><Pressable accessibilityRole="button" accessibilityLabel="연습 끝내기" accessibilityHint="재생 화면으로 돌아가요" onPress={()=>{cancel();onExit()}} hitSlop={6} style={[s.exit,{borderColor:c.border}]}><Text style={{color:c.text,fontSize:15,fontWeight:'600'}}>연습 끝내기</Text></Pressable></View>
  <View style={s.row}><Copy muted size={12}>{listening?'기기 내 음성 인식 중':reading?(hasClip?'문장 녹음 듣는 중':'일본어 기기 읽기 중'):pending?'준비 중':hasClip?'문장 녹음 · 음성 파일 저장 안 함':'기기 읽기 · 음성 파일 저장 안 함'}</Copy><RadioIconButton label={info?'연습 안내 접기':'연습 안내 보기'} icon="information-circle-outline" onPress={()=>setInfo(v=>!v)}/></View>
  {info?<><Copy muted>{hasClip?'한 문장 듣기는 이 문장만 따로 녹음한 소리예요.':'한 문장 듣기는 일본어 기기 목소리예요. 원본 분리 녹음이 아니에요.'} 원본은 {line.parentIndex+1}번째 {program.unit??'문장'}에서 확인할 수 있어요. 인식된 말은 이 화면에만 표시하고 정확도·발음 평가나 보상을 지급하지 않아요.</Copy>{onOriginal?<Pressable accessibilityRole="button" accessibilityLabel="원본 구간으로 돌아가기" onPress={()=>{void cancel().then(stopped=>{if(stopped&&alive.current)onOriginal(line.parentIndex)})}} style={s.cancel}><Text style={{color:c.primary}}>원본 구간으로 돌아가기</Text></Pressable>:null}</>:null}
  <Copy muted>{at+1} / {lines.length} · 원본 {line.parentIndex+1}{program.unit??'문장'}</Copy>
  <Text selectable style={[s.original,{color:c.text,backgroundColor:c.primarySoft,borderColor:c.primary}]}>{line.text}</Text>
  {line.ko?<><View style={s.row}><Copy muted size={13}>문장 뜻 보기</Copy><Switch accessibilityLabel="문장 뜻 보기" value={showKo} onValueChange={setShowKo}/></View>{showKo?<Copy muted>{line.ko}</Copy>:null}</>:null}
  <Copy>{phase==='confirmed'?'들린 말을 확인했어요.':listening?'따라 말해요.':phase==='ready'?'들어봐요.':'마이크를 누르고 따라 말해요.'}</Copy>
  {heard?<View style={[s.heard,{backgroundColor:c.card}]}><Copy muted size={12}>들린 말 · 평가하지 않아요</Copy><Text selectable style={{color:c.text,fontSize:18,lineHeight:28}}>{heard}</Text></View>:null}
  {heard&&!radioTranscriptMatches(line.text,heard)?<Copy muted>원문과 인식된 글자가 달라요. 들린 말을 확인해 주세요. 발음 정확도 점수가 아니에요.</Copy>:null}
  {error?<Notice tone="warning">{error}</Notice>:null}
  <View style={s.actions}>
   <RadioIconButton label={listen.again} icon="refresh" disabled={!canStart||pending||listening||reading} onPress={()=>void replay()}/>
   <RadioIconButton label={label} icon={icon} primary size={76} disabled={!canStart||pending} onPress={()=>{if(reading){void reader.current!.stop().then(()=>{setReading(false);setPhase('ready')}).catch(()=>setError(hasClip?'한 문장 듣기를 멈추지 못했어요.':'기기 읽기를 멈추지 못했어요.'))}else if(phase==='ready'||phase==='confirmed')void replay();else if(listening||heard)void confirm();else void begin()}}/>
   <RadioIconButton label="다음 연습 문장" icon="play-skip-forward" disabled={pending||listening||reading||at>=lines.length-1} onPress={next}/>
  </View>
  {listening||pending?<Pressable accessibilityRole="button" accessibilityLabel="발화 취소" onPress={()=>{cancel();setPending(false);setListening(false);setHeard('');setError('취소했어요.')}} style={s.cancel}><Text style={{color:c.text}}>취소</Text></Pressable>:null}
 </View>;
}
const s=StyleSheet.create({root:{flexGrow:1,gap:12,paddingBottom:18},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},title:{fontSize:22,fontWeight:'700'},original:{fontSize:26,lineHeight:44,padding:18,borderLeftWidth:3,borderRadius:12},heard:{padding:14,gap:8,borderRadius:12},actions:{flexDirection:'row',justifyContent:'space-evenly',alignItems:'center',gap:12,marginTop:20},cancel:{minHeight:48,alignItems:'center',justifyContent:'center'},exit:{minHeight:44,paddingHorizontal:14,borderRadius:22,borderWidth:1,alignItems:'center',justifyContent:'center'}});
