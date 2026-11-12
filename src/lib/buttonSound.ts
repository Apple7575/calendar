import AsyncStorage from '@react-native-async-storage/async-storage';
import React,{createContext,useContext,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useSyncExternalStore} from 'react';
import {createButtonSoundStore} from './buttonSoundStore';
import {beginButtonSoundScope,requestButtonSound,type ButtonSoundNativeScope} from './buttonSoundNative';
import type {ButtonSoundPreference} from './buttonSoundStore';

export const buttonSoundStore=createButtonSoundStore(AsyncStorage);
export const ButtonSoundFeedbackContext=createContext(true);
const AccountContext=createContext<{account:string;isCurrent:()=>boolean;nativeToken:()=>string|null}>({account:'',isCurrent:()=>false,nativeToken:()=>null});
export function ButtonSoundScope({account,children}:{account:string;children:React.ReactNode}){
  const live=useRef({account,mounted:true,epoch:0,ready:false,native:null as ButtonSoundNativeScope|null});
  if(live.current.account!==account){live.current={...live.current,account,epoch:live.current.epoch+1,ready:false,native:null}}
  const epoch=live.current.epoch;
  // Commit-time synchronous invalidation reaches native before passive cleanup/loading.
  // Cleanup captures its own token; an old cleanup cannot erase a new native scope.
  useLayoutEffect(()=>{
    const lease=account?beginButtonSoundScope():null;
    live.current.native=lease;
    return()=>{lease?.close();if(live.current.native===lease)live.current.native=null};
  },[account,epoch]);
  useEffect(()=>{live.current.mounted=true;return()=>{live.current.mounted=false}},[]);
  useEffect(()=>{
    live.current.ready=false;
    // A prior account's late preference cannot publish into an ABA re-entry.
    const lease=buttonSoundStore.openScope(account);
    void lease.ready.then(()=>{if(live.current.epoch===epoch&&live.current.account===account)live.current.ready=true});
    return lease.close;
  },[account,epoch]);
  const value=useMemo(()=>({account,isCurrent:()=>live.current.mounted&&live.current.ready&&live.current.account===account&&live.current.epoch===epoch,nativeToken:()=>live.current.epoch===epoch?live.current.native?.token??null:null}),[account,epoch]);
  return React.createElement(AccountContext.Provider,{value},children);
}
export const useButtonSoundAccount=()=>useContext(AccountContext).account;
export function useButtonSoundPlayback(){
  const scope=useContext(AccountContext);
  return useCallback((preference:ButtonSoundPreference)=>scope.isCurrent()?requestButtonSound(preference,scope.nativeToken()):Promise.resolve('suppressed' as const),[scope]);
}

export function useButtonSoundPreference(account:string){
  const subscribe=useCallback((fn:()=>void)=>buttonSoundStore.subscribe(account,fn),[account]);
  const read=useCallback(()=>buttonSoundStore.read(account),[account]);
  const value=useSyncExternalStore(subscribe,read,read);
  return value;
}

/** Wrap only the existing accepted press. Never await audio, replay hydration taps or alter its result. */
export function useButtonSoundPress<Args extends unknown[],Result>(handler:(...args:Args)=>Result,enabled=true){
  const scope=useContext(AccountContext),{account}=scope;
  const feedback=useContext(ButtonSoundFeedbackContext);
  const current=useRef({handler,enabled:enabled&&feedback,account});current.current={handler,enabled:enabled&&feedback,account};
  return useCallback((...args:Args):Result=>{
    const before=current.current,snapshot=buttonSoundStore.read(before.account);
    const result=before.handler(...args);
    // Read the preference before a handler can save/turn off/change accounts. No late replay.
    if(before.enabled&&scope.isCurrent()&&before.account===current.current.account&&snapshot.loaded&&!snapshot.error&&snapshot.preference.soundId){
      void requestButtonSound(snapshot.preference,scope.nativeToken());
    }
    return result;
  },[scope]);
}
