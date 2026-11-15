import {useEffect,useState,useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import * as Crypto from 'expo-crypto';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../../navigation/types';
import {skipBookBreak,startBookTimer,saveFocusPlan} from '../../../lib/bookStudy';
import {bookDisplaySeconds} from '../../../lib/bookTimerTime';
import {startOutputStudy} from '../../../lib/handwriting';
import {FOCUS_MARKS,FOCUS_PLAN_MINUTES,FOCUS_STAGE_MINUTES,focusPlanMinutesDue,focusRampStatus} from '../../../lib/focusRamp';
import {rewardChange} from '../../../lib/rewardChange';
import {loadFocusQuestions,takeFocusQuestion} from '../../../lib/focusQuestions';
import {useExperienceFeedback} from '../ExperienceFeedbackProvider';
import {focusStartScene} from '../nonPenaltyScenes';
import {useNudgeToast} from '../NudgeToast';
import {useRoutine} from '../RoutineProvider';

/** 단계 막대 2·5·10·15·25분. */
export const STAGE_MINUTES=FOCUS_MARKS.slice(1).map(s=>s/60);
/** 계획 저장 보상(분). 시트 부제·버튼 글에 쓴다. 실제로 주는 계산은 claimFocusPlan·focusPlanMinutesDue 그대로. */
export const PLAN_REWARD_MINUTES=FOCUS_PLAN_MINUTES;

/**
 * 집중 시작·계획 저장(FocusRampStart에 있던 것을 그대로 옮김). 학습 탭 카드·집중 첫 화면·책 공부 화면이 같은 계산을 쓴다.
 * 시작은 계획 확인 → 출력 공부 → 단계 타이머, 휴식 중이면 휴식 건너뛰기. 보상·잠금·단계 표는 여기서 바꾸지 않는다.
 */
export function useFocusRamp({compact=false}:{compact?:boolean}={}){
 const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{data,update,readSaved,ready,dayKey}=useRoutine(),feedback=useExperienceFeedback();
 const [clock,setClock]=useState(Date.now()),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const id=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(id)},[]);
 const status=focusRampStatus(data,clock),minutes=status.required/60,until=STAGE_MINUTES[Math.max(0,status.level-1)]??minutes,timer=data.bookTimer,active=timer?.phase==='focus',resting=timer?.phase==='break'?timer:undefined;
 const breakLeft=resting?bookDisplaySeconds(resting,Math.max(clock,Date.now())):0,breakClock=String(Math.floor(breakLeft/60)).padStart(2,'0')+':'+String(breakLeft%60).padStart(2,'0');
 /** 이번 단계를 채우고 휴식을 누르면 받는 분(계획 1분이 남았으면 함께). */
 const stageReward=(FOCUS_STAGE_MINUTES[status.level]??0)+focusPlanMinutesDue(data);
 const openTimer=()=>{if(compact)nav.replace('FocusTimer');else nav.navigate('FocusTimer')};
 /** 저장했으면 true(부르는 쪽이 입력칸을 비운다). 보상이 생기면 보상 화면으로. */
 const submit=async(subject:string,plan:string):Promise<boolean>=>{
  if(busy)return false;setBusy(true);setError('');
  try{const id=Crypto.randomUUID();let result:ReturnType<typeof rewardChange>|undefined;await update(s=>{const next=saveFocusPlan(s,id,subject,plan);result=rewardChange(s,next,dayKey);return next});if(result&&result.minutes>0)nav.navigate('EarnedReward',{id,kind:'plan',quantity:1,...result});return true;}
  catch(e){setError(e instanceof Error?e.message:'계획을 저장하지 못했어요.');return false;}
  finally{setBusy(false)}
 };
 const start=async(subject:string)=>{if(busy)return;setBusy(true);setError('');const breakId=resting?.id;let before:typeof data.bookTimer,startedId:string|undefined;try{await update(s=>{before=s.bookTimer;if(breakId)return skipBookBreak(s,breakId,Crypto.randomUUID());const current=focusRampStatus(s);if(current.needsPlan)throw new Error('계획 한 줄부터 다시 시작해 주세요.');const next=startOutputStudy(s,Crypto.randomUUID(),subject);const started=startBookTimer(next,Crypto.randomUUID(),next.outputDraft!.subject,Date.now(),current.required,'output');startedId=started.bookTimer?.id;return started});openTimer();if(startedId){const saved=readSaved();if(saved.bookTimer?.id===startedId){const scene=focusStartScene(before,saved.bookTimer,focusRampStatus(saved).plan?.text??'');if(scene)feedback.show({...scene,next:{label:'타이머로 가기',onPress:feedback.dismiss}});}}}catch(e){setError(e instanceof Error?e.message:'집중을 시작하지 못했어요.')}finally{setBusy(false)}};
 return {status,minutes,until,active,resting,breakClock,stageReward,busy,error,setError,submit,start,openTimer};
}

/** 하루 한 번 계획 질문(작은 알림). 계획 입력이 화면에 있을 때만 꺼내 쓴다. 뒤에 깔린 화면이 그날 질문을 써 버리지 않게. */
export function useFocusPlanQuestion(asks:boolean){
 const {dayKey}=useRoutine(),[question,setQuestion]=useState<{day:string;text:string}|null>(null);
 useEffect(()=>{if(!asks||question?.day===dayKey)return;let live=true;void loadFocusQuestions().then(()=>{if(!live||AppState.currentState!=='active')return;const text=takeFocusQuestion('plan',dayKey);if(text)setQuestion({day:dayKey,text})});return()=>{live=false}},[asks,dayKey,question?.day]);
 useNudgeToast({day:dayKey,text:question?.day===dayKey?question.text:null,enabled:asks});
}

// 아직 공부가 진행 중이 아닐 때 고른 과목. 학습 탭 카드와 집중 첫 화면이 같은 값을 본다(앱을 끄면 사라지는 화면 값, 저장하지 않음).
let picked:string|undefined;
const pickListeners=new Set<()=>void>();
export function setFocusPick(subject:string|undefined){picked=subject;pickListeners.forEach(fn=>fn());}
export function useFocusPick():string|undefined{return useSyncExternalStore(fn=>{pickListeners.add(fn);return()=>{pickListeners.delete(fn)}},()=>picked,()=>picked);}
