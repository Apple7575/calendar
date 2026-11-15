import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {useFocusEffect} from '@react-navigation/native';
import {askModelAnswer,askSpeakingQuestion,checkSpeakingFollowUp,clipPrevious,coachSpeakingAnswer} from '../../lib/speakingApi';
import {afterAnswer,previousAttempt,questionKey,readAloudMatch,setMarked,setModelAnswer,upsertAttempt,type SpeakingArchive} from '../../lib/speakingArchive';
import {ensureSpeakingArchiveMigrated,keepAudio,loadArchive,updateArchiveWith,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {loadSpeakingCalls,speakingCallsLeft} from '../../lib/speakingCalls';
import {SPEAKING_SAMPLE,speakingCaptureAvailable,startSpeakingCapture,type SpeakingStop} from '../../lib/speakingCapture';
import {answerForAi,attachSpeakingFeedback,canStartSpeaking,creditSpeakingReadAloud,nextSpeakingQuestion,saveSpeakingAnswer,saveSpeakingFollowUp,settleSpeaking,SPEAKING_POLICY,SPEAKING_UNCOUNTED_TEXT,speakingRecords,speakingToday,spokenChars,type SpeakingRecord} from '../../lib/speaking';
import {clearDraft,loadDraft,saveDraft} from '../../lib/speakingDraft';
import {speakingCharWeight} from '../../lib/speakingTopics';
import {anySpeakingTopic} from '../../lib/speakingPacks';
import {rewardChange} from '../../lib/rewardChange';
import {clockLabel} from '../../lib/focusJourney';
import {RootScreenProps} from '../../navigation/types';
import {koreanTitle,space} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Field,Link,LoadingState,Notice,Page} from './ui';
import {InfoTip} from './InfoTip';
import {SpeakingProgress} from './SpeakingHome';
import {SpeakingEditStep} from './SpeakingEditStep';
import {SpeakingModelCards} from './SpeakingModelCards';
import {SpeakingReadAloud,type ReadAloudKind} from './SpeakingReadAloud';

const STOP_TEXT:Record<SpeakingStop,string>={denied:'마이크·음성 인식 권한이 필요해요. 설정에서 허용해 주세요. 지금까지 말한 내용은 남아 있어요.',silent:'한동안 말소리가 들리지 않아 잠시 멈췄어요. 지금까지 말한 내용은 남아 있어요.',failed:'음성 인식이 멈췄어요. 지금까지 말한 내용은 남아 있어요.'};
/** Only the latest words are drawn while speaking, so a long answer stays light. All of it is kept. */
const LIVE_CHARS=600;
const join=(a:string,b:string)=>a+(a&&b?' ':'')+b;
/** One spoken answer. It may be held and carried on, so what came before each stretch is kept apart from what is being heard. */
type Speaking={kind:'answer'|'followUp';before:string;text:string;secondsBefore:number;startedAt:number;held:boolean};
/** What was heard, waiting to be fixed by hand before it is saved. The reward counts `heard`. */
type Draft={kind:'answer'|'followUp';heard:string;text:string;seconds:number};
type Reading={kind:ReadAloudKind;id:string;source:string;sourceKo?:string;text:string;credited:boolean};
type Stopper=()=>Promise<{text:string;audio:string[]}>;
/** The archive is a keepsake: a failed write never blocks speaking or the reward. */
const writeArchive=async(records:SpeakingRecord[],fn:(a:SpeakingArchive)=>SpeakingArchive)=>{try{await updateArchiveWith(records,fn)}catch{}};

/** Keeps the screen on while speaking, since an answer can outlast auto-lock. */
function useKeepAwakeWhile(on:boolean){
 useEffect(()=>{
  if(!on)return;
  const tag='routine-speaking';
  try{void Promise.resolve(require('expo-keep-awake').activateKeepAwakeAsync(tag)).catch(()=>{})}catch{}
  return()=>{try{void Promise.resolve(require('expo-keep-awake').deactivateKeepAwake(tag)).catch(()=>{})}catch{}};
 },[on]);
}
export function SpeakingSessionScreen({route,navigation}:RootScreenProps<'SpeakingSession'>){
 const {data,dayKey,update,ready}=useRoutine(),{colors:c}=useTheme();
 const topic=route.params?.topicId?anySpeakingTopic(route.params.topicId):undefined;
 const [recordId,setRecordId]=useState(route.params?.recordId),record:SpeakingRecord|undefined=speakingRecords(data).find(r=>r.id===recordId);
 const fixedQuestion=route.params?.question,{archive}=useSpeakingArchive();
 const [question,setQuestion]=useState<string|undefined>(fixedQuestion??(topic?nextSpeakingQuestion(data,topic,dayKey):undefined));
 const [draft,setDraft]=useState<Draft|null>(null),[confirmClose,setConfirmClose]=useState(false),[restoreDone,setRestoreDone]=useState(false),[reading,setReading]=useState<Reading|null>(null),[readNote,setReadNote]=useState(''),[modelBusy,setModelBusy]=useState(false),[gotModel,setGotModel]=useState<{key:string;text:string;ko?:string}|null>(null);
 const audio=useRef<string[]>([]),readStopper=useRef<Stopper|null>(null),readNow=useRef<Reading|null>(null),modelAsked=useRef(new Set<string>()),starting=useRef(false);
 const [speaking,setSpeaking]=useState<Speaking|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[clock,setClock]=useState(Date.now()),[callsLeft,setCallsLeft]=useState<number>(SPEAKING_POLICY.dailyAiCalls),[customTopic,setCustomTopic]=useState(''),[answering,setAnswering]=useState(false);
 const stopper=useRef<Stopper|null>(null),asked=useRef(false),current=useRef(speaking);current.current=speaking;
 const P=SPEAKING_POLICY;
 // The old records move into the archive before this screen writes; each write also fills any record the archive lacks.
 const records=useRef<SpeakingRecord[]>([]);records.current=speakingRecords(data);
 const toArchive=(fn:(a:SpeakingArchive)=>SpeakingArchive)=>writeArchive(records.current,fn);
 useEffect(()=>{if(ready)void ensureSpeakingArchiveMigrated(records.current)},[ready]);
 /** The draft is kept on the phone until its save has gone through. */
 const keepDraft=(d:Draft)=>void saveDraft({kind:d.kind,heard:d.heard,text:d.text,seconds:d.seconds,audio:audio.current.slice(),topicId:topic?.id,question:d.kind==='answer'?question:undefined,recordId:record?.id,customTopic:customTopic||undefined});
 const restored=useRef(false);
 useEffect(()=>{
  if(!ready||restored.current)return;restored.current=true;
  let on=true;
  void loadDraft().then(d=>{
   if(!on)return;
   if(!d){setRestoreDone(true);return}
   const mine=d.kind==='followUp'?!!d.recordId&&(d.recordId===recordId||(!recordId&&records.current.some(x=>x.id===d.recordId))):!recordId&&!!topic&&d.topicId===topic.id&&(!fixedQuestion||fixedQuestion===d.question);
   if(!mine){setRestoreDone(true);return}
   if(d.kind==='followUp'&&d.recordId&&!recordId)setRecordId(d.recordId);
   if(d.kind==='answer'){if(d.question)setQuestion(d.question);if(d.customTopic)setCustomTopic(d.customTopic)}
   audio.current=d.audio;
   setDraft(x=>x??{kind:d.kind,heard:d.heard,text:d.text,seconds:d.seconds});
   setRestoreDone(true);
  }).catch(()=>setRestoreDone(true));
  return()=>{on=false};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ready]);
 const listening=!!speaking&&!speaking.held;
 useKeepAwakeWhile(listening);
 useEffect(()=>{void loadSpeakingCalls().then(()=>setCallsLeft(speakingCallsLeft(dayKey)))},[dayKey,busy]);
 useEffect(()=>{if(!listening)return;const id=setInterval(()=>setClock(Date.now()),250);return()=>clearInterval(id)},[listening]);
 /** A topic the AI writes for gets its question here. */
 const fetchQuestion=useCallback(async(avoid?:string)=>{
  if(!topic||topic.questions?.length)return;
  const about=topic.askTopic?customTopic.trim():topic.title;if(!about)return;
  setBusy(true);setError('');
  try{setQuestion(await askSpeakingQuestion(dayKey,about,topic.aiBrief,avoid))}catch(e){setError(e instanceof Error?e.message:'질문을 받지 못했어요.')}finally{setBusy(false)}
 },[topic,dayKey,customTopic]);
 useEffect(()=>{if(ready&&restoreDone&&topic&&topic.aiBrief&&!topic.questions?.length&&!question&&!recordId&&!asked.current){asked.current=true;void fetchQuestion()}},[ready,restoreDone,topic,question,recordId,fetchQuestion]);
 const shownTopic=topic??(record?anySpeakingTopic(record.topicId):undefined),language=shownTopic?.language??'ko-KR',style={language:shownTopic?.language,coach:shownTopic?.coach},weight=speakingCharWeight(shownTopic?.id??'');

 /** Stops listening and keeps it all on screen to carry on or finish. Nothing is sent, so nothing can be lost here. */
 const hold=useCallback(async(message?:string)=>{
  const stop=stopper.current;stopper.current=null;
  let heard:string|undefined;
  if(stop){try{const got=await stop();heard=got.text;audio.current.push(...got.audio)}catch{}}
  setSpeaking(s=>s&&!s.held?{...s,text:heard||s.text,secondsBefore:s.secondsBefore+(Date.now()-s.startedAt)/1000,held:true}:s);
  if(message)setError(message);
 },[]);
 const listen=async(kind:'answer'|'followUp',before='',secondsBefore=0)=>{
  if(starting.current||listening||busy||reading)return;
  starting.current=true;
  setError('');setReadNote('');
  const onText=(text:string)=>setSpeaking(s=>s&&!s.held?{...s,text}:s),onStopped=(reason:SpeakingStop)=>{stopper.current=null;void hold(STOP_TEXT[reason])},hint={question:kind==='followUp'?record?.feedback?.followUp:question,topic:shownTopic?.title};
  // Only the main answer is recorded (its files are named by the attempt id). A recorder that will not start never blocks speaking.
  // Read from the store, not the hook: before the archive has loaded the hook shows the default (on).
  let rec=false;if(kind==='answer'){try{rec=(await loadArchive()).settings.record}catch{rec=archive.settings.record}}
  try{
   try{stopper.current=await startSpeakingCapture(kind,language,onText,onStopped,hint,{record:rec})}
   catch(e){if(!rec)throw e;stopper.current=await startSpeakingCapture(kind,language,onText,onStopped,hint,{record:false})}
   // the old draft goes only now that listening really started
   if(!before)audio.current=[];
   setDraft(null);void clearDraft();
   setSpeaking({kind,before,text:'',secondsBefore,startedAt:Date.now(),held:false});setClock(Date.now());
  }catch(e){setError(e instanceof Error?e.message:'음성 인식을 시작하지 못했어요.')}
  finally{starting.current=false}
 };
 /** Leaving mid-answer holds what was heard instead of dropping it. */
 const endReadingRef=useRef<()=>Promise<void>>(async()=>{});
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state!=='active'){void hold();void endReadingRef.current()}});return()=>sub.remove()},[hold]);
 useFocusEffect(useCallback(()=>()=>{void hold();void endReadingRef.current()},[hold]));

 /** The fixed model answer: asked once per question, after the first feedback, and kept in the archive. */
 const fetchModel=async(key:string,asking:string)=>{
  // Claimed before any await, so a double tap or a retry racing the first ask never asks twice.
  if(modelAsked.current.has(key))return;
  modelAsked.current.add(key);setModelBusy(true);
  try{
   let has=false;try{has=!!(await loadArchive()).questions[key]?.model}catch{}
   if(has){modelAsked.current.delete(key);return}
   const m=await askModelAnswer(dayKey,asking,style);setGotModel({key,text:m.model,ko:m.modelKo});await toArchive(a=>setModelAnswer(a,key,m.model,m.modelKo));
  }catch{modelAsked.current.delete(key)}
  finally{setModelBusy(false)}
 };

 const askCoach=async(id:string,topicId:string,asking:string,answer:string)=>{
  setBusy(true);setError('');
  const key=questionKey(topicId,asking);let previous:string|undefined,ok=false;
  try{previous=previousAttempt(await loadArchive(),key,id)?.answer;if(previous)previous=clipPrevious(previous)}catch{}
  try{
   const res=await coachSpeakingAnswer(dayKey,asking,answerForAi(answer),style,previous);await update(s=>attachSpeakingFeedback(s,id,res.feedback,res.verdict));ok=true;
   await toArchive(a=>upsertAttempt(a,{id,feedback:res.feedback,improved:res.improved,improvedKo:res.improvedKo,scores:res.scores,progress:res.progress}));
  }catch(e){setError(e instanceof Error?e.message:'AI 답변을 받지 못했어요. 말한 내용은 남아 있어요.')}
  finally{setBusy(false)}
  if(ok&&speakingCallsLeft(dayKey)>0)await fetchModel(key,asking);
 };
 /** Ends the session. A retry after a failure lands here again, and the record pays once. */
 const finish=async(r:SpeakingRecord,followUpAnswer?:string)=>{
  setBusy(true);setError('');
  try{
   const verdict=followUpAnswer?await checkSpeakingFollowUp(dayKey,r.question,answerForAi(r.answer),r.feedback!.followUp,followUpAnswer,style):undefined;
   let reward:ReturnType<typeof rewardChange>|undefined,credited=0,settled:SpeakingRecord|undefined;
   await update(s=>{const next=settleSpeaking(s,r.id,verdict);reward=rewardChange(s,next,dayKey);settled=speakingRecords(next).find(x=>x.id===r.id);credited=settled?.creditedChars??0;return next});
   const t=settled as SpeakingRecord|undefined;if(t)await toArchive(a=>afterAnswer(upsertAttempt(a,{id:t.id,creditedChars:t.creditedChars,minutes:t.minutes,followUpAnswer:t.followUpAnswer}),questionKey(t.topicId,t.question),dayKey));
   if(reward&&reward.minutes>0)navigation.replace('EarnedReward',{id:r.id,kind:'speaking',quantity:credited,...reward});
  }catch(e){setError(e instanceof Error?e.message:'마치지 못했어요. 말한 내용은 남아 있어요.')}
  finally{setBusy(false)}
 };
 /** Stops listening and opens the edit step. Nothing is saved until 보내기. */
 const finishSpeaking=async()=>{
  const now=current.current;if(!now)return;
  const stop=stopper.current;stopper.current=null;
  let heard=now.text;
  if(stop&&!now.held){setBusy(true);try{const got=await stop();heard=got.text||heard;audio.current.push(...got.audio)}catch{}setBusy(false)}
  const said=join(now.before,heard),seconds=now.secondsBefore+(now.held?0:(Date.now()-now.startedAt)/1000);
  setSpeaking(null);
  if(spokenChars(said)<P.minChars){setError('말한 내용이 거의 없어요. 다시 말해 주세요.');return}
  const nd:Draft={kind:now.kind,heard:said,text:said,seconds};setDraft(nd);keepDraft(nd);
 };
 /** Saves the fixed text for the record and the AI; the characters paid are the ones heard. */
 const send=async()=>{
  const d=draft,edited=d?.text.trim();if(!d||!edited||busy)return;
  if(d.kind==='answer'){
   if(!question||!topic)return;
   const id=Crypto.randomUUID(),asking=question,about=topic,uris=audio.current;audio.current=[];
   // BL-130: the wait shows the moment the answer is sent, not after the save.
   setDraft(null);setAnswering(true);
   let r:SpeakingRecord|undefined;
   try{
    let saved:SpeakingRecord|undefined;
    await update(s=>{const next=saveSpeakingAnswer(s,{id,topicId:about.id,topicTitle:about.askTopic&&customTopic.trim()?about.title+' · '+customTopic.trim():about.title,question:asking,answer:edited,spoken:d.heard,seconds:d.seconds});saved=speakingRecords(next).find(x=>x.id===id);return next});
    r=saved;
   }catch{}
   if(!r){ // not saved: the text and recordings come back so nothing is lost
    audio.current=uris;setDraft(d);setAnswering(false);setError('답변을 저장하지 못했어요. 말한 내용은 남아 있어요. 다시 보내 주세요.');return;
   }
   const rec=r;
   try{
    await clearDraft();
    await toArchive(a=>upsertAttempt(a,{id,at:rec.at,day:rec.day,topicId:rec.topicId,topicTitle:rec.topicTitle,question:rec.question,answer:edited,spoken:d.heard,answerChars:rec.answerChars??spokenChars(d.heard),seconds:rec.seconds}));
    if(uris.length){try{const kept=await keepAudio(id,rec.day,uris);if(kept.length)await toArchive(a=>upsertAttempt(a,{id,audio:kept}));if(kept.length<uris.length)setReadNote('녹음 일부를 찾지 못했어요')}catch{}}
    setRecordId(id);await askCoach(id,about.id,asking,edited);
   }finally{setAnswering(false)}
  }else if(record){
   const r=record,answer=edited.slice(0,P.storeFollowUpChars);
   setDraft(null);
   try{await update(s=>saveSpeakingFollowUp(s,r.id,edited,d.heard))}
   catch{setDraft(d);setError('답변을 저장하지 못했어요. 말한 내용은 남아 있어요. 다시 보내 주세요.');return}
   await clearDraft();
   await finish(r,answer);
  }
 };

 /** Reading aloud: no recording, the topic's language. Ends by the button, a stop, or leaving the screen. */
 const startReading=async(kind:ReadAloudKind,source:string,sourceKo?:string)=>{
  if(starting.current||!record||listening||busy||reading||!canStartSpeaking(data))return;
  starting.current=true;
  setError('');setReadNote('');
  const next:Reading={kind,id:record.id,source,sourceKo,text:'',credited:!!record.readAloud?.[kind]};
  try{
   readStopper.current=await startSpeakingCapture('answer',language,text=>{if(readNow.current)readNow.current={...readNow.current,text};setReading(r=>r?{...r,text}:r)},()=>{readStopper.current=null;void endReadingRef.current()},{topic:shownTopic?.title},{record:false});
   readNow.current=next;setReading(next);
  }catch(e){setError(e instanceof Error?e.message:'음성 인식을 시작하지 못했어요.')}
  finally{starting.current=false}
 };
 endReadingRef.current=async()=>{
  const now=readNow.current;if(!now)return;readNow.current=null;
  const stop=readStopper.current;readStopper.current=null;
  let heard=now.text;
  if(stop){try{heard=(await stop()).text||heard}catch{}}
  setReading(null);
  if(!spokenChars(heard)){setReadNote('읽은 소리가 들리지 않았어요. 다시 읽어 주세요.');return}
  const pct=readAloudMatch(now.source,heard);let gained=0,already=false,failed=false;
  try{await update(s=>{const was=speakingRecords(s).find(x=>x.id===now.id)?.readAloud?.[now.kind];already=!!was;const next=creditSpeakingReadAloud(s,now.id,now.kind,heard,Date.now(),spokenChars(now.source));if(!was)gained=speakingRecords(next).find(x=>x.id===now.id)?.readAloud?.[now.kind]?.chars??0;return next})}catch{failed=true}
  await toArchive(a=>{const t=a.attempts.find(x=>x.id===now.id);return t?upsertAttempt(a,{id:now.id,readAloud:{...t.readAloud,[now.kind]:pct}}):a});
  setReadNote('따라 읽기 '+pct+'% · '+(gained?gained.toLocaleString('ko-KR')+'자를 인정했어요':failed?'인정을 저장하지 못했어요. 다시 읽어 주세요.':already?'이번 회차에서 이미 인정됐어요':'이번에는 인정할 글자가 없어요'));
 };

 const close=<Link label="닫기" onPress={()=>navigation.goBack()}/>;
 const shownQuestion=record?.question??question;
 const questionCard=shownQuestion?<CardView><Copy variant="caption" muted>{record?.topicTitle??topic?.title}</Copy><Copy {...koreanTitle.props} variant="heading" style={koreanTitle.style}>{shownQuestion}</Copy></CardView>:null;
 const fixed=topic?.questions,other=fixedQuestion?undefined:fixed&&fixed.length>1?()=>setQuestion(q=>fixed[(fixed.indexOf(q!)+1)%fixed.length]):question&&topic?()=>void fetchQuestion(question):undefined,missedLabel=shownTopic?.missedLabel??'빠뜨린 점';

 if(speaking){
  const said=join(speaking.before,speaking.text),chars=spokenChars(said),seconds=Math.floor(speaking.secondsBefore+(speaking.held?0:Math.max(0,clock-speaking.startedAt)/1000));
  const saying=Math.floor((speaking.kind==='followUp'?chars*P.followUpWeight:chars)*weight),next=speakingToday(data,dayKey,saying);
  return <Page title={speaking.kind==='answer'?'말로 답하기':'되묻는 질문에 답하기'} footer={<View style={{gap:space.xs}}>{speaking.held?<Action label="이어서 말하기" icon="mic-outline" onPress={()=>void listen(speaking.kind,said,speaking.secondsBefore)}/>:null}<Action secondary={speaking.held} label="다 말했어요" disabled={busy} onPress={()=>void finishSpeaking()}/></View>}>
   {speaking.kind==='followUp'&&record?.feedback?<CardView><Copy variant="label">{record.feedback.followUp}</Copy></CardView>:questionCard}
   <CardView>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:space.sm}}>
     <View style={{flexDirection:'row',alignItems:'center',gap:space.xs}}><View style={{width:10,height:10,borderRadius:5,backgroundColor:speaking.held?c.textMuted:c.primary}}/><Copy variant="label">{speaking.held?'잠시 멈췄어요':'듣고 있어요'}</Copy></View>
     <Copy variant="heading" style={{fontVariant:['tabular-nums']}}>{clockLabel(seconds)}</Copy>
    </View>
    <SpeakingProgress data={data} dayKey={dayKey} saying={saying}/>
    <Copy variant="caption" muted>{chars.toLocaleString('ko-KR')+'자'+(speaking.kind==='followUp'?' · 되묻는 답변은 2배로 인정해요':'')+(next.upcomingSteps?' · 이번에 +'+next.upcomingSteps*P.stepMinutes+'분 예정':'')}</Copy>
    <View testID="speaking-live-text"><Copy>{said?(said.length>LIVE_CHARS?'… '+said.slice(-LIVE_CHARS):said):'말하면 여기에 글자로 나와요.'}</Copy></View>
    {SPEAKING_SAMPLE?<Copy variant="caption" muted>웹 미리보기라 예시 답변이 자동으로 입력돼요. 마이크를 쓰지 않아요.</Copy>:null}
   </CardView>
   {error?<Notice tone="warning">{error}</Notice>:null}
  </Page>;
 }
 if(reading)return <SpeakingReadAloud kind={reading.kind} source={reading.source} sourceKo={reading.sourceKo} heard={reading.text} credited={reading.credited} busy={busy} onDone={()=>void endReadingRef.current()}/>;
 if(draft){
  const d=draft;
  const askClose=<CardView><Copy variant="label">말한 내용을 버릴까요?</Copy><Copy variant="caption" muted>보내지 않은 말한 내용과 녹음이 사라져요.</Copy><View style={{gap:space.xxs}}><Action variant="danger" label="버리기" onPress={()=>{audio.current=[];setDraft(null);setConfirmClose(false);void clearDraft();navigation.goBack()}}/><Action secondary label="계속 고치기" onPress={()=>setConfirmClose(false)}/></View></CardView>;
  const head=d.kind==='followUp'&&record?.feedback?<CardView><Copy variant="label">{record.feedback.followUp}</Copy></CardView>:questionCard;
  return <SpeakingEditStep title={d.kind==='answer'?'받아 적은 글 고치기':'되묻는 답변 고치기'} right={<Link label="닫기" onPress={()=>setConfirmClose(true)}/>} header={<>{confirmClose?askClose:null}{head}</>} value={d.text} onChange={text=>{const nd={...d,text};setDraft(nd);keepDraft(nd)}} heardChars={spokenChars(d.heard)} followUp={d.kind==='followUp'} busy={busy||answering} error={error} onSend={()=>void send()} onRetry={()=>void listen(d.kind)}/>;
 }
 const attempt=record?archive.attempts.find(a=>a.id===record.id):undefined,key=record?questionKey(record.topicId,record.question):'',saved=key?archive.questions[key]:undefined;
 const model=saved?.model?{text:saved.model,ko:saved.modelKo}:gotModel&&gotModel.key===key?{text:gotModel.text,ko:gotModel.ko}:undefined;
 const blocked=!canStartSpeaking(data),blockedNotice=blocked?<Notice tone="warning">공부 타이머가 진행 중이에요. 쉬는 시간이나 공부를 마친 뒤 시작할 수 있어요.</Notice>:null;
 const cards=record?<SpeakingModelCards attempt={attempt} model={model} modelBusy={modelBusy} onRetryModel={record.feedback&&callsLeft&&!modelBusy?()=>void fetchModel(key,record.question):undefined} credited={{improved:!!record.readAloud?.improved,model:!!record.readAloud?.model}} onRead={(kind,text,ko)=>void startReading(kind,text,ko)} disabled={busy||blocked}/>:null;
 if(!record&&!topic)return <Page title="말하기" right={close}><CardView><Copy>이 말하기를 찾지 못했어요.</Copy></CardView></Page>;
 if(!speakingCaptureAvailable())return <Page title="말하기" right={close}><Notice tone="warning">말하기는 새 아이폰 빌드에서 쓸 수 있어요.</Notice></Page>;

 if(record?.status==='settled'){
  const earned=record.minutes??0,credited=record.creditedChars??0;
  const again=anySpeakingTopic(record.topicId);
  const marked=!!saved?.marked,r=record;
  return <Page title="말하기 결과" right={close} footer={again?<View style={{gap:space.xxs}}><Action label="한 번 더 말하기" icon="mic-outline" onPress={()=>navigation.replace('SpeakingSession',{topicId:again.id})}/><Action secondary label="같은 질문 다시 답하기" onPress={()=>navigation.replace('SpeakingSession',{topicId:again.id,question:r.question})}/></View>:undefined}>
   {questionCard}
   <CardView>
    <View style={{flexDirection:'row',alignItems:'center',gap:2}}><View style={{flexShrink:1}}><Copy variant="section">{earned?earned+'분 · '+(earned*P.wonPerMinute).toLocaleString('ko-KR')+'원을 받았어요':credited?credited.toLocaleString('ko-KR')+'자를 인정했어요':'이번 글자는 인정되지 않았어요'}</Copy></View><InfoTip text="말한 내용과 AI 답변은 하루 기록에서 다시 볼 수 있어요." label="말하기 기록 도움말"/></View>
    {record.uncounted?<Copy>{SPEAKING_UNCOUNTED_TEXT[record.uncounted]}</Copy>:null}
    <SpeakingProgress data={data} dayKey={dayKey}/>
   </CardView>
   {cards}
   {readNote?<Notice tone="info">{readNote}</Notice>:null}
   {blockedNotice}
   {error?<Notice tone="error">{error}</Notice>:null}
   {saved?<CardView><Copy variant="caption" muted>{marked?'다시 연습할 질문이에요. 3일 뒤와 7일 뒤에 다시 보여 드려요.':'이 질문을 나중에 다시 연습하고 싶으면 표시해 두세요.'}</Copy><Action compact secondary label={marked?'다시 연습 표시 풀기':'다시 연습할래요'} onPress={()=>void toArchive(a=>setMarked(a,key,!marked,dayKey))}/></CardView>:null}
  </Page>;
 }
 if(record){
  const fb=record.feedback,waiting=record.followUpAnswer;
  const actions=busy?null:!fb?<><Action label="AI 답변 다시 받기" disabled={!callsLeft} onPress={()=>void askCoach(record.id,record.topicId,record.question,record.answer)}/><Link label="글자 인정 없이 연습만 마치기" onPress={()=>void finish(record)}/></>:waiting?<><Action label="다시 확인하고 마치기" disabled={!callsLeft} onPress={()=>void finish(record,waiting)}/><Link label="되묻는 답변 빼고 마치기" onPress={()=>void finish(record)}/></>:<><Action label="되묻는 질문에 답하기" icon="mic-outline" disabled={!callsLeft} onPress={()=>void listen('followUp')}/><Link label="건너뛰고 마치기" onPress={()=>void finish(record)}/></>;
  return <Page title={fb?'AI 답변':'답변 저장됨'} right={close} footer={actions?<View style={{gap:space.xxs}}>{actions}</View>:undefined}>
   {questionCard}
   {fb?<>
    <CardView><View style={{flexDirection:'row',alignItems:'center',gap:2}}><Copy variant="label">되묻는 질문</Copy>{waiting?null:<InfoTip text={['답하면 글자를 2배로 인정해요.','건너뛰어도 돼요.']} label="되묻는 질문 도움말" style={{marginVertical:-6}}/>}</View><Copy {...koreanTitle.props} variant="section" style={koreanTitle.style}>{fb.followUp}</Copy>{fb.followUpKo?<View testID="speaking-ko-line"><Copy variant="caption" muted>{fb.followUpKo}</Copy></View>:null}{waiting?<Copy>{waiting}</Copy>:null}</CardView>
    <CardView><Copy variant="label">잘한 점</Copy><Copy>{fb.good}</Copy>{fb.goodKo?<View testID="speaking-ko-line"><Copy variant="caption" muted>{fb.goodKo}</Copy></View>:null}<Copy variant="label">{missedLabel}</Copy><Copy>{fb.missed}</Copy>{fb.missedKo?<View testID="speaking-ko-line"><Copy variant="caption" muted>{fb.missedKo}</Copy></View>:null}</CardView>
    {cards}
    {readNote?<Notice tone="info">{readNote}</Notice>:null}
    {blockedNotice}
   </>:busy?null:<Notice tone="warning">아직 AI 답변을 받지 못했어요. 말한 내용은 저장되어 있어요.</Notice>}
   {!callsLeft&&!busy?<Notice tone="warning">오늘 AI 답변 100회를 모두 썼어요. 말한 내용은 남아 있고, 내일 이어서 받을 수 있어요.</Notice>:null}
   {error?<Notice tone="error">{error}</Notice>:null}
   {busy?<LoadingState label="AI 답변을 기다리고 있어요"/>:null}
   <CardView><View style={{flexDirection:'row',alignItems:'center',gap:2}}><Copy variant="caption" muted>{'내가 말한 내용 · '+(record.answerChars??spokenChars(record.answer)).toLocaleString('ko-KR')+'자'}</Copy>{(record.answerChars??0)>record.answer.length?<InfoTip text={['긴 답변은 앞부분만 저장해요.','글자 수는 말한 만큼 모두 인정해요.']} label="긴 답변 도움말" style={{marginVertical:-6}}/>:null}</View><Copy>{record.answer}</Copy></CardView>
  </Page>;
 }
 const start=question?<Action label="말로 답하기" icon="mic-outline" disabled={!ready||busy||answering||blocked||!callsLeft} onPress={()=>void listen('answer')}/>:topic?.aiBrief&&!topic.askTopic&&!busy?<Action label="질문 다시 받기" disabled={!callsLeft} onPress={()=>void fetchQuestion()}/>:null,another=other&&!busy?<Link label="다른 질문" onPress={other}/>:null;
 return <Page title="말하기" right={close} footer={start||another?<View style={{gap:space.xxs}}>{start}{another}</View>:undefined}>
  {questionCard}
  {answering?<LoadingState label="AI 답변을 기다리고 있어요"/>:null}
  {!question&&busy?<LoadingState label="질문을 받고 있어요"/>:null}
  <CardView>
   <SpeakingProgress data={data} dayKey={dayKey}/>
   <Copy variant="caption" muted>길게 말해도 끊기지 않아요. 말한 글자를 모두 인정하고, 같은 질문도 고쳐 말하면 다시 인정돼요.{weight>1?' 일본어는 글자를 '+weight+'배로 인정해요.':weight<1?' 영어는 알파벳이 빨리 쌓여서 절반만 인정해요.':''}</Copy>
   {topic?.notice?<Copy variant="caption" muted>{topic.notice}</Copy>:null}
  </CardView>
  {topic?.askTopic&&!question?<CardView><Field label={topic.ask?.label??'어떤 주제로 말할까요?'} value={customTopic} onChangeText={setCustomTopic} maxLength={topic.ask?.maxLength??40} placeholder={topic.ask?.placeholder??'예: 좋아하는 책'}/><Action label="질문 받기" disabled={!ready||busy||!customTopic.trim()||!callsLeft} onPress={()=>void fetchQuestion()}/></CardView>:null}
  {blockedNotice}
  {!callsLeft?<Notice tone="warning">오늘 AI 답변 100회를 모두 썼어요. 내일 다시 할 수 있어요.</Notice>:null}
  {error?<Notice tone="error">{error}</Notice>:null}
 </Page>;
}
