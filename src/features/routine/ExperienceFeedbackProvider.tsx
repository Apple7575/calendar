import React,{useContext,useEffect,useLayoutEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import {NavigationContainerRefContext} from '@react-navigation/native';
import {FeedbackController,holdExperienceVisibility,subscribePenaltyFeedback} from '../../lib/experienceFeedback';
import {useRoutine} from './RoutineProvider';
import {MascotVisible} from './mascotVisibility';

import {ExperienceFeedbackContext as Context,useExperienceFeedback} from './ExperienceFeedbackContext';
export {useExperienceFeedback,useExperienceBlock,type ExperienceFeedbackValue} from './ExperienceFeedbackContext';
export function ExperienceFeedbackRoot({children}:{children:React.ReactNode}){
 const {accountId}=useRoutine();return <ExperienceFeedbackProvider key={accountId??'signed-out'} owner={accountId??'signed-out'}><FeedbackNavigationBlocker/>{children}</ExperienceFeedbackProvider>;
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
/** Mount once inside NavigationContainer. A user change remounts this component and discards every UI event. */
export function ExperienceFeedbackProvider({children,owner}:{children:React.ReactNode;owner:string}){
 const [controller]=useState(()=>new FeedbackController()),revision=useSyncExternalStore(controller.subscribe,controller.snapshot,controller.snapshot);
 useEffect(()=>subscribePenaltyFeedback((scope,receipts)=>{if(scope===owner)receipts.forEach(controller.enqueue)}),[controller,owner]);
 useEffect(()=>{
  controller.setForeground(AppState.currentState==='active');
  const subscription=AppState.addEventListener('change',state=>controller.setForeground(state==='active'));
  return()=>subscription.remove();
 },[controller]);
 // Let the saved operation's caller close its confirmation/navigation before displaying the receipt.
 useEffect(()=>{const id=setTimeout(controller.flush,0);return()=>clearTimeout(id)},[controller,revision]);
 const event=controller.current;
 const Overlay=event?(require('./ExperienceOverlay') as typeof import('./ExperienceOverlay')).ExperienceOverlay:null;
 useLayoutEffect(()=>event?holdExperienceVisibility():undefined,[event?.key]);
 const value=useMemo(()=>({show:controller.show,dismiss:controller.dismiss,active:!!event,block:controller.block}),[controller,!!event]);
 const next=()=>{if(!event||controller.current?.key!==event.key)return;controller.dismiss();if(event.kind!=='penalty')event.next?.onPress()};
 return <Context.Provider value={value}><MascotVisible.Provider value={!event}>{children}</MascotVisible.Provider>{event&&Overlay?<Overlay event={event} onClose={controller.dismiss} onNext={next}/>:null}</Context.Provider>;
}
