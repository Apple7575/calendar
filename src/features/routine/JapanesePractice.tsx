import React,{useEffect,useRef,useState} from 'react';
import {AppState,Modal,View} from 'react-native';
import {dailyScript,japanesePracticeWords,matchJapaneseSpeech,saveJapaneseRecitation,scriptSpeechLines} from '../../lib/japanesePractice';
import type {JapanesePracticeCapture} from '../../lib/japanesePracticeSpeech';
import {getDay,JAPANESE_RECITATION_MINUTES,japaneseRecitationBonus,routineDay} from '../../lib/routineModel';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Link,Notice,Page} from './ui';

export type JapanesePracticeMode='words'|'recitation';
type SpeechAttempt={capture?:JapanesePracticeCapture;ending?:boolean};

export function JapanesePractice({mode,onClose}:{mode:JapanesePracticeMode;onClose:()=>void}){
 const {data,dayKey,update}=useRoutine(),{colors:c}=useTheme();
 const [sessionDay]=useState(dayKey),[words]=useState(()=>japanesePracticeWords(data.words,dayKey));
 const script=dailyScript(sessionDay),recitation=mode==='recitation';
 const [index,setIndex]=useState(0),[showScript,setShowScript]=useState(recitation);
 const [phase,setPhase]=useState<'ready'|'starting'|'listening'|'checking'|'result'>('ready');
 const [text,setText]=useState(''),[error,setError]=useState(''),[passed,setPassed]=useState(false);
 const owner=useRef<SpeechAttempt|null>(null);
 const word=words[index]?.fields;
 const day=getDay(data,sessionDay),completed=day.japaneseRecitation===script.id,minutes=japaneseRecitationBonus(day);
 const busy=phase==='starting'||phase==='listening'||phase==='checking';
 const reset=()=>{const attempt=owner.current;owner.current=null;attempt?.capture?.cancel()};
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{if(state!=='active'&&owner.current&&!owner.current.ending){reset();setPhase('ready');setText('')}});
  return ()=>{sub.remove();reset()};
 },[]);

 const result=async(attempt:SpeechAttempt,spoken:string,failure?:string)=>{
  if(owner.current!==attempt)return;
  if(failure||!spoken.trim()){
   owner.current=null;setText('');setPassed(false);setError(failure??'들린 말이 없어요. 다시 말해 보세요.');setPhase('ready');return;
  }
  const lines=recitation?scriptSpeechLines(script):word?[[word.Word,word.Word_Reading??'']]:[];
  const match=matchJapaneseSpeech(spoken,lines);
  setText(spoken);setPassed(match);setPhase('checking');
  if(recitation&&match&&!completed){
   try{
    if(routineDay(new Date())!==sessionDay)throw new Error('새 학습일이에요. 오늘 대본을 다시 열어 주세요.');
    await update(current=>saveJapaneseRecitation(current,sessionDay,script.id,spoken));
   }catch(e){if(owner.current===attempt)setError(e instanceof Error?e.message:'완료 기록을 저장하지 못했어요. 다시 시도해 주세요.')}
  }
  if(owner.current===attempt){owner.current=null;setPhase('result')}
 };
 const start=async()=>{
  if(owner.current||(!recitation&&!word))return;
  const attempt:SpeechAttempt={};owner.current=attempt;
  setError('');setText('');setPassed(false);setPhase('starting');
  try{
   const {listenToJapanese}=await import('../../lib/japanesePracticeSpeech');
   if(owner.current!==attempt)return;
   const capture=await listenToJapanese(spoken=>{if(owner.current===attempt)setText(spoken)},(spoken,failure)=>{if(!attempt.ending)void result(attempt,spoken,failure)});
   if(owner.current!==attempt){capture.cancel();return}
   attempt.capture=capture;setPhase('listening');
  }catch(e){
   if(owner.current!==attempt)return;
   owner.current=null;setError(e instanceof Error?e.message:'음성 인식을 시작하지 못했어요.');setPhase('ready');
  }
 };
 const finish=async()=>{
  const attempt=owner.current;
  if(!attempt?.capture||attempt.ending)return;
  attempt.ending=true;setPhase('checking');
  try{await result(attempt,await attempt.capture.finish())}
  catch(e){await result(attempt,'',e instanceof Error?e.message:'음성 인식을 확인하지 못했어요.')}
 };
 const again=()=>{setText('');setPassed(false);setError('');setPhase('ready')};
 const close=()=>{reset();onClose()};
 return <Modal animationType="slide" visible onRequestClose={close}>
  <View style={{flex:1,backgroundColor:c.background}}><Page title={recitation?'오늘의 일본어 5줄':'일본어 단어 말하기'} right={<Link label="닫기" onPress={close}/> }>
   {recitation?<CardView style={{gap:12}}>
    <Copy variant="section">{script.title}</Copy>
    <Copy muted size={13}>{showScript?'다섯 줄을 익힌 뒤 대본을 가리고 말해 보세요.':'첫 줄부터 끝까지 순서대로 말해 보세요.'}</Copy>
    {showScript?script.lines.map(line=><View key={line.ja} style={{gap:3}}><Copy weight="700">{line.ja}</Copy><Copy muted size={13}>{line.ko}</Copy></View>):null}
    {!busy?<Link label={showScript?'대본 가리기':'전체 대본 보기'} onPress={()=>{if(phase==='result')again();setShowScript(!showScript)}}/>:null}
    <Copy muted size={13}>{completed?(minutes?`오늘 암송 완료 · +${minutes}분 적립`:'오늘 암송 완료'):`대본을 가리고 다섯 줄 모두 말하면 +${JAPANESE_RECITATION_MINUTES}분 · 하루 한 번`}</Copy>
   </CardView>:word?<CardView style={{gap:10}}>
    <Copy muted size={13}>{`${index+1}/${words.length} · 뜻을 보고 일본어로 말해 보세요.`}</Copy>
    <Copy variant="title">{word.Word_Meaning}</Copy>
    {phase==='result'?<Copy weight="700">{word.Word}{word.Word_Reading&&word.Word_Reading!==word.Word?` · ${word.Word_Reading}`:''}</Copy>:null}
   </CardView>:<Notice>단어장을 추가하면 뜻을 보고 말하는 연습을 할 수 있어요.</Notice>}
   {error?<Notice tone="warning">{error}</Notice>:null}
   {text?<CardView><Copy muted size={12}>인식한 내용</Copy><Copy>{text}</Copy></CardView>:null}
   {phase==='result'?<Notice tone={passed?'success':'warning'}>{passed?(recitation?'다섯 줄을 모두 확인했어요.':'단어가 맞았어요.'):(recitation?'다섯 줄이 모두 일치하지 않았어요. 대본을 확인하고 다시 말해 보세요.':'정답을 확인하고 다시 말해 보세요.')}</Notice>:null}
   {!showScript&&(recitation||word)?<View style={{gap:8}}>
    <Action icon={phase==='listening'?'stop':'mic-outline'} disabled={phase==='starting'||phase==='checking'} label={phase==='listening'?'말하기 끝내기':phase==='starting'?'마이크 준비 중…':phase==='checking'?'확인 중…':phase==='result'?'다시 말하기':'말하기 시작'} onPress={()=>phase==='listening'?void finish():void start()}/>
    {!recitation&&!busy?<Action secondary label={index+1<words.length?'다음 단어':'연습 끝내기'} onPress={()=>{if(index+1===words.length){close();return}setIndex(index+1);again()}}/>:null}
   </View>:null}
  </Page></View>
 </Modal>;
}
