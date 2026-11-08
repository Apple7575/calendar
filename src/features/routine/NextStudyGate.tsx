import {useCallback,useContext,useEffect,useRef} from 'react';
import {NavigationContainerRefContext} from '@react-navigation/native';
import {pendingNextStudyAsk,RESERVATION_POLICY,reservationAlarmAt,reservedStudy,studyReservations} from '../../lib/studyReservation';
import {syncNextStudyAlarm} from '../../lib/studyReservationAlarm';
import {rewardShownWithin} from '../../lib/rewardMoments';
import {notificationFace} from '../../lib/notificationFace';
import {streakWidgetPayload} from '../../lib/streakWidget';
import {useRoutine} from './RoutineProvider';
import {recallWriteAsk} from '../../lib/recallReward';
import {featureSwitches} from '../../lib/featureSwitches';
import {HIDDEN_SUBJECT} from '../../lib/focusActivity';
import {useHideLockSubject} from './useHideLockSubject';

/**
 * 화면 없이 도는 부분 (S1-10): 공부를 마치고 메인으로 돌아오면 "다음 공부는 언제?"를 한 번 열고, 예약 알림을 맞춘다.
 * CommitmentGate 옆, NavigationContainer 안에 둔다.
 */
/** A reward older than this is not celebrated (an app opened much later just shows the minutes). */
const CELEBRATE_MS=2*60000;
export function NextStudyGate(){
 const {data,ready,dayKey}=useRoutine(),nav=useContext(NavigationContainerRefContext),shown=useRef(''),latest=useRef(data);
 latest.current=data;
 const tryOpen=useCallback(()=>{
  if(!ready||!nav?.isReady())return;
  const ask=pendingNextStudyAsk(latest.current,Date.now());
  if(!ask||shown.current===ask.id)return;
  const root=nav.getRootState();
  if(root?.routes[root.index??0]?.name!=='Main')return; // 다른 흐름 중에는 끼어들지 않는다
  shown.current=ask.id;
  // BL-24 A: three lines first (2+ minutes of focus, within 10 minutes, 3 a day); that screen goes on to the reservation question.
  let write:ReturnType<typeof recallWriteAsk>=null;
  try{write=featureSwitches().recall?recallWriteAsk(latest.current,Date.now()):null;}catch{write=null;}
  if(write&&write.askId===ask.id){(nav as unknown as {navigate:(name:'RecallWrite',params:{askId:string;subject:string})=>void}).navigate('RecallWrite',{askId:ask.id,subject:write.subject});return;}
  (nav as unknown as {navigate:(name:'NextStudy',params:{id:string})=>void}).navigate('NextStudy',{id:ask.id});
 },[ready,nav]);
 useEffect(()=>{tryOpen()},[tryOpen,data]);
 useEffect(()=>nav?nav.addListener('state',tryOpen):undefined,[nav,tryOpen]);
 // S1-10: right after a start pays the reservation bonus, show the reward once, over the main tabs or the timer only.
 const celebrated=useRef(new Set<string>());
 const tryCelebrate=useCallback(()=>{
  if(!ready||!nav?.isReady())return;
  const now=Date.now(),row=studyReservations(latest.current).find(r=>r.rewardedAt!==undefined&&now-r.rewardedAt>=0&&now-r.rewardedAt<CELEBRATE_MS&&!celebrated.current.has(r.id));
  if(!row)return;
  // Another reward screen just now (the plan one when starting from a plan): stay quiet, the minutes are in the wallet.
  if(rewardShownWithin(CELEBRATE_MS,now)){celebrated.current.add(row.id);return;}
  const root=nav.getRootState(),name=root?.routes[root.index??0]?.name;
  if(name!=='Main'&&name!=='FocusTimer')return;
  celebrated.current.add(row.id);
  (nav as unknown as {navigate:(name:'EarnedReward',params:object)=>void}).navigate('EarnedReward',{id:'reservation-'+row.id,kind:'reservation',minutes:RESERVATION_POLICY.reward.minutes,cash:0,cashEnabled:false,quantity:1});
 },[ready,nav]);
 useEffect(()=>{tryCelebrate()},[tryCelebrate,data]);
 useEffect(()=>nav?nav.addListener('state',tryCelebrate):undefined,[nav,tryCelebrate]);
 const now=Date.now(),at=ready?reservationAlarmAt(data,now):null,subject=at===null?'':reservedStudy(data,now)?.subject??'';
 // S2-12: a reserved time is the user's own choice, so its face never worries.
 const face=at===null?undefined:notificationFace({at,kind:'chosen',today:dayKey,todayDone:streakWidgetPayload(data,dayKey).todayDone});
 // BL-45: with '잠금 화면·알림에 과목 숨기기' on, the notification (shown on the Lock Screen) says HIDDEN_SUBJECT. Waits until the switch is read.
 const [hideSubject,,hideLoaded]=useHideLockSubject();
 useEffect(()=>{if(ready&&hideLoaded)void syncNextStudyAlarm(at,hideSubject?HIDDEN_SUBJECT:subject,face).catch(()=>{});},[ready,hideLoaded,hideSubject,at,subject,face]);
 return null;
}
