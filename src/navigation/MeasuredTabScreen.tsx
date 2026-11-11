import React,{useCallback,useLayoutEffect,useRef,useSyncExternalStore} from 'react';
import {AppState,View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {cancelTabMeasurement,finishTabMeasurement,pendingTabMeasurement,subscribeTabTransitions,type TabName} from '../lib/tabPerformance';

/** Existing tabs may not emit onLayout again, so also sample on focus after their first layout. */
export function MeasuredTabScreen({name,children}:{name:TabName;children:React.ReactNode}){
 const focused=useIsFocused(),laidOut=useRef(false),frames=useRef<number[]>([]),focus=useRef(focused),generation=useRef(0),ownedRequest=useRef<number|null>(null);
 focus.current=focused;
 const requestId=useSyncExternalStore(subscribeTabTransitions,()=>pendingTabMeasurement(name),()=>null);
 const cancel=useCallback(()=>{generation.current++;frames.current.forEach(cancelAnimationFrame);frames.current=[]},[]);
 const cancelOwned=useCallback(()=>{cancel();const id=ownedRequest.current;ownedRequest.current=null;if(id!==null)cancelTabMeasurement(name,id)},[cancel,name]);
 const measure=useCallback(()=>{
  cancel();
  const id=pendingTabMeasurement(name);
  if(!focus.current||!laidOut.current||id===null)return;
  if(AppState.currentState!=='active'){cancelTabMeasurement(name,id);return;}
  ownedRequest.current=id;
  const ticket=generation.current;
  const current=()=>focus.current&&generation.current===ticket&&ownedRequest.current===id&&pendingTabMeasurement(name)===id&&AppState.currentState==='active';
  frames.current.push(requestAnimationFrame(()=>{
   if(!current())return;
   frames.current.push(requestAnimationFrame(()=>{
    if(!current())return;
    ownedRequest.current=null;finishTabMeasurement(name,id);
   }));
  }));
 },[focused,name,cancel,requestId]);
 useLayoutEffect(()=>{
  const listener=AppState.addEventListener('change',state=>{
   if(state!=='active')cancelOwned();
  });
  return()=>listener.remove();
 },[cancelOwned]);
 useLayoutEffect(()=>{if(focused)measure();else cancelOwned();return cancelOwned},[focused,measure,cancelOwned]);
 return <View style={{flex:1}} onLayout={()=>{laidOut.current=true;measure()}}>{children}</View>;
}
