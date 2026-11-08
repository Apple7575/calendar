import {useEffect,useRef} from 'react';
import {AppState} from 'react-native';
import {focusActivityPayload,focusActivityState,syncFocusActivity} from '../../lib/focusActivity';
import {useRoutine} from './RoutineProvider';
import {useHideLockSubject} from './useHideLockSubject';

/**
 * BL-34: keeps the Lock Screen card in step with the focus timer. Reads the timer only, changes nothing.
 * Sends again when the app comes back to the front, since iOS only lets a card start while the app is in front.
 * Rendered in RootNavigator beside the other gates.
 */
export function FocusActivityGate(){
 const {data,ready}=useRoutine(),[hideSubject]=useHideLockSubject();
 // BL-45: switching the subject off changes the card's subject, so the module ends the card and starts a new one
 // (a subject is an attribute and cannot be updated). The app is in front then, so iOS allows the new card.
 const payload=ready?focusActivityPayload(focusActivityState(data,Date.now(),{hideSubject})):null;
 const sent=useRef<string|null|undefined>(undefined),latest=useRef(payload);
 latest.current=payload;
 useEffect(()=>{
  if(!ready||sent.current===payload)return;
  sent.current=payload;
  void syncFocusActivity(payload);
 },[ready,payload]);
 useEffect(()=>{
  const sub=AppState.addEventListener('change',s=>{if(s==='active'&&ready){sent.current=latest.current;void syncFocusActivity(latest.current)}});
  return()=>sub?.remove?.();
 },[ready]);
 return null;
}
