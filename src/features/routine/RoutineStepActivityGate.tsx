import {useEffect,useRef} from 'react';
import {AppState} from 'react-native';
import {routineStepActivityPayload,routineStepCard,syncRoutineStepActivity} from '../../lib/routineStepActivity';
import {useRoutine} from './RoutineProvider';

/**
 * BL-97: keeps the Lock Screen routine card in step with the running routine step. Reads only, changes nothing.
 * Sends again when the app comes back to the front, since iOS only lets a card start while the app is in front.
 */
export function RoutineStepActivityGate(){
 const {data,dayKey,ready}=useRoutine(),payload=ready?routineStepActivityPayload(routineStepCard(data,dayKey)):null;
 const sent=useRef<string|null|undefined>(undefined),latest=useRef(payload);
 latest.current=payload;
 useEffect(()=>{
  if(!ready||sent.current===payload)return;
  sent.current=payload;
  void syncRoutineStepActivity(payload);
 },[ready,payload]);
 useEffect(()=>{
  const sub=AppState.addEventListener('change',s=>{if(s==='active'&&ready){sent.current=latest.current;void syncRoutineStepActivity(latest.current)}});
  return()=>sub?.remove?.();
 },[ready]);
 return null;
}
