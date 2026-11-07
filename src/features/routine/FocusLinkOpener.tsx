import {StackActions,useNavigation} from '@react-navigation/native';
import {useEffect,useMemo,useState} from 'react';
import {onFocusLink,openPendingFocusLink,type FocusLinkNav} from '../../lib/focusLink';
import {useRoutine} from './RoutineProvider';

type Root={isReady?:()=>boolean;getRootState?:()=>any;getState?:()=>any;navigate:(name:string)=>void;dispatch:(action:unknown)=>void};

/**
 * S2-08: opens a held calendarapp://focus link once sign-in, data and the navigator are ready.
 * Rendered inside RoutineProvider but outside the stack; useNavigation there returns the container (React Navigation 7).
 */
export function FocusLinkOpener({signedIn}:{signedIn:boolean}){
 const {data,ready}=useRoutine();
 const root=useNavigation() as unknown as Root;
 const nav=useMemo<FocusLinkNav>(()=>({
  isReady:()=>root.isReady?.()??true,
  getRootState:()=>root.getRootState?.()??root.getState?.(),
  navigate:name=>root.navigate(name),
  // The container has no popTo of its own; this is the same stack action screens use (navigation.popTo('FocusTimer')).
  popTo:name=>root.dispatch(StackActions.popTo(name)),
 }),[root]);
 const [tick,setTick]=useState(0);
 useEffect(()=>onFocusLink(()=>setTick(n=>n+1)),[]);
 useEffect(()=>{
  if(openPendingFocusLink({signedIn,ready,data},nav)!=='waiting'||!signedIn||!ready)return;
  // Sign-in and loading re-run this effect by themselves. Only the navigator, ready a moment after its first render, needs another look.
  const retry=setTimeout(()=>setTick(n=>n+1),250);
  return ()=>clearTimeout(retry);
 },[signedIn,ready,data,tick,nav]);
 return null;
}
