import {StackActions,useNavigation} from '@react-navigation/native';
import {useEffect,useMemo,useState} from 'react';
import {onScreenLink,openPendingScreenLink,type ScreenLinkNav} from '../../lib/screenLink';
import {useRoutine} from './RoutineProvider';

type Root={isReady?:()=>boolean;getRootState?:()=>any;getState?:()=>any;navigate:(name:string,params?:object)=>void;dispatch:(action:unknown)=>void};

/**
 * BL-27: 기다리던 calendarapp://diary · today · routine 링크를 로그인·데이터·내비게이션이 준비되면 연다.
 * FocusLinkOpener와 같은 모양이다. ready만 읽고, 화면 이동만 한다.
 */
export function ScreenLinkOpener({signedIn}:{signedIn:boolean}){
 const {ready}=useRoutine();
 const root=useNavigation() as unknown as Root;
 const nav=useMemo<ScreenLinkNav>(()=>({
  isReady:()=>root.isReady?.()??true,
  getRootState:()=>root.getRootState?.()??root.getState?.(),
  navigate:(name,params)=>root.navigate(name,params),
  popTo:(name,params)=>root.dispatch(StackActions.popTo(name,params)),
  push:(name,params)=>root.dispatch(StackActions.push(name,params)),
 }),[root]);
 const [tick,setTick]=useState(0);
 useEffect(()=>onScreenLink(()=>setTick(n=>n+1)),[]);
 useEffect(()=>{
  if(openPendingScreenLink({signedIn,ready},nav)!=='waiting'||!signedIn||!ready)return;
  const retry=setTimeout(()=>setTick(n=>n+1),250);
  return ()=>clearTimeout(retry);
 },[signedIn,ready,tick,nav]);
 return null;
}
