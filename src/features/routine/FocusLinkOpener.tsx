import {useNavigation} from '@react-navigation/native';
import {useEffect,useState} from 'react';
import {onFocusLink,openPendingFocusLink} from '../../lib/focusLink';
import {useRoutine} from './RoutineProvider';

/**
 * S2-08: opens a held calendarapp://focus link once sign-in, data and the navigator are ready.
 * Rendered inside RoutineProvider but outside the stack; useNavigation there returns the container (React Navigation 7).
 */
export function FocusLinkOpener({signedIn}:{signedIn:boolean}){
 const {data,ready}=useRoutine();
 const navigation=useNavigation() as unknown as {isReady?:()=>boolean;navigate:(name:string)=>void};
 const [tick,setTick]=useState(0);
 useEffect(()=>onFocusLink(()=>setTick(n=>n+1)),[]);
 useEffect(()=>{
  if(openPendingFocusLink({signedIn,ready,data},navigation)!=='waiting'||!signedIn||!ready)return;
  // Sign-in and loading re-run this effect by themselves. Only the navigator, ready a moment after its first render, needs another look.
  const retry=setTimeout(()=>setTick(n=>n+1),250);
  return ()=>clearTimeout(retry);
 },[signedIn,ready,data,tick,navigation]);
 return null;
}
