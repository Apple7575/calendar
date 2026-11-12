import React,{createContext,useCallback,useContext,useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {AppState,StyleSheet,Text,View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {createNudgeToastController,type RewardToastReceipt,type ToastScope,type ToastToken} from '../../lib/nudgeToast';
import {useTheme} from '../../theme/ThemeContext';
import {gutter,radii,space,type} from '../../theme/tokens';
import {useNativeModalOccupancy} from './ExperienceNativeModal';

type Controller=ReturnType<typeof createNudgeToastController>;
type Value={controller:Controller;scope:()=>ToastScope|null;generation:object;foreground:boolean;ready:boolean};
const Context=createContext<Value|null>(null);

/** One non-modal, non-interactive visual. Existing modal/key/provider ordering stays owned by root. */
export function NudgeToastRoot({account,children}:{account:string;children:React.ReactNode}){
 const [controller]=useState(createNudgeToastController),item=useSyncExternalStore(controller.subscribe,controller.snapshot,controller.snapshot);
 const [foreground,setForeground]=useState(AppState.currentState==='active'),generation=useMemo(()=>({}),[account]);
 const [mountedScope,setMountedScope]=useState<{generation:object;scope:ToastScope}|null>(null),ready=mountedScope?.generation===generation;
 const live=useRef<{generation:object;scope:ToastScope}|null>(null),native=useNativeModalOccupancy();
 const {colors:c}=useTheme(),insets=useSafeAreaInsets();
 useLayoutEffect(()=>{const scope=controller.enter(account);live.current={generation,scope};setMountedScope({generation,scope});return()=>{controller.leave(scope);if(live.current?.scope===scope)live.current=null}},[controller,account,generation]);
 useLayoutEffect(()=>{controller.setNativeBusy(native.busy)},[controller,native.busy]);
 useLayoutEffect(()=>{
  controller.setForeground(AppState.currentState==='active');
  const subscription=AppState.addEventListener('change',state=>{controller.setForeground(state==='active');setForeground(state==='active')});
  return()=>subscription.remove();
 },[controller]);
 const value=useMemo(()=>({controller,generation,foreground,ready,scope:()=>ready&&live.current?.generation===generation?live.current.scope:null}),[controller,generation,foreground,ready]);
 return <Context.Provider value={value}>{children}{item&&ready&&foreground&&!native.busy?<View pointerEvents="none" style={[StyleSheet.absoluteFill,{zIndex:10000}]}>
  {/* Lead 11/12: toast at the top, like the celebration pill (top+xs). It covers only the title row for 4s and never takes touches. */}
  <View testID="nudge-toast" pointerEvents="none" style={{position:'absolute',top:insets.top+space.xs,left:gutter,right:gutter,alignItems:'center'}}>
   <View pointerEvents="none" style={{maxWidth:380,borderRadius:radii.card,padding:space.md,backgroundColor:c.card,borderWidth:1,borderColor:c.border}}><Text accessibilityLiveRegion="polite" style={[type.body,{color:c.text}]}>{item.text}</Text></View>
  </View>
 </View>:null}</Context.Provider>;
}

/** Capture BEFORE awaiting a saved operation; receipt deltas and event IDs belong to the caller. */
export function useToastSource(){
 const context=useContext(Context),focused=useIsFocused(),epoch=useMemo(()=>({}),[focused,context?.generation,context?.foreground]);
 const live=useRef<object|null>(null);
 useLayoutEffect(()=>{live.current=epoch;return()=>{if(live.current===epoch)live.current=null;context?.controller.discardInvalidSource()}},[epoch,context?.controller]);
 const valid=useCallback(()=>!!context?.ready&&!!context.foreground&&focused&&live.current===epoch,[context,focused,epoch]);
 const capture=useCallback((day:string)=>{const scope=context?.scope();return scope&&valid()?context!.controller.capture(scope,day,valid):null},[context,valid]);
 const reward=useCallback((token:ToastToken|null,receipt:RewardToastReceipt)=>context?.controller.reward(token,receipt)??'discarded',[context]);
 const block=useCallback((_reason:string)=>{const scope=context?.scope();return scope?context!.controller.block(scope):()=>{}},[context?.controller,context?.generation,context?.ready]);
 return {capture,reward,block,available:!!context?.ready&&!!context.foreground&&focused,context,epoch,valid};
}

export function useNudgeToast({text,day,enabled=true}:{text:string|null|undefined;day:string;enabled?:boolean}){
 const {context,epoch,valid}=useToastSource(),shown=useRef<number|null>(null);
 // Layout cleanup removes the old text immediately on blur/account/background/change.
 useLayoutEffect(()=>()=>{if(shown.current!==null)context?.controller.cancel(shown.current);shown.current=null},[context,epoch,text,day,enabled]);
 useEffect(()=>{
  const scope=context?.scope();if(!enabled||!text||!scope||!valid())return;
  const id=context!.controller.motivate(scope,day,text);shown.current=id;
  return()=>{if(id!==null)context?.controller.cancel(id);if(shown.current===id)shown.current=null};
 },[context,epoch,text,day,enabled,valid]);
}

/** UI occupancy only; does not change the existing celebration tier, sound, queue or rewards. */
export function useToastBlock(active:boolean,reason:string){
 const context=useContext(Context);
 useLayoutEffect(()=>{const scope=context?.scope();return active&&scope?context!.controller.block(scope):undefined},[active,context?.controller,context?.generation,context?.ready,reason]);
}
