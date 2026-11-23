import {MascotVisible} from './mascotVisibility';
import {useExperienceFeedback} from './ExperienceFeedbackProvider';
import {reviewCompleteScene} from './nonPenaltyScenes';
import { useIsFocused,useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as Crypto from "expo-crypto";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Alert, AppState, Platform, Switch,Text, View } from "react-native";
import { Grade, Rating } from "ts-fsrs";
import { additionalPlan,additionalProgress,studyDeckProgress,additionalCandidates, answerAdditionalWord, pickAdditionalWord, pendingAdditionalWords, startAdditionalStudy, addDeck, answerWord, decodeCard, deferredReviewCount, earn, getDay, Level, pickStudyWord, parseDeckText, pendingWords, planStudy, scheduler, studyProgress } from "../../lib/routineModel";
import { balanceAnswer } from "../../lib/reviewBalance";
import { listVocab } from "../../lib/vocab";
import { RootScreenProps, RootStackParamList } from "../../navigation/types";
import { useTheme } from "../../theme/ThemeContext";
import { useRoutine } from "./RoutineProvider";
import { Action, CardView, Copy, Icon, Link, Mascot, Page, Progress, u } from "./ui";
import { StudyCard } from "./StudyCard";
import { StudyRatingBar } from "./StudyRatingBar";
import { additionalRewardStatus } from '../../lib/studyRewards';
import { canUndoStudy } from '../../lib/studyHistory';
import { DeckRow } from "../../lib/japaneseDeck";
import { AccountConnection } from "./AccountConnection";
import { AdditionalStudyChooser } from './AdditionalStudyChooser';
import { celebrate } from './Celebration';
import { tapSuccess } from '../../lib/haptics';
import {StudyFeedback,useStudyFeedback} from './useStudyFeedback';
import {AdditionalCompletionCard} from './AdditionalCompletionCard';
import {usePresentedStudyWord} from './usePresentedStudyWord';
import {WordRewardProgress} from './WordRewardProgress';
import {gradeRewardSeconds} from '../../lib/wordGrade';
import {MY_DECK_ID} from '../../lib/myWordsId';
import {useToastSource} from './NudgeToast';
import {InfoTip} from './InfoTip';
import {captureStudySecondsReceipt,confirmStudySecondsReceipt,createStudySecondsBoundary,currentStudyToastDay,studySecondsWordStepTitle,studySecondsCompletionDetail,type StudySecondsReceipt} from './studySecondsToast';


export { StudySettingsScreen,StudyPreferencesScreen } from './StudySettingsScreens';
export { StudyHomeScreen } from './StudyHomeScreen';

export function RoutineStudySessionScreen({ route, navigation }: RootScreenProps<"RoutineStudySession">) {
  const { accountId,data, ready, dayKey, update,updateNow,readSaved,undoStudy,retryStudyAdjustment } = useRoutine();
  const sceneFeedback=useExperienceFeedback(),focused=useIsFocused(),sceneVisible=useRef(focused);
  const toast=useToastSource(),secondsBoundary=useRef(createStudySecondsBoundary()),secondsSeen=useRef(new Set<string>());
  const displayScope=useRef({account:accountId??'',day:dayKey,focused,foreground:AppState.currentState==='active'});
  useLayoutEffect(()=>{
    displayScope.current={account:accountId??'',day:dayKey,focused,foreground:AppState.currentState==='active'};
    secondsBoundary.current.update(displayScope.current);
  },[accountId,dayKey,focused]);
  useLayoutEffect(()=>()=>secondsBoundary.current.dispose(),[]);
  useEffect(()=>{sceneVisible.current=focused;return()=>{sceneVisible.current=false;};},[focused]);
  const deckId=route.params.deckId;
  const additional = route.params.mode === "additional";
  const level: Level = route.params.level;
  const [revealedKey, setRevealedKey] = useState<string | null>(null), [busy, setBusy] = useState(false);
  // 11/14: the card just answered, hidden while its scoring waits one frame so the next card can show first.
  const [skipKey,setSkipKey]=useState<string|null>(null);
  const [clock, setClock] = useState(() => new Date());
  const [error, setError] = useState<string | null>(null);
  const [addedMinutes,setAddedMinutes]=useState(0);
  const [encouragement,setEncouragement]=useState('');
  const [feedback,setFeedback]=useState<StudyFeedback|null>(null);
  useStudyFeedback(feedback);
  const celebrated=useRef(new Set<string>());
  const startedAt = useRef(Date.now());
  const answeredKey = useRef<string|null>(null), answeredAt = useRef(0);
  const sessionDay = useRef(dayKey);
  const day = getDay(data, dayKey);
  const extra=additionalPlan(data,dayKey,deckId);
  const reward=additionalRewardStatus(data,dayKey);
  const progress = additional ? additionalProgress(data,dayKey,deckId) : studyDeckProgress(data,dayKey,deckId);
  const pending = useMemo(()=>additional
    ?pendingAdditionalWords(data,dayKey,deckId,skipKey??undefined)
    :pendingWords(data,dayKey,level,deckId,skipKey??undefined),[additional,data,dayKey,deckId,level,skipKey]);
  const pick=(rows:typeof pending,at:Date)=>additional?pickAdditionalWord(rows,at,extra?.lastWordId):pickStudyWord(rows,dayKey,at,day.lastStudyWordId);
  const candidate=pick(pending,clock);
  const lastEvent=data.reviewHistory?.at(-1);
  const restored=lastEvent?.voidedAt&&lastEvent.day===dayKey&&(lastEvent.mode==='additional')===additional&&(!deckId||lastEvent.deckId===deckId)?{id:lastEvent.wordId,reps:lastEvent.before.reps,token:lastEvent.id}:undefined;
  const word=usePresentedStudyWord(`${dayKey}:${additional}:${level}:${deckId??'all'}`,pending,candidate,restored);
  const startMore = async (kind:'new'|'review'|'quick',count=10) => {
    if(busy)return;setBusy(true);setError(null);setFeedback(null);
    try {await update(s=>startAdditionalStudy(s,dayKey,kind,count,new Date(),deckId));navigation.setParams({mode:'additional',level:'full'});setAddedMinutes(0);setRevealedKey(null);setClock(new Date());}
    catch(e){setError(e instanceof Error?e.message:'학습을 준비하지 못했어요.');}finally{setBusy(false);}
  };
  const wordKey = word ? `${word.id}:${word.card.reps}` : "waiting";
  const revealed = revealedKey === wordKey;
  useEffect(() => {
    if (!additional && ready && !day.plan && sessionDay.current === dayKey) void update(s => planStudy(s, dayKey)).catch(e => setError(e.message));
  }, [additional, ready, !!day.plan, dayKey, update]);
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    const listener = AppState.addEventListener("change", state => {
      displayScope.current={...displayScope.current,foreground:state==='active'};secondsBoundary.current.update(displayScope.current);
      startedAt.current = Date.now(); if (state === "active") setClock(new Date());
    });
    return () => { clearInterval(timer); listener.remove(); };
  }, []);
  useEffect(() => { startedAt.current = Date.now(); }, [wordKey]);
  const finishMinimum = async (goalLevel:Level='min') => {
    setBusy(true);
    try {
      let added=0;
      await update(s => {
        const p=studyProgress(getDay(s,dayKey));if(goalLevel==='full'?!p.full:!p.min)return s;
        return s;
      });
      navigation.replace("RoutineReward", { unit: "words", level: goalLevel, added });
    } catch (e) { setError(e instanceof Error ? e.message : "저장하지 못했어요."); }
    finally { setBusy(false); }
  };
  // The next card shows at once and the save runs behind it (BL-109). The time and seconds are fixed here so a later re-count gives the same result.
  // 11/14: the scoring itself (rewards, plans, progress) also waits one frame, so the tap is not held by it. When no other card
  // is waiting the answer may bring this card back or finish the session, so that case scores at once as before.
  const answer = (grade: Grade) => {
    if (!word || busy || answeredKey.current===wordKey) return;
    answeredKey.current=wordKey; answeredAt.current=Date.now(); setError(null);
    const at=new Date(), seconds=(Date.now()-startedAt.current)/1000;
    const ticket=secondsBoundary.current.capture(),toastToken=toast.capture(dayKey);
    const key=wordKey,nextUp=pick(pending.filter(card=>card.id!==word.id),at);
    if(!nextUp){score(grade,at,seconds,ticket,toastToken,key,false);return;}
    setSkipKey(key);setRevealedKey(null);startedAt.current=Date.now();
    setEncouragement(grade===Rating.Again?'다시 만나는 것도 공부예요. 편하게 기억을 확인해요.':'');
    requestAnimationFrame(()=>setTimeout(()=>score(grade,at,seconds,ticket,toastToken,key,true),0));
  };
  const score=(grade:Grade,at:Date,seconds:number,ticket:ReturnType<typeof secondsBoundary.current.capture>,toastToken:ReturnType<typeof toast.capture>,wordKey:string,deferred:boolean)=>{
    if(!word)return;
    let secondsReceipt:StudySecondsReceipt|null=null;
    let target = 0, previous = 0, completed=0, previousDone=0, total=0, batch='';
    try {
      const saved = updateNow(s => {
        if(additional){
          const before=getDay(s,dayKey),next=answerAdditionalWord(s,dayKey,word.id,grade,at,seconds,deckId,word.card.reps),after=getDay(next,dayKey);
          secondsReceipt=captureStudySecondsReceipt(s,next,dayKey,word.id);
          target=(after.bonus?.words??0)+(after.bonus?.quick??0);previous=(before.bonus?.words??0)+(before.bonus?.quick??0);
          const a=additionalProgress(s,dayKey,deckId),b=additionalProgress(next,dayKey,deckId);previousDone=a.done;completed=b.done;total=b.total;batch=additionalPlan(next,dayKey,deckId)?.ids.join('|')??'';
          return next;
        }
        previous = getDay(s, dayKey).paid.words;
        let next = answerWord(s, dayKey, word.id, grade, at, seconds, level,deckId,word.card.reps);
        secondsReceipt=captureStudySecondsReceipt(s,next,dayKey,word.id);
        const a=studyDeckProgress(s,dayKey,deckId),b=studyDeckProgress(next,dayKey,deckId);previousDone=a.done;completed=b.done;total=b.total;batch=getDay(next,dayKey).plan?.ids.join('|')??'';
        target=getDay(next,dayKey).paid.words;
        return next;
      });
      setSkipKey(k=>k===wordKey?null:k); setClock(new Date());
      if(!deferred){setRevealedKey(null); startedAt.current = Date.now();}
      setEncouragement(grade===Rating.Again?'다시 만나는 것도 공부예요. 편하게 기억을 확인해요.':'');
      void saved.then(()=>{
        if(!secondsBoundary.current.isCurrent(ticket,currentStudyToastDay()))return;
        const confirmed=confirmStudySecondsReceipt(secondsReceipt,readSaved(),dayKey);
        const receipt=confirmed&&!secondsSeen.current.has(confirmed.eventKey)?confirmed:null;
        if(receipt)secondsSeen.current.add(receipt.eventKey);
        const reportSeconds=(coveredByExistingFeedback=false)=>{if(receipt)toast.reward(toastToken,{eventKey:receipt.eventKey,day:receipt.day,text:receipt.text,savedDeltaSeconds:receipt.seconds,coveredByExistingFeedback});};
        const gained=Math.max(0,target-previous);
        setAddedMinutes(value=>value+gained);
        const celebrationKey=`${dayKey}:${additional}:${deckId??'all'}:${batch}:${completed}`;
        if(completed>previousDone&&completed===total&&!celebrated.current.has(celebrationKey)){
          celebrated.current.add(celebrationKey);
          if(sceneVisible.current){
            const saved=readSaved(),ids=new Set(batch.split('|')),samples=saved.words.filter(w=>ids.has(w.id)).map(w=>w.fields?.Word??w.front);
            const scene=reviewCompleteScene(celebrationKey,completed,samples,gained);
            const accepted=sceneFeedback.show({...scene,detail:studySecondsCompletionDetail(scene.detail,receipt),next:{label:'학습 화면으로',onPress:sceneFeedback.dismiss}});
            if(accepted){setFeedback({kind:'complete',id:celebrationKey});tapSuccess();}
            reportSeconds(accepted);
          }
        }else if(gained>0){
          // 저장이 끝난 뒤, 단어 보상 구간이 실제로 올라간 만큼만 보여 준다(G4). 분량 완료와 겹치면 큰 축하가 +분을 이미 보여 주므로 생략한다.
          // Legacy celebrate returns void: combine visible title, but never claim accepted coverage.
          celebrate({kind:'wordStep',minutes:gained,character:'C02',...(receipt?{title:studySecondsWordStepTitle(gained,receipt)}:{})});
        }else reportSeconds();
      },()=>{if(answeredKey.current===wordKey)answeredKey.current=null;if(!secondsBoundary.current.isCurrent(ticket,currentStudyToastDay()))return;setError('방금 채점을 저장하지 못해 되돌렸어요. 다시 채점해 주세요.');});
    } catch (e) { setSkipKey(k=>k===wordKey?null:k);answeredKey.current=null;setError(e instanceof Error ? e.message : "응답을 저장하지 못했어요."); }
  };
  // A double tap on a grade must not open the next card's answer now that the buttons no longer wait.
  const reveal=()=>{if(Date.now()-answeredAt.current>=300)setRevealedKey(wordKey);};
  const previews = word && revealed ? scheduler.repeat(decodeCard(word.card), clock) : null;
  const intervalLabel = (due: Date) => {
    const minutes = Math.max(1, Math.ceil((due.getTime() - clock.getTime()) / 60000));
    return minutes < 60 ? `${minutes}분 후` : minutes < 1440 ? `${Math.round(minutes / 60)}시간 후` : `${Math.round(minutes / 1440)}일 후`;
  };
  const myDeck=deckId===MY_DECK_ID;
  const details=[
    ...(deckId?[`${data.decks.find(d=>d.id===deckId)?.name??'선택한 덱'} · 이 덱만 학습 중`]:[]),
    `${progress.done}/${progress.total}장 완료${progress.excluded?` · ${progress.excluded}장 제외`:''}`,
    `응답 ${additional?extra?.responses??0:day.responses}회`,
    ...(myDeck?['내 단어는 보상 구간에는 들어가지 않아요.']:[`이번 구간 ${reward.pending}/${reward.required}장 · ${reward.untilNext}장 더 완료하면 +5분`,`다음 구간은 ${reward.required+5}장에 +5분`,`오늘 단어 적립 합계 ${reward.earned}분`]),
  ];
  const grading = !word || sessionDay.current !== dayKey ? undefined : <StudyRatingBar revealed={revealed} busy={busy||!!data.pendingStudyAdjustment} onReveal={reveal} onAnswer={answer} interval={grade=>previews?intervalLabel(balanceAnswer(data,word,previews[grade].card).due):''} reward={grade=>word?gradeRewardSeconds(day,word.id,grade):0}/>;
  const undo=async()=>{if(busy)return;const event=data.reviewHistory?.find(e=>e.id===data.studyUndo?.eventId);setBusy(true);setFeedback(null);try{await undoStudy();answeredKey.current=null;if(event)navigation.setParams({level:event.level??'full',deckId:event.deckId,mode:event.mode==='additional'?'additional':undefined});setRevealedKey(null);setAddedMinutes(0);setClock(new Date());}catch(e){setError(e instanceof Error?e.message:'채점을 취소하지 못했어요.');}finally{setBusy(false);}};
  const title=additional ? "추가 학습" : level === "min" ? "작게 복습하기" : "오늘의 학습";
  return <MascotVisible.Provider value={!sceneFeedback.active}><Page title={title} showHeader={false} footer={grading} floatingFooter fillContent={!!word}>
    <View testID="study-session-top" style={[u.row,{gap:6,marginLeft:-10,minHeight:44}]}>
      <Link label="닫기" onPress={() => navigation.goBack()} />
      <View style={{flex:1,gap:3}}>
        <View style={[u.row,{gap:8}]}><View style={{flex:1}}><Progress thin value={progress.total ? progress.done / progress.total : 0} label={`${title} 진행률 · ${progress.total}장 중 ${progress.done}장`} /></View><Copy size={13} weight="700">{`${progress.done}/${progress.total}`}</Copy></View>
        {!myDeck?<Copy muted size={12}>{`+5m ${reward.pending}/${reward.required}`}</Copy>:null}
      </View>
      {!word&&canUndoStudy(data,dayKey)?<Link label="채점 취소" onPress={()=>void undo()}/>:null}
    </View>
    {encouragement?<Copy muted size={12}>{encouragement}</Copy>:null}
    {error ? <Copy>{error}</Copy> : null}
    {data.pendingStudyAdjustment?<CardView><Copy>채점을 취소했어요. 기기의 학습 보상을 되돌리는 중이에요.</Copy><Link label="보상 복원 다시 시도" onPress={retryStudyAdjustment}/></CardView>:null}
    {sessionDay.current !== dayKey ? <CardView><Copy>새 하루가 시작됐어요. 기록은 저장했어요.</Copy><Action label="오늘 학습으로 돌아가기" onPress={() => navigation.goBack()} /></CardView> : word ? <><StudyCard fill key={wordKey} word={word} revealed={revealed} onReveal={reveal} details={details} exampleWords={data.words} onUndo={canUndoStudy(data,dayKey)&&!busy?()=>void undo():undefined}/><View style={{height:48}}/></> : <CardView>
      <View style={[u.between,{alignItems:'flex-start'}]}><View style={{flex:1}}><Copy size={23} weight="800">{!ready || !day.plan ? "오늘 카드를 준비하고 있어요" : additional ? "추가 분량을 마쳤어요" : progress.full ? "오늘 분량을 마쳤어요" : "계속 공부할 수 있어요"}</Copy></View><InfoTip label="단어 보상 규칙 도움말" text={['다음 복습이 내일 이후로 넘어가야 1장 완료예요.','‘다시’와 당일 재학습은 응답 횟수에만 기록돼요.','기본·추가 학습을 합쳐 10장, 그다음 15장, 20장처럼 5장씩 늘어난 분량마다 5분이에요.','하루 상한 없이 새벽 4시에 10장부터 다시 시작해요.']}/></View>
      <View testID="study-session-details" style={{gap:2}}>{details.map(line=><Copy key={line} muted size={12}>{line}</Copy>)}</View>
      {!additional&&pendingAdditionalWords(data,dayKey,deckId).length?<Action label="하던 추가 학습 이어하기" disabled={busy} onPress={()=>navigation.setParams({mode:'additional',level:'full'})}/>:<AdditionalStudyChooser deferredCount={deferredReviewCount(data,dayKey,deckId)} newCount={additionalCandidates(data,dayKey,'new',deckId).length} reviewCount={additionalCandidates(data,dayKey,'review',deckId).length} busy={busy||!ready} onStart={(kind,count)=>void startMore(kind,count)}/>}
      {ready&&progress.full?(additional?<AdditionalCompletionCard plan={extra} count={progress.total} excluded={progress.excluded}/>:<View testID="study-batch-complete" style={{gap:6,paddingBottom:10}}><View style={[u.row,{gap:8}]}><Mascot size={36} action="A26"/><Copy size={14} weight="700">오늘 분량 {progress.total}장 완료</Copy></View><WordRewardProgress excluded={progress.excluded}/></View>):null}
      {level === "min" && progress.min ? <Link label="작은 목표 보상 보기" onPress={() => void finishMinimum()} /> : null}
      {data.studyRewardPolicy?.quickEnabled?<Action secondary label="짧은 복습 3장 · 완료 수에 합산" disabled={busy||!ready} onPress={()=>void startMore('quick')}/>:null}
      {deckId?<Link label="다른 덱의 오늘 학습 이어가기" onPress={()=>navigation.setParams({deckId:undefined,mode:undefined})}/>:null}
    </CardView>}
  </Page></MascotVisible.Provider>;
}


