import React,{createContext,useContext,useEffect,useLayoutEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import {FeedbackController,holdExperienceVisibility,subscribePenaltyFeedback,type ExperienceEvent} from '../../lib/experienceFeedback';
import {useRoutine} from './RoutineProvider';

export type ExperienceFeedbackValue={show:(event:ExperienceEvent)=>boolean;dismiss:()=>void;active:boolean;block:(owner:string)=>()=>void};
const nothing=()=>{};
const Context=createContext<ExperienceFeedbackValue>({show:()=>false,dismiss:nothing,active:false,block:()=>nothing});
export const useExperienceFeedback=()=>useContext(Context);
export function ExperienceFeedbackRoot({children}:{children:React.ReactNode}){
 const {accountId}=useRoutine();return <ExperienceFeedbackProvider key={accountId??'signed-out'} owner={accountId??'signed-out'}>{children}</ExperienceFeedbackProvider>;
}
export function useExperienceBlock(blocked:boolean,owner:string){
 const {block}=useExperienceFeedback();
 useLayoutEffect(()=>blocked?block(owner):undefined,[blocked,owner,block]);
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
 return <Context.Provider value={value}>{children}{event&&Overlay?<Overlay event={event} onClose={controller.dismiss} onNext={next}/>:null}</Context.Provider>;
}
