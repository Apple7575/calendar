import {PriorityMissionView} from './PriorityMissionView';
import React,{useContext,useEffect,useRef,useState} from 'react';
import {HomeBookmarkPresentation} from './HomeBookmarkPresentation';
import {useNavigation,useIsFocused} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {activePriorityTask,beginPriorityTask,beginWouldEndRun,priorityPlan,priorityTaskProgress,reconcilePriorityPlans,nextPriorityTask} from '../../lib/priorityPlan';
import {addDays} from '../../lib/dateUtils';
import {rewardChange} from '../../lib/rewardChange';
import {focusQuitPenalty,penaltyLabel} from '../../lib/focusPenalty';
import {useRoutine} from './RoutineProvider';
import {tellNotSaved} from './saveBehind';
import {Link} from './ui';
import {friendNudge} from '../../lib/friendNudge';
import {studiedToday} from '../../lib/routineActivity';
import {FriendNudgeBubble,useNudgeClosed} from './FriendNudgeBubble';
import {QuitAsk,useQuitQuestion} from './QuitAsk';
import {useQuitConfirm} from './useQuitConfirm';

/** fallback: 지금 할 우선 과제가 없을 때 말풍선이 여는 오늘의 다음 할 일. */
export function PriorityMissionCard({fallback}:{fallback?:{label:string;onPress:()=>void}}={}){
 const {data,dayKey,update,updateNow,ready,native}=useRoutine(),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 const screenFocused=useIsFocused(),{active,compact}=useContext(HomeBookmarkPresentation),focused=screenFocused&&active;
 const [clock,setClock]=useState(Date.now()),[error,setError]=useState(''),[startingId,setStartingId]=useState<string>(),startedAt=useRef(0);
 useEffect(()=>{if(!focused)return;setClock(Date.now());const t=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(t)},[focused]);
 const plan=priorityPlan(data,dayKey),pending=nextPriorityTask(data,dayKey,clock),task=pending??plan?.tasks[0],progress=task?priorityTaskProgress(data,task,clock):undefined;
 useEffect(()=>{if(focused&&ready&&plan?.tasks.some(t=>!t.completedAt&&priorityTaskProgress(data,t,clock).complete))void update(s=>reconcilePriorityPlans(s,dayKey)).catch(e=>setError(e.message))},[focused,ready,clock,plan,dayKey,update]);
 // Decision #78: the timer opens on the press. EarnedReward only ever shows committed rewards, so it comes over the timer once the save is done.
 const start=(id:string)=>{
  const at=Date.now();if(at-startedAt.current<800)return;
  setError('');let reward:ReturnType<typeof rewardChange>|undefined,saved:Promise<void>;
  try{saved=updateNow(s=>{const next=beginPriorityTask(s,dayKey,id,at);reward=rewardChange(s,next,dayKey);return next},{penaltyReason:'다른 우선 과제로 전환했어요'});}
  catch(e){setError(e instanceof Error?e.message:'공부를 시작하지 못했어요.');return;}
  startedAt.current=at;nav.navigate('FocusTimer');
  void saved.then(()=>{if(reward&&reward.minutes>0)nav.navigate('EarnedReward',{id:'start-'+id+'-'+at,kind:'plan',quantity:1,...reward,continueTo:'FocusTimer'});},()=>{startedAt.current=0;tellNotSaved('공부 시작을 저장하지 못해 되돌렸어요. 다시 눌러 주세요.');nav.popTo('Main',{screen:'Today'});});
 };
 /** Any task on this card can end the run, including the rows under the main one, so each press is checked for its own task. */
 // 오늘 탭 친구가 먼저 말 걸기(18:00·20:30, 오늘 공부 전일 때만). 루틴 완료가 아니라 공부했는지로 본다(S2-22). 말풍선만 띄우고 행동은 아래 시작 버튼이다.
 const {closed,close}=useNudgeClosed(dayKey),nudge=friendNudge({now:new Date(clock),dayKey,todayDone:studiedToday(data,dayKey),closed});
 const nudgeView=nudge?<FriendNudgeBubble nudge={nudge} onClose={()=>close(nudge.slot)} action={!compact&&plan&&!pending?fallback:undefined}/>:null;
 const penalty=penaltyLabel(focusQuitPenalty(data,clock)),confirm=useQuitConfirm(penalty,useQuitQuestion(dayKey));
 const open=(id:string)=>{const target=plan?.tasks.find(t=>t.id===id);if(!target||!beginWouldEndRun(data,target)){confirm.stay();start(id);return}setStartingId(id);confirm.press(()=>start(id))};
 const asking=confirm.open&&startingId?startingId:undefined;
 return <PriorityMissionView nudge={nudgeView} nudgeAction={nudge?.action} penaltyFor={id=>{const target=plan?.tasks.find(t=>t.id===id);return target&&beginWouldEndRun(data,target)?penalty:''}} quitNotice={task&&beginWouldEndRun(data,task)?penalty:''} askFor={asking} ask={asking?<QuitAsk question={confirm.question} onStay={confirm.stay} go={{label:(confirm.question?'마치고 시작':'한 번 더 누르면 시작해요')+' · '+penalty,onPress:()=>open(asking)}}/>:null} data={data} plan={plan} task={task} pending={pending} progress={progress} clock={clock} busy={false} ready={ready} error={error} warning={!!data.priorityPolicy?.enabled&&!!native?.supported&&!native.supportsPriorityGate} onStart={open} onEdit={()=>nav.navigate('PriorityPlan',{day:dayKey})} onTomorrow={()=>nav.navigate('PriorityPlan',{day:addDays(dayKey,1)})}/>;
}

export function PriorityContinuationCard(){
 const {data,dayKey}=useRoutine(),task=activePriorityTask(data,dayKey),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 if(!task?.startedAt||data.bookTimer?.phase!=='focus')return null;
 return <Link label="멈추고 메모" onPress={()=>nav.navigate('PriorityPause')}/>;
}
