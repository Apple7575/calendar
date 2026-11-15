import {useExperienceFeedback} from './ExperienceFeedbackProvider';
import {focusRestScene} from './nonPenaltyScenes';
import {timerCueKind} from '../../lib/focusCue';
import {canStartBreak,focusClockLag,focusBreakWait,focusRampStatus,focusRoundProgress,focusRewardPreview,focusRunCredit,focusRunSeconds} from '../../lib/focusRamp';
import {focusQuitPenalty,penaltyLabel} from '../../lib/focusPenalty';
import {canOfferThreeMore,startThreeMore,threeMoreLeft} from '../../lib/threeMore';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import React,{useEffect,useRef,useState} from 'react';
import {Text,useWindowDimensions,View} from 'react-native';
import {useTimerScreenHold} from './useTimerScreenHold';
import {useIsFocused} from '@react-navigation/native';
import {setFocusTimerInFront} from '../../lib/focusNoiseScreen';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {RootScreenProps} from '../../navigation/types';
import {adjustBookTimer,breakLength,earnedBreakSeconds,finishFocusRun,finishWithoutPhoto,pauseBookTimer,resumeBookTimer,settleBookTimer,skipBookBreak,startBookTimer,takeEarnedBreak} from '../../lib/bookStudy';
import {bookDisplaySeconds,bookRestOvertime} from '../../lib/bookTimerTime';
import * as Crypto from 'expo-crypto';
import {handwritingAccess} from '../../lib/handwriting';
import {activePriorityTask} from '../../lib/priorityPlan';
import {pagesPreview} from '../../lib/handwriting';
import {canDeclareFinish,canTakeHandwritingPhoto,FOCUS_OVERTIME_FLASH_SECONDS,focusClockInverted} from '../../lib/focusFlow';
import {focusTheme,overtimeTheme} from '../../theme/themes';
import {StatusBar} from 'expo-status-bar';
import {useRoutine} from './RoutineProvider';
import {useRestAlarmSetting} from './useRestAlarmSetting';
import {useRestAlarmRinging} from './useRestAlarmRinging';
import {stopRingingRestAlarm} from '../../lib/restAlarmState';
import {FocusClock} from './FocusClock';
import {useRewardUse} from './RewardUseToggle';
import {focusJourney} from '../../lib/focusJourney';
import {FocusMascot} from './FocusMascot';
import {loadFocusQuestions,takeFocusQuestion} from '../../lib/focusQuestions';
import {useStudyFeedback} from './useStudyFeedback';
import {gateTimerButton,loadPassMinutes,onPassMinutes,passMinutes} from '../../lib/useGate';
import {askNextStudy,reservedStudy,startReservedStudy} from '../../lib/studyReservation';
/** 뒤집힘이 끝난 타이머. 시간을 조정해 목표를 다시 넘어도 또 번쩍이지 않게 한다. 표시 전용이라 저장하지 않는다. */
let flashFinishedTimer:string|undefined;
/** S2-11 (Diana): in landscape the sides keep the safe area or 12 pt, whichever is larger (the top row and clock start at 0 there). */
export const LANDSCAPE_EDGE=12;
export function FocusTimerScreen({navigation}:RootScreenProps<'FocusTimer'>){
 const feedback=useExperienceFeedback();
 const inFront=useIsFocused(),sceneVisible=useRef(inFront);useEffect(()=>{sceneVisible.current=inFront;return()=>{sceneVisible.current=false;};},[inFront]);useEffect(()=>{setFocusTimerInFront(inFront);return()=>setFocusTimerInFront(false)},[inFront]);/* BL-114: 필기 확인 등 다른 화면에선 집중 소리를 멈춘다 */
 const {data,dayKey,update,readSaved}=useRoutine(),timer=data.bookTimer,insets=useSafeAreaInsets(),[clock,setClock]=useState(Date.now()),[error,setError]=useState(''),[cue,setCue]=useState<string|null>(null);
 const takeRest=()=>{let before:typeof timer,transitioned:string|undefined;
  void update(s=>{before=s.bookTimer;const next=takeEarnedBreak(s);if(next.bookTimer?.phase==='break'&&before?.phase==='focus')transitioned=next.bookTimer.id;return next;}).then(()=>{
   if(!transitioned||!sceneVisible.current)return;const saved=readSaved();if(saved.bookTimer?.id!==transitioned)return;
   const scene=focusRestScene(before,saved.bookTimer);if(scene)feedback.show({...scene,next:{label:'휴식 타이머 보기',onPress:feedback.dismiss}});
  }).catch(e=>setError(e.message));
 };
 // 휴식 보상 차임은 휴식 버튼이 열릴 때만(Felix 검토): 휴식에서 돌아온 공부는 시계가 끝나도 아직 휴식이 안 열릴 수 있다.
 useStudyFeedback(cue?{kind:timerCueKind(cue.slice(cue.lastIndexOf(':')+1),data,clock),id:cue}:null);
 useEffect(()=>{const id=setInterval(()=>setClock(Date.now()),250);return()=>clearInterval(id)},[]);
 useEffect(()=>{void loadFocusQuestions()},[]);
 useEffect(()=>{if(timer?.running&&Date.now()>=timer.endsAt+(timer.phase==='focus'?focusClockLag(data,Date.now())*1000:0)){setCue(timer.id+':'+timer.phase);if(timer.phase==='break')void update(s=>settleBookTimer(s)).catch(e=>setError(e.message))}},[clock,timer?.running,timer?.endsAt,update]);
 // Landscape: the sound row sits in the top bar, left of the rotate button, so it adds no line and clears the clock and panel.
 const alarmRinging=useRestAlarmRinging(),window=useWindowDimensions(),wide=window.width>window.height,[alarmOn,setAlarmOn]=useRestAlarmSetting(),hold=useTimerScreenHold(true,'focus'),rotate=hold.rotate,toMain=()=>hold.leave(()=>navigation.popTo('Main')),use=useRewardUse();
 // BL-55 (Felix review): with the gate on, use on and no pass, the time-use button opens the gate (hold.leave frees the rotation).
 const [passLen,setPassLen]=useState(passMinutes());
 useEffect(()=>{const off=onPassMinutes(setPassLen);void loadPassMinutes().then(setPassLen);return off;},[]);
 const gateButton=gateTimerButton(use.native,passLen,timer?.phase);
 // #35: 휴식 뒤(1~4단계)에는 시계도 휴식 버튼이 열리는 순간에 맞춘다. 표시만 늦추고 계산은 그대로다.
 const lag=focusClockLag(data,clock),remaining=timer?bookDisplaySeconds(timer,Math.max(clock,Date.now()))+(timer.phase==='focus'?lag:0):0,restOvertime=timer?bookRestOvertime(timer,Math.max(clock,Date.now())):null;
 const access=handwritingAccess(data,timer?.subject??'',clock),ramp=focusRampStatus(data,clock);
 useEffect(()=>{if(access.ready&&data.handwritingReceipts?.some(r=>r.subject===timer?.subject&&r.rewardStatus==='pending'))void update(s=>s).catch(e=>setError(e.message))},[access.ready,data.handwritingReceipts,timer?.subject,update]);
 if(timer?.phase==='focus'&&remaining<=-FOCUS_OVERTIME_FLASH_SECONDS)flashFinishedTimer=timer.id;
 const flashDone=!!timer&&flashFinishedTimer===timer.id,inverted=focusClockInverted(timer?.phase??'idle',remaining,ramp.needsPlan?null:restOvertime,flashDone);
 const reward=focusRewardPreview(data,timer?.subject??'',clock),reserved=reservedStudy(data,clock);
 const onJourney=!!ramp.required&&!ramp.needsPlan&&timer?.phase!=='break'&&restOvertime===null&&(timer?.phase!=='focus'||timer.rewardMode==='output');
 // The clock is one 25-minute round: the marks already paid this round plus what this run has studied since.
 const roundAt=focusRoundProgress(data,timer?.phase==='focus'?Math.max(0,focusRunCredit(data,clock)-lag):timer?.awaitingChoice===true?timer.carrySeconds??0:0,clock),journey=onJourney?focusJourney(roundAt.studied,roundAt.required):null;
 const mascotFrame={timerId:timer?.id??'',phase:timer?.phase??'idle',credit:Math.floor(focusRunCredit(data,clock)),elapsed:timer?.phase==='break'?breakLength(timer)-remaining:Math.floor(focusRunSeconds(data,clock))},message=error||use.error||hold.error||hold.wake;
 // BL-21: 하루 한 번 "3분만 더". 스위치를 꺼도 이미 고른 3분은 지켜 준다(남은 시간 줄만 보인다).
 const switches=useFeatureSwitches(),quitDue=focusQuitPenalty(data,clock),moreLeft=threeMoreLeft(data,clock);
 const threeMore=moreLeft!==null?{left:moreLeft}:canOfferThreeMore(data,quitDue,clock,switches.threeMore)?{left:null,offer:()=>{void update(s=>startThreeMore(s,focusQuitPenalty(s,Date.now()),Date.now(),switches.threeMore)).catch(e=>setError(e.message))}}:undefined;
 return <View testID="focus-timer-screen" style={{flex:1,overflow:'hidden',backgroundColor:inverted?overtimeTheme.colors.background:focusTheme.colors.background,paddingTop:insets.top,paddingBottom:insets.bottom,paddingLeft:wide?Math.max(insets.left,LANDSCAPE_EDGE):insets.left,paddingRight:wide?Math.max(insets.right,LANDSCAPE_EDGE):insets.right}}><StatusBar style={inverted?'dark':'light'}/><FocusClock studiedSeconds={timer?.phase==='focus'?Math.floor(focusRunSeconds(data,clock)):undefined} breakWait={focusBreakWait(data,clock)} askQuit={()=>takeFocusQuestion('quit',dayKey)} journey={journey} rewardUse={use.busy?{label:'기기에 반영하고 있어요',onPress:()=>{}}:gateButton?.kind==='gate'?{label:gateButton.label,onPress:()=>hold.leave(()=>navigation.navigate('UseGate'))}:{label:gateButton?.label??(use.on?'스크린타임 끄기':'스크린타임 켜기 · '+use.wallet.balance+'분'),onPress:()=>void use.change(!use.on)}} character={size=>feedback.active?null:<FocusMascot frame={mascotFrame} size={size}/>} overtimeFlashDone={flashDone} quitPenalty={penaltyLabel(focusQuitPenalty(data,clock))} awaitingChoice={timer?.awaitingChoice===true} onDeclare={canDeclareFinish(data,clock)?()=>navigation.navigate('BookStudy',{capture:true,declare:true}):undefined} declareLabel={data.handwritingPending?.declared?'다 했어요 · 사진 이어서 ('+pagesPreview(data).total+'/100자)':undefined} onFinish={()=>{void update(s=>askNextStudy(finishWithoutPhoto(s),'ask-'+Date.now()),{penaltyReason:'?? ??? ??? ????'}).then(toMain).catch(e=>setError(e.message))}} restOvertime={ramp.needsPlan?null:restOvertime} requiredMinutes={ramp.required/60} needsPlan={ramp.needsPlan} design="A" left={remaining} total={timer?.phase==='break'?breakLength(timer):timer?.rewardMode==='output'&&ramp.required?Math.max(ramp.required,remaining):timer?.targetSeconds??timer?.duration??1500} onRotate={rotate} alarm={{on:alarmOn,onChange:setAlarmOn}} alarmOn={alarmOn} threeMore={threeMore} untilMinutes={roundAt.required/60} alarmRinging={alarmRinging} onStopAlarm={stopRingingRestAlarm} carried={timer?.carrySeconds??0} breakMinutes={earnedBreakSeconds(data,clock)/60} dueMinutes={reward.due} nextMinutes={reward.next} onBreak={canStartBreak(data,clock)?takeRest:undefined} onSkipBreak={()=>{if(ramp.needsPlan){navigation.replace('BookStudy');return;}const breakId=timer?.id;if(breakId)void update(s=>skipBookBreak(s,breakId,Crypto.randomUUID())).catch(e=>setError(e.message))}} onAdjust={seconds=>{void update(s=>adjustBookTimer(s,seconds)).catch(e=>setError(e.message))}} running={!!timer?.running} phase={timer?.phase??'idle'} subject={timer?.subject??reserved?.subject??'집중 공부'} ready={canTakeHandwritingPhoto(data,clock)} onClose={toMain} onPhoto={()=>navigation.navigate('BookStudy',{capture:true})} onLeaveNote={activePriorityTask(data,dayKey)?.startedAt?()=>navigation.navigate('PriorityPause'):undefined} onPause={()=>{const idle=!timer||timer.phase==='idle';if(!(ramp.needsPlan&&!timer?.running)&&idle&&!data.outputDraft&&reserved){const id=Crypto.randomUUID();void update(s=>startReservedStudy(s,id,Date.now())).catch(e=>setError(e.message));return;}if((ramp.needsPlan&&!timer?.running)||(idle&&!data.outputDraft)){navigation.replace('BookStudy');return;}void update(s=>!s.bookTimer||s.bookTimer.phase==='idle'?s.outputDraft?startBookTimer(s,Crypto.randomUUID(),s.outputDraft.subject,Date.now(),focusRampStatus(s).required,'output'):s:s.bookTimer.running?pauseBookTimer(s):resumeBookTimer(s)).catch(e=>setError(e.message))}}/>{message?<Text style={{color:inverted?overtimeTheme.colors.textMuted:focusTheme.colors.textMuted,textAlign:'center',paddingHorizontal:8,paddingVertical:4,fontSize:12}}>{message}</Text>:null}</View>;
}
