import React,{useCallback,useLayoutEffect,useRef,useSyncExternalStore} from 'react';
import {AppState,View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {cancelTabMeasurement,finishTabMeasurement,pendingTabMeasurement,subscribeTabTransitions,type TabName} from '../lib/tabPerformance';

/** Existing tabs may not emit onLayout again, so also sample on focus after their first layout. */
export function MeasuredTabScreen({name,children}:{name:TabName;children:React.ReactNode}){
 const focused=useIsFocused(),laidOut=useRef(false),frames=useRef<number[]>([]);
 const requestId=useSyncExternalStore(subscribeTabTransitions,()=>pendingTabMeasurement(name),()=>null);
 const cancel=useCallback(()=>{frames.current.forEach(cancelAnimationFrame);frames.current=[]},[]);
 const measure=useCallback(()=>{
  cancel();
  const id=pendingTabMeasurement(name);
  if(!focused||!laidOut.current||id===null)return;
  if(AppState.currentState!=='active'){cancelTabMeasurement(name);return;}
  frames.current.push(requestAnimationFrame(()=>{
   frames.current.push(requestAnimationFrame(()=>{
    if(AppState.currentState==='active')finishTabMeasurement(name,id);
   }));
  }));
 },[focused,name,cancel,requestId]);
 useLayoutEffect(()=>{
  const listener=AppState.addEventListener('change',state=>{
   if(state!=='active'){cancel();cancelTabMeasurement(name);}
  });
  return()=>listener.remove();
 },[cancel,name]);
 useLayoutEffect(()=>{measure();return cancel},[measure,cancel]);
 return <View style={{flex:1}} onLayout={()=>{laidOut.current=true;measure()}}>{children}</View>;
}
