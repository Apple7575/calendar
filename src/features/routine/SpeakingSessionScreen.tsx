import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,KeyboardAvoidingView,Platform,StyleSheet,Text,TextInput,View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {useFocusEffect} from '@react-navigation/native';
import {askModelAnswer,askTopicQuestion,checkSpeakingFollowUp,clipPrevious,coachSpeakingAnswer} from '../../lib/speakingApi';
import {afterAnswer,attemptsOf,previousAttempt,questionKey,readsQuestion,setMarked,setModelAnswer,setQuestionRuby,upsertAttempt,type ArchiveModelPart,type SpeakingArchive} from '../../lib/speakingArchive';
import {furiganaLevel,scopeRequest,scopeSummary,setFuriganaLevel,setStructureChips,setTopicScope,showsStructureChips,topicProjects,topicScopeSetting} from '../../lib/speakingSettings';
import {baseTopicId,guideKeyForTopic,isGuideKey,topicGuide,topicScope,type GuideKey} from '../../../supabase/functions/_shared/speakingGuides';
import type {RubySeg} from '../../../supabase/functions/_shared/speakingRuby';
import {ensureSpeakingArchiveMigrated,keepAudio,loadArchive,updateArchiveWith,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {loadSpeakingCalls,speakingCallsLeft} from '../../lib/speakingCalls';
import {SPEAKING_SAMPLE,speakingCaptureAvailable,startSpeakingCapture,type SpeakingStop} from '../../lib/speakingCapture';
import {answerForAi,attachSpeakingFeedback,canStartSpeaking,creditSpeakingReadAloud,nextSpeakingQuestion,saveSpeakingAnswer,saveSpeakingFollowUp,settleSpeaking,SPEAKING_POLICY,SPEAKING_UNCOUNTED_TEXT,speakingRecords,spokenChars,type SpeakingRecord} from '../../lib/speaking';
import {clearDraft,loadDraft,saveDraft} from '../../lib/speakingDraft';
import {speakingCharWeight} from '../../lib/speakingTopics';
import {anySpeakingTopic} from '../../lib/speakingPacks';
import {linkSetForPack,loadLinkSets,watchLinkSets,type SpeakingLinkSet} from '../../lib/speakingLinkSets';
import {rewardChange} from '../../lib/rewardChange';
import {clockLabel} from '../../lib/focusJourney';
import {RootScreenProps} from '../../navigation/types';
import {koreanTitle} from '../../theme/tokens';
import {useRoutine} from './RoutineProvider';
import {CardView,Copy,Link,LoadingState,Notice,Page} from './ui';
import {SpeakingReadAloud,type ReadAloudKind} from './SpeakingReadAloud';
import {readAloudMarks} from './speaking/readAloudWords';
import {GlassPopover,type Anchor} from './radio/GlassPopover';
import {speakingCoverId} from './speakingCoverScenes';
import {SpeakingThemed,SPEAKING_ACCENT,SPEAKING_REC} from './speaking/speakingTheme';
import {CARD_TITLE,Chip,ControlRow,DIM,DockTimes,FG,MainButton,MUTED,PopRow,PopTitle,RewardSteps,SessionDock,SessionTopCard,SideButton,SpeakingShell} from './speaking/SpeakingShell';
import {SpeakingResult,type ResultTab} from './speaking/SpeakingResult';
import {QuestionVoiceButton} from './speaking/QuestionVoiceButton';
import {liveLines,rewardCells,todayChars} from './speaking/speakingViewModel';
import {RubyText} from './speaking/RubyText';
import {QuestionMoreButton} from './speaking/QuestionMoreMenu';
import {CustomScopeSheet,GUIDE_NAMES,GuideSheet,ScopeEditor,SpeakSheet,StructureFlow} from './speaking/SpeakingGuideParts';
import {SpeakPill} from './speaking/SpeakingRows';

const STOP_TEXT:Record<SpeakingStop,string>={denied:'마이크·음성 인식 권한이 필요해요. 설정에서 허용해 주세요. 지금까지 말한 내용은 남아 있어요.',silent:'한동안 말소리가 들리지 않아 잠시 멈췄어요. 지금까지 말한 내용은 남아 있어요.',failed:'음성 인식이 멈췄어요. 지금까지 말한 내용은 남아 있어요.'};
const join=(a:string,b:string)=>a+(a&&b?' ':'')+b;
/**
 * One spoken answer. It may be held and carried on, so what came before each stretch is kept apart from what is being heard.
 * beforeText: the hand-fixed text when carrying on from the edit step (A안 이어 말하기). The reward still counts `before` (what was heard).
 */
type Speaking={kind:'answer'|'followUp';before:string;beforeText?:string;text:string;secondsBefore:number;startedAt:number;held:boolean};
/** What was heard, waiting to be fixed by hand before it is saved. The reward counts `heard`.
 * 11/19 #CJ6Y5 키보드로 입력: heard ''로 시작한다. 손으로 쓴 글은 고친 글과 같은 규칙(들린 글자만 인정)이라 0자 인정. */
type Draft={kind:'answer'|'followUp';heard:string;text:string;seconds:number};
type Reading={kind:ReadAloudKind;id:string;source:string;sourceKo?:string;ruby?:RubySeg[];text:string;credited:boolean};
/** 모범답안(받은 그대로): 가이드 문단·요미가나는 새 서버에서만. */
type GotModel={key:string;text:string;ko?:string;parts?:ArchiveModelPart[];guideKey?:GuideKey;ruby?:RubySeg[]};
/** 이 질문에 앞서 받은 가이드(기타·내 질문 묶음은 서버가 고른 것). 모범답안과 코치가 같은 가이드를 쓰게 다시 보낸다. */
function knownGuide(a:SpeakingArchive|undefined,key:string):GuideKey|undefined{
 if(!a)return undefined;
 const q=a.questions[key]?.guideKey;if(isGuideKey(q))return q;
 const list=attemptsOf(a,key);for(let i=list.length-1;i>=0;i--){const g=list[i].guideKey;if(isGuideKey(g))return g}
 return undefined;
}
type Stopper=()=>Promise<{text:string;audio:string[]}>;
/** The archive is a keepsake: a failed write never blocks speaking or the reward. */
const writeArchive=async(records:SpeakingRecord[],fn:(a:SpeakingArchive)=>SpeakingArchive)=>{try{await updateArchiveWith(records,fn)}catch{}};
/** A light tap when +5분 is earned. Never blocks anything. */
const lightHaptic=()=>{try{const H=require('expo-haptics');void Promise.resolve(H.impactAsync(H.ImpactFeedbackStyle.Light)).catch(()=>{})}catch{}};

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
 const {data,dayKey,update,ready}=useRoutine();
 const topic=route.params?.topicId?anySpeakingTopic(route.params.topicId):undefined;
 const [recordId,setRecordId]=useState(route.params?.recordId),record:SpeakingRecord|undefined=speakingRecords(data).find(r=>r.id===recordId);
 const fixedQuestion=route.params?.question,{archive,ready:archiveReady}=useSpeakingArchive();
 const [question,setQuestion]=useState<string|undefined>(fixedQuestion??(topic?nextSpeakingQuestion(data,topic,dayKey):undefined));
 const [draft,setDraft]=useState<Draft|null>(null),[confirmClose,setConfirmClose]=useState<Anchor>(null),[tab,setTab]=useState<ResultTab>('coach'),[fresh,setFresh]=useState<string|null>(null),[restoreDone,setRestoreDone]=useState(false),[reading,setReading]=useState<Reading|null>(null),[readNote,setReadNote]=useState(''),[modelBusy,setModelBusy]=useState(false),[gotModel,setGotModel]=useState<GotModel|null>(null);
 const [questionRuby,setQuestionRubyState]=useState<{question:string;ruby:RubySeg[]}|null>(null),[sheet,setSheet]=useState<'guide'|'scope'|'custom'|null>(null);
 const audio=useRef<string[]>([]),readStopper=useRef<Stopper|null>(null),readNow=useRef<Reading|null>(null),modelAsked=useRef(new Set<string>()),starting=useRef(false),sending=useRef(false);
 const [speaking,setSpeaking]=useState<Speaking|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[clock,setClock]=useState(Date.now()),[callsLeft,setCallsLeft]=useState<number>(SPEAKING_POLICY.dailyAiCalls),[customTopic,setCustomTopic]=useState(''),[answering,setAnswering]=useState(false);
 const stopper=useRef<Stopper|null>(null),asked=useRef(false),current=useRef(speaking);current.current=speaking;
 const P=SPEAKING_POLICY;
 // 11/20 #5DSYE: 링크로 만든 묶음의 질문이면 답하기 전에 AI 정리를 다시 볼 수 있다. 정리가 늦게 붙어도(watch) 버튼이 나타난다.
 const [linkSet,setLinkSet]=useState<SpeakingLinkSet|undefined>(undefined),packId=route.params?.topicId;
 useEffect(()=>{let on=true;const read=()=>{if(on)setLinkSet(linkSetForPack(packId))};void loadLinkSets().then(read).catch(()=>{});const off=watchLinkSets(read);return()=>{on=false;off()}},[packId]);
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
  try{
   // 11/16: 주제 id·고른 범위(겹치지 않게면 최근 질문 20개)·내 프로젝트 메모·언어를 같이 보낸다. 옛 서버는 모두 무시하고 질문만 준다.
   let a:SpeakingArchive|undefined;try{a=await loadArchive()}catch{}
   const project=baseTopicId(topic.id)==='my-project',projects=project&&a?topicProjects(a,topic.id):undefined;
   if(project&&!projects?.length){setError('프로젝트 메모를 먼저 적어 주세요. 주제 페이지에서 적을 수 있어요.');return}
   const got=await askTopicQuestion(dayKey,{topic:about,brief:topic.aiBrief,avoid,topicId:topic.id,scope:a?scopeRequest(a,topic.id):undefined,projects,language:topic.language});
   setQuestion(got.question);setQuestionRubyState(got.questionRuby?{question:got.question,ruby:got.questionRuby}:null);
  }catch(e){setError(e instanceof Error?e.message:'질문을 받지 못했어요.')}finally{setBusy(false)}
 },[topic,dayKey,customTopic]);
 useEffect(()=>{if(ready&&restoreDone&&topic&&topic.aiBrief&&!topic.questions?.length&&!question&&!recordId&&!asked.current){asked.current=true;void fetchQuestion()}},[ready,restoreDone,topic,question,recordId,fetchQuestion]);
 const shownTopic=topic??(record?anySpeakingTopic(record.topicId):undefined),language=shownTopic?.language??'ko-KR',weight=speakingCharWeight(shownTopic?.id??'');
 // 11/16: 주제 id를 늘 보낸다(답 가이드·짜임 체크). 일본어는 요미가나를 함께 받는다(speakingApi가 알아서).
 const style={language:shownTopic?.language,coach:shownTopic?.coach,topicId:shownTopic?.id??record?.topicId};
 const ja=language==='ja-JP',level=furiganaLevel(archive);

 /** Stops listening and keeps it all on screen to carry on or finish. Nothing is sent, so nothing can be lost here. */
 const hold=useCallback(async(message?:string)=>{
  const stop=stopper.current;stopper.current=null;
  let heard:string|undefined;
  if(stop){try{const got=await stop();heard=got.text;audio.current.push(...got.audio)}catch{}}
  setSpeaking(s=>s&&!s.held?{...s,text:heard||s.text,secondsBefore:s.secondsBefore+(Date.now()-s.startedAt)/1000,held:true}:s);
  if(message)setError(message);
 },[]);
 const listen=async(kind:'answer'|'followUp',before='',secondsBefore=0,beforeText?:string)=>{
  if(starting.current||listening||busy||readNow.current)return;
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
   // Carrying on (held, or 이어 말하기 from the edit step) keeps the recordings and the stored draft until the new draft replaces it.
   if(!before&&beforeText===undefined){audio.current=[];void clearDraft()}
   setDraft(null);setConfirmClose(null);
   setSpeaking({kind,before,beforeText,text:'',secondsBefore,startedAt:Date.now(),held:false});setClock(Date.now());
  }catch(e){setError(e instanceof Error?e.message:'음성 인식을 시작하지 못했어요.')}
  finally{starting.current=false}
 };
 /** Leaving mid-answer holds what was heard instead of dropping it. */
 const endReadingRef=useRef<()=>Promise<void>>(async()=>{});
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state!=='active'){void hold();void endReadingRef.current()}});return()=>sub.remove()},[hold]);
 useFocusEffect(useCallback(()=>()=>{void hold();void endReadingRef.current()},[hold]));

 /** The fixed model answer: asked once per question, after the first feedback, and kept in the archive. */
 const fetchModel=async(key:string,asking:string,hint?:GuideKey)=>{
  // Claimed before any await, so a double tap or a retry racing the first ask never asks twice.
  if(modelAsked.current.has(key))return;
  modelAsked.current.add(key);setModelBusy(true);
  try{
   let has=false,a:SpeakingArchive|undefined;try{a=await loadArchive();has=!!a?.questions[key]?.model}catch{}
   if(has){modelAsked.current.delete(key);return}
   const guide=hint??knownGuide(a,key),projects=baseTopicId(style.topicId??'')==='my-project'&&a?topicProjects(a,'my-project'):undefined;
   const m=await askModelAnswer(dayKey,asking,{...style,...(guide?{guide}:{})},projects);
   setGotModel({key,text:m.model,ko:m.modelKo,parts:m.parts,guideKey:m.guideKey,ruby:m.modelRuby});
   await toArchive(x=>setModelAnswer(x,key,m.model,m.modelKo,{parts:m.parts,guideKey:m.guideKey,modelRuby:m.modelRuby}));
  }catch{modelAsked.current.delete(key)}
  finally{setModelBusy(false)}
 };

 const askCoach=async(id:string,topicId:string,asking:string,answer:string)=>{
  setBusy(true);setError('');
  const key=questionKey(topicId,asking);let previous:string|undefined,ok=false,guide:GuideKey|undefined,usedGuide:GuideKey|undefined;
  try{const a=await loadArchive();previous=previousAttempt(a,key,id)?.answer;if(previous)previous=clipPrevious(previous);guide=knownGuide(a,key)}catch{}
  try{
   const res=await coachSpeakingAnswer(dayKey,asking,answerForAi(answer),{...style,topicId,...(guide?{guide}:{})},previous);await update(s=>attachSpeakingFeedback(s,id,res.feedback,res.verdict));ok=true;setTab('coach');setFresh(id+':answered');usedGuide=res.guideKey;
   await toArchive(a=>upsertAttempt(a,{id,feedback:res.feedback,improved:res.improved,improvedKo:res.improvedKo,scores:res.scores,progress:res.progress,
    guideKey:res.guideKey,structureCheck:res.structureCheck,interviewerAsk:res.interviewerAsk,factCheck:res.factCheck,improvedRuby:res.improvedRuby,answerRuby:res.answerRuby}));
  }catch(e){setError(e instanceof Error?e.message:'AI 답변을 받지 못했어요. 말한 내용은 남아 있어요.')}
  finally{setBusy(false)}
  if(ok&&speakingCallsLeft(dayKey)>0)await fetchModel(key,asking,guide??usedGuide);
 };
 /** Ends the session. A retry after a failure lands here again, and the record pays once. */
 const finish=async(r:SpeakingRecord,followUpAnswer?:string)=>{
  setBusy(true);setError('');
  try{
   const verdict=followUpAnswer?await checkSpeakingFollowUp(dayKey,r.question,answerForAi(r.answer),r.feedback!.followUp,followUpAnswer,style):undefined;
   let reward:ReturnType<typeof rewardChange>|undefined,credited=0,settled:SpeakingRecord|undefined;
   await update(s=>{const next=settleSpeaking(s,r.id,verdict);reward=rewardChange(s,next,dayKey);settled=speakingRecords(next).find(x=>x.id===r.id);credited=settled?.creditedChars??0;return next});
   const t=settled as SpeakingRecord|undefined;if(t)await toArchive(a=>afterAnswer(upsertAttempt(a,{id:t.id,creditedChars:t.creditedChars,minutes:t.minutes,followUpAnswer:t.followUpAnswer}),questionKey(t.topicId,t.question),dayKey));
   if(reward&&reward.minutes>0){lightHaptic();navigation.replace('EarnedReward',{id:r.id,kind:'speaking',quantity:credited,...reward})}
   else setFresh(r.id+':settled');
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
  setSpeaking(null);setConfirmClose(null);
  // 11/19: 키보드로 쓴 글에 이어 말했으면, 들린 게 적어도 쓴 글은 고치기 칸으로 돌려놓는다(말없이 사라지지 않게).
  if(spokenChars(said)<P.minChars&&!now.beforeText?.trim()){setError('말한 내용이 거의 없어요. 다시 말해 주세요.');return}
  const nd:Draft={kind:now.kind,heard:said,text:join(now.beforeText??now.before,heard),seconds};setDraft(nd);keepDraft(nd);
 };
 /** Saves the fixed text for the record and the AI; the characters paid are the ones heard. */
 /** A double tap on 보내기 saves once. */
 const send=async()=>{
  if(sending.current)return;sending.current=true;
  try{await sendNow()}finally{sending.current=false}
 };
 const sendNow=async()=>{
  const d=draft,edited=d?.text.trim();if(!d||!edited||busy)return;
  if(!spokenChars(d.heard)&&spokenChars(edited)<P.minChars){setError('조금 더 적어 주세요. 적은 글은 그대로 있어요.');return}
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
    const qr=questionRuby&&questionRuby.question===asking?questionRuby.ruby:undefined;
    await toArchive(a=>{const next=upsertAttempt(a,{id,at:rec.at,day:rec.day,topicId:rec.topicId,topicTitle:rec.topicTitle,question:rec.question,answer:edited,spoken:d.heard,answerChars:rec.answerChars??spokenChars(d.heard),seconds:rec.seconds,...(qr?{questionRuby:qr}:{})});return qr?setQuestionRuby(next,questionKey(rec.topicId,rec.question),qr):next});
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
 const startReading=async(kind:ReadAloudKind,source:string,sourceKo?:string,ruby?:RubySeg[])=>{
  if(starting.current||!record||listening||busy||readNow.current||!canStartSpeaking(data))return;
  starting.current=true;
  setError('');setReadNote('');
  const next:Reading={kind,id:record.id,source,sourceKo,ruby,text:'',credited:!!record.readAloud?.[kind]};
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
  const pct=readAloudMarks(now.source,heard).pct;let gained=0,already=false,failed=false;
  try{await update(s=>{const was=speakingRecords(s).find(x=>x.id===now.id)?.readAloud?.[now.kind];already=!!was;const next=creditSpeakingReadAloud(s,now.id,now.kind,heard,Date.now(),spokenChars(now.source));if(!was)gained=speakingRecords(next).find(x=>x.id===now.id)?.readAloud?.[now.kind]?.chars??0;return next})}catch{failed=true}
  await toArchive(a=>{const t=a.attempts.find(x=>x.id===now.id);return t?upsertAttempt(a,{id:now.id,readAloud:{...t.readAloud,[now.kind]:pct}}):a});
  setReadNote('따라 읽기 '+pct+'% · '+(gained?gained.toLocaleString('ko-KR')+'자를 인정했어요':failed?'인정을 저장하지 못했어요. 다시 읽어 주세요.':already?'이번 회차에서 이미 인정됐어요':'이번에는 인정할 글자가 없어요'));
 };
 /** 처음부터: 지금 읽던 것은 인정하지 않고 다시 듣는다. */
 const restartReading=async()=>{
  const now=readNow.current;if(!now||starting.current)return;
  readNow.current=null;const stop=readStopper.current;readStopper.current=null;
  if(stop){try{await stop()}catch{}}
  setReading(null);
  await startReading(now.kind,now.source,now.sourceKo,now.ruby);
 };
 /** ✕ → 버리기: 듣던 것은 멈추고, 보내지 않은 글·녹음·초안을 지운 뒤 나간다. */
 const discard=async()=>{
  const stop=stopper.current;stopper.current=null;
  if(stop){try{await stop()}catch{}}
  audio.current=[];setSpeaking(null);setDraft(null);setConfirmClose(null);void clearDraft();navigation.goBack();
 };


 /** 11/19 #CJ6Y5 ⋯ 키보드로 입력: 마이크 없이 빈 고치기 칸을 연다. 보내기부터는 말한 답과 같은 길(코치·되묻는 질문)로 간다. */
 const typeInstead=(kind:'answer'|'followUp')=>{
  if(starting.current||listening||busy||answering||readNow.current)return;
  setError('');setReadNote('');audio.current=[];void clearDraft();
  setDraft({kind,heard:'',text:'',seconds:0});
 };
 /** 일본어면 위 카드 제목도 요미가나(한자 위 작게). 글 안 괄호 읽기도 RubyText가 위로 올린다. */
 const cardRuby=(text:string,segs?:RubySeg[])=>ja&&text?<RubyText testID="card-ruby" segs={segs} text={text} level={level} style={CARD_TITLE}/>:undefined;
 const askedRuby=(q?:string,topicId?:string)=>!ja||!q?undefined:questionRuby?.question===q?questionRuby.ruby:topicId?archive.questions[questionKey(topicId,q)]?.questionRuby:undefined;

 const close=<Link label="닫기" onPress={()=>navigation.goBack()}/>;
 const shownQuestion=record?.question??question,topicTitle=record?.topicTitle??(topic?.askTopic&&customTopic.trim()?topic.title+' · '+customTopic.trim():topic?.title)??'말하기';
 const cover=speakingCoverId(shownTopic?.id??record?.topicId);
 const fixed=topic?.questions,other=fixedQuestion?undefined:fixed&&fixed.length>1?()=>setQuestion(q=>fixed[(fixed.indexOf(q!)+1)%fixed.length]):question&&topic?()=>void fetchQuestion(question):undefined,missedLabel=shownTopic?.missedLabel??'빠뜨린 점';
 const blocked=!canStartSpeaking(data),blockedNotice=blocked?<Notice tone="warning">공부 타이머가 진행 중이에요. 쉬는 시간이나 공부를 마친 뒤 시작할 수 있어요.</Notice>:null;
 const sample=SPEAKING_SAMPLE?<Text style={st.note}>웹 미리보기라 예시 답변이 자동으로 입력돼요. 마이크를 쓰지 않아요.</Text>:null;
 const askDiscard=(a:Anchor)=>setConfirmClose(a===null?{x:0,y:0,w:0,h:0}:a);
 /** ✕ → "말한 내용을 버릴까요?" 글래스 작은 창. 버리면 녹음과 초안도 지운다. */
 const discardPop=<GlassPopover open={!!confirmClose} onClose={()=>setConfirmClose(null)} anchor={confirmClose} place="below" align="right" width={270} height={190} label="말한 내용 버리기">
  <View style={{paddingVertical:6}}>
   <PopTitle>말한 내용을 버릴까요?</PopTitle>
   <Text style={st.popNote}>보내지 않은 말한 내용과 녹음이 사라져요.</Text>
   <PopRow danger label="버리기" onPress={()=>void discard()}/>
   <PopRow label={speaking?'계속 말하기':'계속 고치기'} onPress={()=>setConfirmClose(null)}/>
  </View>
 </GlassPopover>;

 if(speaking){
  const said=join(speaking.before,speaking.text),shown=join(speaking.beforeText??speaking.before,speaking.text),chars=spokenChars(said),seconds=Math.floor(speaking.secondsBefore+(speaking.held?0:Math.max(0,clock-speaking.startedAt)/1000));
  const saying=Math.floor((speaking.kind==='followUp'?chars*P.followUpWeight:chars)*weight),cells=rewardCells(data,dayKey,saying),lines=liveLines(shown);
  const follow=speaking.kind==='followUp'&&!!record?.feedback,head=follow?record!.feedback!.followUp:shownQuestion??'';
  return <SpeakingShell cover={cover}>
   <SessionTopCard cover={cover} title={head} titleNode={cardRuby(head,follow?undefined:askedRuby(shownQuestion,shownTopic?.id??record?.topicId))} sub={topicTitle+' · '+(speaking.held?'잠시 멈춤':speaking.kind==='answer'?'말하는 중':'되묻는 질문에 답하는 중')} onClose={askDiscard}/>
   <View style={st.listen}><View style={[st.dot,{backgroundColor:speaking.held?MUTED:SPEAKING_REC}]}/><Text style={st.listenText}>{speaking.held?'잠시 멈췄어요':'듣고 있어요'}</Text><Text style={st.clock}>{clockLabel(seconds)}</Text></View>
   <View testID="speaking-live-text" style={st.live}>
    {shown?<>{lines.past.map((l,i)=><Text key={i} style={st.past}>{l}</Text>)}<Text style={st.current}>{lines.current}</Text></>:<Text style={st.past}>말하면 여기에 글자로 나와요.</Text>}
    <Text style={st.note}>{chars.toLocaleString('ko-KR')+'자'+(speaking.kind==='followUp'?' · 되묻는 답변은 2배로 인정해요':'')+(cells.upcomingSteps?' · 이번에 +'+cells.upcomingSteps*P.stepMinutes+'분 예정':'')}</Text>
    {sample}
   </View>
   {error?<Notice tone="warning">{error}</Notice>:null}
   <SessionDock>
    <RewardSteps cells={cells.cells} label={'다음 +5분까지 '+cells.moreChars+'자 남음'}/>
    <DockTimes left={'오늘 '+cells.today.toLocaleString('ko-KR')+'자'} right={'+5분까지 '+cells.moreChars.toLocaleString('ko-KR')+'자'}/>
    {speaking.held?<ControlRow left={<SideButton icon="checkmark" text="다 말했어요" disabled={busy} onPress={()=>void finishSpeaking()}/>} center={<MainButton icon="mic" text="이어서 말하기" onPress={()=>void listen(speaking.kind,said,speaking.secondsBefore,shown)}/>}/>
    :<ControlRow left={<SideButton icon="pause" text="잠시 멈춤" onPress={()=>void hold()}/>} center={<MainButton tone="rec" icon="square" text="다 말했어요" disabled={busy} onPress={()=>void finishSpeaking()}/>}/>}
   </SessionDock>
   {discardPop}
  </SpeakingShell>;
 }
 if(reading)return <SpeakingReadAloud kind={reading.kind} source={reading.source} sourceKo={reading.sourceKo} ruby={ja?reading.ruby:undefined} level={level} heard={reading.text} credited={reading.credited} busy={busy} cover={cover} topicTitle={topicTitle} onDone={()=>void endReadingRef.current()} onRestart={()=>void restartReading()}/>;
 if(draft){
  const d=draft,follow=d.kind==='followUp'&&!!record?.feedback,head=follow?record!.feedback!.followUp:shownQuestion??'',heardChars=spokenChars(d.heard),typed=!heardChars;
  return <SpeakingShell cover={cover}>
   <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1}}>
    <SessionTopCard cover={cover} title={head} titleNode={cardRuby(head,follow?undefined:askedRuby(shownQuestion,shownTopic?.id??record?.topicId))} sub={topicTitle+(typed?' · 키보드로 입력':' · 다 말했어요')} onClose={askDiscard}/>
    <View style={st.listen}><View style={[st.dot,{backgroundColor:typed?SPEAKING_ACCENT:'#7AD68A'}]}/><Text style={st.listenText}>{typed?'키보드로 입력':heardChars.toLocaleString('ko-KR')+'자 · '+clockLabel(Math.floor(d.seconds))}</Text><Text style={[st.clock,{color:SPEAKING_ACCENT,fontSize:12}]}>{typed?'답을 적어 주세요':'글자를 누르면 고쳐요'}</Text></View>
    <TextInput testID="받아 적은 글 고치기" accessibilityLabel={typed?'답 적기':'받아 적은 글 고치기'} multiline autoFocus={typed&&!d.text} placeholder={typed?'여기에 답을 적어요':undefined} placeholderTextColor="rgba(235,235,245,0.35)" value={d.text} onChangeText={text=>{const nd={...d,text};setDraft(nd);keepDraft(nd)}} textAlignVertical="top" style={st.edit} selectionColor={SPEAKING_ACCENT} keyboardAppearance="dark"/>
    <Text style={st.note}>{typed?'키보드로 쓴 글은 글자 인정에 들어가지 않아요. 소리 내어 말한 글자만 인정돼요. AI 답변과 되묻는 질문은 그대로 받아요.'
     :'틀리게 적힌 곳만 고쳐 주세요. 글자 인정은 받아 적힌 '+heardChars.toLocaleString('ko-KR')+'자'+(d.kind==='followUp'?'의 2배':'')+'예요.'}</Text>
    {error?<Notice tone="error">{error}</Notice>:null}
    <SessionDock>
     {/* 키보드로 쓴 글은 "다시 말하기"(지우고 다시 듣기) 대신 이어 말하기만: 쓴 글이 말없이 사라지지 않게. */}
     <ControlRow left={typed?undefined:<SideButton icon="refresh" text="다시 말하기" disabled={busy||answering} onPress={()=>void listen(d.kind)}/>}
      center={<MainButton tone="accent" icon="arrow-up" text="보내기" disabled={busy||answering||!d.text.trim()} onPress={()=>void send()}/>}
      right={<SideButton icon="mic" text="이어 말하기" disabled={busy||answering} onPress={()=>void listen(d.kind,d.heard,d.seconds,d.text)}/>}/>
    </SessionDock>
   </KeyboardAvoidingView>
   {discardPop}
  </SpeakingShell>;
 }
 if(!record&&!topic)return <Page title="말하기" right={close}><CardView><Copy>이 말하기를 찾지 못했어요.</Copy></CardView></Page>;
 if(!speakingCaptureAvailable())return <Page title="말하기" right={close}><Notice tone="warning">말하기는 새 아이폰 빌드에서 쓸 수 있어요.</Notice></Page>;

 if(record){
  const attempt=archive.attempts.find(a=>a.id===record.id),key=questionKey(record.topicId,record.question),saved=archive.questions[key];
  const model=saved?.model?{text:saved.model,ko:saved.modelKo,parts:saved.parts,ruby:saved.modelRuby}:gotModel&&gotModel.key===key?{text:gotModel.text,ko:gotModel.ko,parts:gotModel.parts,ruby:gotModel.ruby}:undefined;
  const guide=topicGuide(record.topicId,saved?.guideKey??(gotModel?.key===key?gotModel.guideKey:undefined)??attempt?.guideKey);
  const list=attemptsOf(archive,key),n=list.findIndex(a=>a.id===record.id)+1,prevScores=list.slice(0,Math.max(0,n-1)).reverse().find(a=>a.scores)?.scores;
  const settled=record.status==='settled',fb=record.feedback,waiting=record.followUpAnswer,again=anySpeakingTopic(record.topicId),r=record;
  const earned=record.minutes??0,credited=record.creditedChars??0,said=record.answerChars??spokenChars(record.answer);
  const earnText=settled?(earned?'+'+earned+'분 · '+(earned*P.wonPerMinute).toLocaleString('ko-KR')+'원':credited?credited.toLocaleString('ko-KR')+'자를 인정했어요':'이번 글자는 인정되지 않았어요'):said.toLocaleString('ko-KR')+'자 말했어요';
  const earnSub=settled?credited.toLocaleString('ko-KR')+'자 인정 · 오늘 '+todayChars(data,dayKey).toLocaleString('ko-KR')+'자':fb?(waiting?'되묻는 답변을 확인하고 마쳐요':'되묻는 질문에 답하면 2배로 인정해요'):'답변을 저장했어요';
  const notices=<>
   {readNote?<Notice tone="info">{readNote}</Notice>:null}
   {fb||settled?blockedNotice:null}
   {!settled&&!callsLeft&&!busy?<Notice tone="warning">오늘 AI 답변 100회를 모두 썼어요. 말한 내용은 남아 있고, 내일 이어서 받을 수 있어요.</Notice>:null}
   {error?<Notice tone="error">{error}</Notice>:null}
   {/* 11/19 #F69QP: AI 답변이 없으면 막힌 게 아니라고, 할 수 있는 일을 알려 준다. */}
   {!settled&&!fb&&!busy?<Notice tone="info">말한 내용은 저장돼 있어요. AI 답변은 지금 다시 받거나, 닫았다가 나중에 다시 받거나(말하기 → 이어서), AI 답변 없이 마칠 수 있어요. 마치는 방법과 상관없이 글자 인정은 같아요.</Notice>:null}
   {busy&&fb?<LoadingState label="AI 답변을 기다리고 있어요"/>:null}
  </>;
  const bar=settled?{mark:saved?{on:!!saved.marked,onPress:()=>void toArchive(a=>setMarked(a,key,!saved.marked,dayKey))}:undefined,primary:again?{label:'한 번 더 말하기',icon:'mic' as const,onPress:()=>navigation.replace('SpeakingSession',{topicId:again.id})}:undefined}
   :busy?{}:!fb?{primary:{label:'AI 답변 다시 받기',disabled:!callsLeft,onPress:()=>void askCoach(r.id,r.topicId,r.question,r.answer)},secondary:{label:'AI 답변 없이 마치기',onPress:()=>void finish(r)}}
   :waiting?{primary:{label:'다시 확인하고 마치기',disabled:!callsLeft,onPress:()=>void finish(r,waiting)},secondary:{label:'되묻는 답변 빼고 마치기',onPress:()=>void finish(r)}}
   :{primary:{label:'되묻는 질문에 답하기',icon:'mic' as const,disabled:!callsLeft,onPress:()=>void listen('followUp')},secondary:{label:'건너뛰고 마치기',onPress:()=>void finish(r)}};
  return <SpeakingThemed><SpeakingResult record={record} attempt={attempt} previousScores={prevScores} cover={cover} n={n} earnText={earnText} earnSub={earnSub} uncounted={settled&&record.uncounted?SPEAKING_UNCOUNTED_TEXT[record.uncounted]:undefined}
   tab={tab} onTab={setTab} animate={fresh===record.id+':'+record.status?fresh:null} missedLabel={missedLabel} busy={busy} modelBusy={modelBusy} model={model}
   onRetryModel={fb&&callsLeft&&!modelBusy?()=>void fetchModel(key,record.question):undefined} credited={{improved:!!record.readAloud?.improved,model:!!record.readAloud?.model}}
   guide={guide} ruby={ja?{level,question:attempt?.questionRuby??saved?.questionRuby}:undefined}
   followVoice={fb&&!settled&&!waiting?{language,auto:archiveReady&&readsQuestion(archive)&&!busy}:undefined}
   guideNote={guideKeyForTopic(record.topicId)==='generic'&&model?.parts?.length?GUIDE_NAMES[guide.key]+' 가이드로 썼어요':undefined}
   onRead={(kind,text,ko,ruby)=>void startReading(kind,text,ko,ruby)} readDisabled={busy||blocked} notices={notices} onClose={()=>navigation.goBack()}
   menu={settled&&again?[{label:'같은 질문 다시 답하기',onPress:()=>navigation.replace('SpeakingSession',{topicId:again.id,question:r.question})}]
    // 11/19 #CJ6Y5: 되묻는 질문도 키보드로 답할 수 있다(⋯ 결과 메뉴).
    :!settled&&fb&&!waiting&&!busy&&callsLeft?[{label:'키보드로 답하기',onPress:()=>typeInstead('followUp')}]:[]} bar={bar}/></SpeakingThemed>;
 }
 // 2. 질문 받기: 가운데 질문 큰 글씨(+ 짜임 칩 한 줄), 아래 독에 오늘 보상 막대, 버튼 줄 [다른 질문] [말로 답하기] [⋯ 더 보기].
 const key=topic&&question?questionKey(topic.id,question):'',times=key?archive.attempts.filter(a=>questionKey(a.topicId,a.question)===key).length:0,marked=!!(key&&archive.questions[key]?.marked);
 const position=fixed?.length&&question&&fixed.includes(question)?'질문 '+(fixed.indexOf(question)+1)+' / '+fixed.length:topic?.aiBrief?'AI가 만든 질문':undefined;
 // 11/16 질문 범위(AI 주제): 카드 부제에 "범위: …", ⋯ 메뉴에서 바꾼다. 짜임 칩은 이 주제 가이드(기타는 받은 가이드, 없으면 PREP).
 const scoped=!!topic&&!topic.questions?.length&&!!topicScope(topic.id),summary=scoped&&topic?scopeSummary(archive,topic.id):'';
 const qGuide=topic?topicGuide(topic.id,key?knownGuide(archive,key):undefined):undefined,guideTitle=topic&&guideKeyForTopic(topic.id)!=='generic'?topic.title:undefined;
 const qRuby=ja&&question?(questionRuby?.question===question?questionRuby.ruby:archive.questions[key]?.questionRuby):undefined;
 const saveSetting=(fn:(a:SpeakingArchive)=>SpeakingArchive)=>void toArchive(fn);
 const scopeNow=scoped&&topic?topicScopeSetting(archive,topic.id):{};
 const canAskAgain=!busy&&!answering&&!!callsLeft&&!(topic?.askTopic&&!customTopic.trim());
 const cells=rewardCells(data,dayKey),asking=!!topic?.askTopic&&!question;
 const main=question?<MainButton icon="mic" text="말로 답하기" disabled={!ready||busy||answering||blocked||!callsLeft} onPress={()=>void listen('answer')}/>
  :asking?<MainButton icon="sparkles" text="질문 받기" disabled={!ready||busy||!customTopic.trim()||!callsLeft} onPress={()=>void fetchQuestion()}/>
  :topic?.aiBrief&&!busy?<MainButton icon="refresh" text="질문 다시 받기" disabled={!callsLeft} onPress={()=>void fetchQuestion()}/>
  :<MainButton icon="mic" text="말로 답하기" disabled onPress={()=>{}}/>;
 const help=['길게 말해도 끊기지 않아요. 말한 글자를 모두 인정하고, 같은 질문도 고쳐 말하면 다시 인정돼요.'+(weight>1?' 일본어는 글자를 '+weight+'배로 인정해요.':weight<1?' 영어는 알파벳이 빨리 쌓여서 절반만 인정해요.':''),'500자 → 1,000자 → 1,500자… 채울 때마다 5분·500원을 받아요. 되묻는 질문 답변은 2배로 인정해요.','정답 여부로 깎지 않아요.',...(topic?.notice?[topic.notice]:[])];
 const more=<QuestionMoreButton chips={showsStructureChips(archive)} onChips={on=>saveSetting(a=>setStructureChips(a,on))}
  read={readsQuestion(archive)} onRead={on=>saveSetting(a=>{const {readQuestion:_,...rest}=a.settings;return {...a,settings:on?rest:{...rest,readQuestion:false}}})}
  furigana={ja?{level,onChange:l=>saveSetting(a=>setFuriganaLevel(a,l))}:undefined}
  onGuide={()=>setSheet('guide')} scope={scoped?{sub:summary,onPress:()=>setSheet('scope')}:undefined} help={help}
  type={question?{onPress:()=>typeInstead('answer'),disabled:!ready||busy||answering||blocked||!callsLeft}:undefined} aiStatus/>;
 return <SpeakingShell cover={cover}>
  <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1}}>
   <SessionTopCard cover={cover} title={topicTitle} sub={summary?'범위: '+summary:position} onClose={()=>navigation.goBack()}/>
   <View style={st.center}>
    {answering?<LoadingState label="AI 답변을 기다리고 있어요"/>
    :question?<>
     {/* 11/16 질문 읽어 주기: 설정을 읽은 뒤에만 저절로(꺼 두었으면 버튼으로만). 마이크를 열면 이 화면이 바뀌며 멈춘다. */}
     <View style={st.kickerRow}><Text style={st.kicker}>이번 질문</Text><QuestionVoiceButton text={question} language={language} auto={archiveReady&&readsQuestion(archive)}/></View>
     {qRuby?<RubyText testID="question-ruby" segs={qRuby} text={question} level={level} style={st.qbig}/>
     :<Text {...koreanTitle.props} accessibilityRole="header" style={st.qbig}>{question}</Text>}
     {/* 11/16 짜임 칩(B안): 말하기 전에만 보인다(말하는 중 화면에는 없다). ⋯ 메뉴·말하기 설정에서 끈다. */}
     {qGuide&&showsStructureChips(archive)?<StructureFlow testID="structure-chips" steps={qGuide.short} length={qGuide.length}/>:null}
     {times||marked?<View style={st.chips}>{times?<Chip text={times+'번 답했어요'}/>:null}{marked?<Chip on text="다시 연습 표시"/>:null}</View>:null}
     {topic?.notice?<Text style={st.note}>{topic.notice}</Text>:null}
     {linkSet?.digest?<View style={{alignSelf:'flex-start',marginTop:4}}><SpeakPill icon="reader-outline" text="AI 정리 보기" label="AI 정리 보기" onPress={()=>navigation.navigate('SpeakingLinkDigest',{title:linkSet.title,digest:linkSet.digest!,...(linkSet.url?{url:linkSet.url}:{})})}/></View>:null}
    </>
    :asking?<View style={{gap:8}}>
     <Text style={st.kicker}>{topic?.ask?.label??'어떤 주제로 말할까요?'}</Text>
     <TextInput accessibilityLabel={topic?.ask?.label??'어떤 주제로 말할까요?'} value={customTopic} onChangeText={setCustomTopic} maxLength={topic?.ask?.maxLength??40} placeholder={topic?.ask?.placeholder??'예: 좋아하는 책'} placeholderTextColor="rgba(235,235,245,0.35)" style={st.askInput} selectionColor={SPEAKING_ACCENT} keyboardAppearance="dark" returnKeyType="done"/>
     {topic?.notice?<Text style={st.note}>{topic.notice}</Text>:null}
    </View>
    :busy?<LoadingState label="질문을 받고 있어요"/>:null}
   </View>
   {blockedNotice}
   {!callsLeft?<Notice tone="warning">오늘 AI 답변 100회를 모두 썼어요. 내일 다시 할 수 있어요.</Notice>:null}
   {error?<Notice tone="error">{error}</Notice>:null}
   <SessionDock>
    <RewardSteps cells={cells.cells} label={'다음 +5분까지 '+cells.moreChars+'자 남음'}/>
    <DockTimes left={'오늘 '+cells.today.toLocaleString('ko-KR')+'자'} right={cells.moreChars.toLocaleString('ko-KR')+'자 더 말하면 +5분'}/>
    <ControlRow left={other&&!busy&&!answering?<SideButton icon="refresh" text="다른 질문" onPress={other}/>:undefined} center={main} right={more}/>
   </SessionDock>
  </KeyboardAvoidingView>
  {qGuide?<GuideSheet open={sheet==='guide'} onClose={()=>setSheet(null)} guide={qGuide} title={guideTitle}/>:null}
  {scoped&&topic?<>
   <SpeakSheet open={sheet==='scope'} onClose={()=>setSheet(null)} label="질문 범위" title="질문 범위 바꾸기">
    <ScopeEditor topicId={topic.id} scope={scopeNow} summary={summary} onChange={next=>saveSetting(a=>setTopicScope(a,topic.id,next))} onCustom={()=>setSheet('custom')}/>
    <SpeakPill big tone="accent" icon="sparkles" text="이 범위로 새 질문 받기" disabled={!canAskAgain} onPress={()=>{setSheet(null);void fetchQuestion(question)}}/>
   </SpeakSheet>
   <CustomScopeSheet open={sheet==='custom'} onClose={()=>setSheet('scope')} scope={scopeNow} saveLabel={canAskAgain?'이 범위로 질문 받기':'저장'}
    onSave={(include,exclude)=>{const {recentIncludes:_,...cur}=scopeNow,ask=canAskAgain;setSheet(null);void toArchive(a=>setTopicScope(a,topic.id,{...cur,include:include||undefined,exclude:exclude||undefined})).then(()=>{if(ask)void fetchQuestion(question)})}}/>
  </>:null}
 </SpeakingShell>;
}

const st=StyleSheet.create({
 center:{flex:1,justifyContent:'center',gap:12,paddingVertical:16},
 kicker:{color:MUTED,fontSize:13,fontWeight:'700'},kickerRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},qbig:{color:FG,fontSize:23,lineHeight:32,fontWeight:'700'},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:4},
 askInput:{color:FG,fontSize:18,fontWeight:'600',minHeight:52,borderRadius:14,paddingHorizontal:14,borderWidth:1,borderColor:SPEAKING_ACCENT,backgroundColor:'rgba(255,255,255,0.06)'},
 listen:{flexDirection:'row',alignItems:'center',gap:8,marginTop:14},dot:{width:9,height:9,borderRadius:5},listenText:{color:FG,fontSize:14,fontWeight:'700'},clock:{marginLeft:'auto',color:FG,fontSize:15,fontWeight:'700',fontVariant:['tabular-nums']},
 // 받아 적힌 글은 위쪽에서 시작한다(대표님): 지금 문장이 화면 위 1/3쯤, 지난 문장 두 개만 흐리게 위에.
 live:{marginTop:18,gap:8},past:{color:DIM,fontSize:18,lineHeight:26,fontWeight:'600'},current:{color:FG,fontSize:18,lineHeight:27,fontWeight:'600'},
 note:{color:MUTED,fontSize:12,lineHeight:17,marginTop:6},
 edit:{flex:1,marginTop:14,color:FG,fontSize:18,lineHeight:27,fontWeight:'600',borderWidth:1,borderColor:SPEAKING_ACCENT,borderRadius:14,padding:12,backgroundColor:'rgba(255,255,255,0.04)'},
 popNote:{color:MUTED,fontSize:13,paddingHorizontal:16,paddingBottom:6},helpText:{color:FG,fontSize:14,lineHeight:20},
});
