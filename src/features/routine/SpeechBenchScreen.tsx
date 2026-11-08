import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {isLiveSttAvailable,startContinuousLive} from '../../lib/stt';
import {speechHints,type SpeechProfile} from '../../lib/speechOptions';
import {BENCH_CONDITIONS,BENCH_SCRIPTS,benchLines,cer,loadBench,saveBench,benchNormalize,type BenchCondition} from '../../lib/speechBench';
import {RootScreenProps} from '../../navigation/types';
import {Segments} from './experience';
import {Action,CardView,Copy,Notice,Page} from './ui';

type Listening=Awaited<ReturnType<typeof startContinuousLive>>;
const STOPPED={denied:'마이크·음성 인식 권한이 꺼져 있어요.',silent:'소리가 들리지 않아 멈췄어요.',failed:'음성 인식이 멈췄어요.'} as const;

/**
 * BL-33 ④: 말하기 인식 시험대. 정해 둔 문장을 v2·v1로 한 번씩 읽어 글자 오류율을 비교한다(src/lib/speechBench.ts).
 * 보상·기록·글자 인정과 상관없다. 숫자만 이 기기에 남긴다. 서버·AI를 부르지 않는다(0원).
 */
export function SpeechBenchScreen(_:RootScreenProps<'SpeechBench'>){
 const [condition,setCondition]=useState<BenchCondition>('quiet-near');
 const [scriptId,setScriptId]=useState(BENCH_SCRIPTS[0].id);
 const [profile,setProfile]=useState<SpeechProfile>('v2');
 const [text,setText]=useState(''),[running,setRunning]=useState(false),[result,setResult]=useState<string|null>(null),[error,setError]=useState('');
 const [lines,setLines]=useState<string[]>([]);
 const listening=useRef<Listening|null>(null);
 const script=BENCH_SCRIPTS.find(s=>s.id===scriptId)!,cond=BENCH_CONDITIONS.find(c=>c.id===condition)!;
 const refresh=useCallback(()=>{void loadBench().then(list=>setLines(benchLines(list)))},[]);
 useEffect(refresh,[refresh]);

 /** "다 읽었어요"를 눌렀을 때만 저장한다(save). 화면을 떠나거나, 앱이 뒤로 가거나, 인식이 멈추면 마이크만 끄고 저장하지 않는다(Theo 리뷰: 읽다 만 글이 평균을 흐림). */
 const finish=useCallback(async(save:boolean,message?:string)=>{
  const l=listening.current;listening.current=null;setRunning(false);
  if(!l)return;
  let heard='';try{heard=await l.stop()}catch{}
  setText(heard);
  if(message)setError(message);
  if(!save){setResult('중간에 멈춰서 기록하지 않았어요. 처음부터 다시 읽어 주세요.');return}
  if(!benchNormalize(heard)){setResult('들린 글자가 없어서 기록하지 않았어요.');return}
  const score=cer(script.text,heard),stats=l.stats();
  await saveBench({at:new Date().toISOString(),profile,condition,scriptId:script.id,cer:score,refChars:benchNormalize(script.text).length,heardChars:benchNormalize(heard).length,restarts:stats.restarts,gapsMs:stats.gapsMs});
  setResult(`글자 오류율 ${Math.round(score*100)}% (${profile==='v2'?'새 설정':'예전 설정'} · ${cond.label})`);
  refresh();
 },[script,profile,condition,cond.label,refresh]);

 const start=async()=>{
  if(running)return;
  setError('');setResult(null);setText('');
  try{
   listening.current=await startContinuousLive(setText,reason=>{void finish(false,STOPPED[reason])},script.lang,{profile,hints:speechHints(script.question)});
   setRunning(true);
  }catch(e){listening.current=null;setError(e instanceof Error?e.message:'음성 인식을 시작하지 못했어요.')}
 };
 // 화면을 떠나거나 앱이 뒤로 가면 멈춘다(마이크를 켜 둔 채 두지 않는다).
 useEffect(()=>{const sub=AppState.addEventListener('change',s=>{if(s!=='active')void finish(false)});return()=>sub.remove()},[finish]);
 useFocusEffect(useCallback(()=>()=>{void finish(false)},[finish]));

 if(!isLiveSttAvailable())return <Page title="말하기 인식 시험"><Notice tone="warning">음성 인식은 아이폰 빌드에서만 시험할 수 있어요.</Notice></Page>;
 return <Page title="말하기 인식 시험" footer={running?<Action label="다 읽었어요" icon="stop-circle-outline" onPress={()=>void finish(true)}/>:<Action label={`${profile==='v2'?'새 설정':'예전 설정'}으로 읽기 시작`} icon="mic-outline" onPress={()=>void start()}/>}>
  <Copy muted>같은 곳·같은 거리에서 새 설정과 예전 설정으로 한 번씩 읽어 주세요. 두 번째로 읽을 때가 더 익숙하니, 조건마다 먼저 읽는 설정을 번갈아 바꿔 주세요. 끝까지 읽고 "다 읽었어요"를 눌러야 기록돼요. 숫자만 이 기기에 남고, 서버로 보내지 않아요.</Copy>
  <Segments value={condition} onChange={id=>!running&&setCondition(id)} items={BENCH_CONDITIONS.map(c=>({id:c.id,label:c.label}))}/>
  <Segments value={scriptId} onChange={id=>!running&&setScriptId(id)} items={BENCH_SCRIPTS.map(s=>({id:s.id,label:s.lang==='ko-KR'?'한국어':'일본어'}))}/>
  <Segments value={profile} onChange={id=>!running&&setProfile(id)} items={[{id:'v2' as const,label:'새 설정'},{id:'v1' as const,label:'예전 설정'}]}/>
  <CardView><Copy variant="label">{cond.how} 읽어 주세요</Copy><Copy size={18}>{script.text}</Copy></CardView>
  {error?<Notice tone="error">{error}</Notice>:null}
  {running||text?<CardView><Copy variant="label">{running?'듣는 중…':'들린 글'}</Copy><Copy muted>{text||' '}</Copy></CardView>:null}
  {result?<Notice tone="success">{result}</Notice>:null}
  <CardView><Copy variant="label">지금까지 결과(낮을수록 좋아요)</Copy>{lines.length?lines.map(l=><Copy key={l} muted>{l}</Copy>):<Copy muted>아직 없어요.</Copy>}</CardView>
 </Page>;
}
