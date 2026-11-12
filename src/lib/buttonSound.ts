import AsyncStorage from '@react-native-async-storage/async-storage';
import React,{createContext,useContext,useCallback,useEffect,useMemo,useRef,useSyncExternalStore} from 'react';
import {createButtonSoundStore} from './buttonSoundStore';
import {requestButtonSound} from './buttonSoundNative';

export const buttonSoundStore=createButtonSoundStore(AsyncStorage);
export const ButtonSoundFeedbackContext=createContext(true);
const AccountContext=createContext<{account:string;isCurrent:()=>boolean}>({account:'',isCurrent:()=>false});
export function ButtonSoundScope({account,children}:{account:string;children:React.ReactNode}){
  const live=useRef({account,mounted:true,epoch:0,ready:false});
  if(live.current.account!==account){live.current={...live.current,account,epoch:live.current.epoch+1,ready:false}}
  const epoch=live.current.epoch;
  useEffect(()=>{live.current.mounted=true;return()=>{live.current.mounted=false}},[]);
  useEffect(()=>{
    live.current.ready=false;
    // A prior account's late preference cannot publish into an ABA re-entry.
    const lease=buttonSoundStore.openScope(account);
    void lease.ready.then(()=>{if(live.current.epoch===epoch&&live.current.account===account)live.current.ready=true});
    return lease.close;
  },[account,epoch]);
  const value=useMemo(()=>({account,isCurrent:()=>live.current.mounted&&live.current.ready&&live.current.account===account&&live.current.epoch===epoch}),[account,epoch]);
  return React.createElement(AccountContext.Provider,{value},children);
}
export const useButtonSoundAccount=()=>useContext(AccountContext).account;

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
      void requestButtonSound(snapshot.preference);
    }
    return result;
  },[scope]);
}
