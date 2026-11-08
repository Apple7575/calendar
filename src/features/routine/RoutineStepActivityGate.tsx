import {useEffect,useRef} from 'react';
import {AppState} from 'react-native';
import {routineStepActivityPayload,routineStepCard,syncRoutineStepActivity} from '../../lib/routineStepActivity';
import {useRoutine} from './RoutineProvider';
import {useHideLockSubject} from './useHideLockSubject';

/**
 * BL-97: keeps the Lock Screen routine card in step with the running routine step. Reads only, changes nothing.
 * Sends again when the app comes back to the front, since iOS only lets a card start while the app is in front.
 * Nothing goes out until the BL-45 switch is read, so a card never shows a real step name for a moment.
 * The first send after opening always goes (sent starts undefined), so a card left from a finished routine or an earlier
 * day is taken away then: the app cannot end it while closed.
 */
export function RoutineStepActivityGate(){
 const {data,dayKey,ready}=useRoutine(),[hideSubject,,hideLoaded]=useHideLockSubject();
 const live=ready&&hideLoaded,payload=live?routineStepActivityPayload(routineStepCard(data,dayKey,Date.now(),{hideSubject})):null;
 const sent=useRef<string|null|undefined>(undefined),latest=useRef(payload);
 latest.current=payload;
 useEffect(()=>{
  if(!live||sent.current===payload)return;
  sent.current=payload;
  void syncRoutineStepActivity(payload);
 },[live,payload]);
 useEffect(()=>{
  const sub=AppState.addEventListener('change',s=>{if(s==='active'&&live){sent.current=latest.current;void syncRoutineStepActivity(latest.current)}});
  return()=>sub?.remove?.();
 },[live]);
 return null;
}
