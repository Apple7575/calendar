import React,{useContext,useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import {NavigationContainerRefContext} from '@react-navigation/native';
import {FeedbackController,holdExperienceVisibility,subscribePenaltyFeedback} from '../../lib/experienceFeedback';
import {useRoutine} from './RoutineProvider';
import {MascotVisible} from './mascotVisibility';
import {ExperienceNativeModalHost,experienceNativeModalSupported,useExperienceNativeModalHost,useNativeModalOccupancy} from './ExperienceNativeModal';

import {ExperienceFeedbackContext as Context,useExperienceFeedback} from './ExperienceFeedbackContext';
export {useExperienceFeedback,useExperienceBlock,type ExperienceFeedbackValue} from './ExperienceFeedbackContext';
export function ExperienceFeedbackRoot({children}:{children:React.ReactNode}){
 const {accountId}=useRoutine();return <ExperienceFeedbackProvider owner={accountId??'signed-out'}><FeedbackNavigationBlocker/>{children}</ExperienceFeedbackProvider>;
}
const BLOCKING_ROUTES=new Set(['EarnedReward','RoutineReward','NextStudy','RecallWrite','PhotoViewer','QuickAdd','Camera','RoutinePlayer']);
/** Native-stack modal and existing celebration routes own the screen until they close. */
function FeedbackNavigationBlocker(){
 const navigation=useContext(NavigationContainerRefContext),{block,active,dismiss}=useExperienceFeedback();
 useEffect(()=>{
  let release:(()=>void)|undefined;
  const check=()=>{
   const name=navigation?.isReady()?navigation.getCurrentRoute()?.name:undefined;
   if(name&&BLOCKING_ROUTES.has(name)){release??=block('navigation-modal');if(active)dismiss()}
   else{release?.();release=undefined;}
  };
  check();const unsubscribe=navigation?.addListener('state',check);
  return()=>{unsubscribe?.();release?.()};
 },[navigation,block,active,dismiss]);
 return null;
}
/** Mount once inside NavigationContainer. The account scope resets; its native closing leases survive until acknowledged. */
export function ExperienceFeedbackProvider({children,owner}:{children:React.ReactNode;owner:string}){
 const hosted=useExperienceNativeModalHost();
 if(hosted)return <ScopedFeedbackProvider key={owner} owner={owner}>{children}</ScopedFeedbackProvider>;
 return <ExperienceNativeModalHost scope={owner}><ScopedFeedbackProvider key={owner} owner={owner}>{children}</ScopedFeedbackProvider></ExperienceNativeModalHost>;
}
function ScopedFeedbackProvider({children,owner}:{children:React.ReactNode;owner:string}){
 const [controller]=useState(()=>new FeedbackController(true)),revision=useSyncExternalStore(controller.subscribe,controller.snapshot,controller.snapshot);
 const native=useNativeModalOccupancy(),live=useRef(true),afterDismiss=useRef<{key:string;run:()=>void}|null>(null);
 useEffect(()=>{live.current=true;return()=>{live.current=false;afterDismiss.current=null}},[]);
 useLayoutEffect(()=>native.busy&&!controller.current?controller.block('native-modal-lifecycle'):undefined,[controller,native.busy,!!controller.current]);
 useEffect(()=>subscribePenaltyFeedback((scope,receipts)=>{if(scope===owner&&experienceNativeModalSupported())receipts.forEach(controller.enqueue)}),[controller,owner]);
 useEffect(()=>{
  controller.setForeground(AppState.currentState==='active');
  const subscription=AppState.addEventListener('change',state=>{if(state!=='active')afterDismiss.current=null;controller.setForeground(state==='active')});
  return()=>subscription.remove();
 },[controller]);
 // Let the saved operation's caller close its confirmation/navigation before displaying the receipt.
 useEffect(()=>{const id=setTimeout(controller.flush,0);return()=>clearTimeout(id)},[controller,revision]);
 const event=controller.current;
 const Overlay=event?(require('./ExperienceOverlay') as typeof import('./ExperienceOverlay')).ExperienceOverlay:null;
 useLayoutEffect(()=>event?holdExperienceVisibility():undefined,[event?.key]);
 const show=useMemo(()=>(event:Parameters<typeof controller.show>[0])=>experienceNativeModalSupported()&&controller.show(event),[controller]);
 const value=useMemo(()=>({show,dismiss:controller.dismiss,active:!!event,block:controller.block}),[controller,show,!!event]);
 const next=()=>{if(!event||controller.current?.key!==event.key||controller.closing)return;if(event.kind!=='penalty'&&event.next)afterDismiss.current={key:event.key,run:event.next.onPress};controller.dismiss()};
 const complete=(unpresented=false)=>{if(!event)return;const pending=afterDismiss.current;if(!controller.completeDismiss(event.key))return;afterDismiss.current=null;if(!unpresented&&live.current&&pending?.key===event.key)pending.run()};
 return <Context.Provider value={value}><MascotVisible.Provider value={!event}>{children}</MascotVisible.Provider>{event&&Overlay?<Overlay event={event} visible={!controller.closing} onDismiss={()=>complete()} onUnpresentedClose={()=>complete(true)} onClose={controller.dismiss} onNext={next}/>:null}</Context.Provider>;
}
