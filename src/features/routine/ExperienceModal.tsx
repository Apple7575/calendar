import React,{useLayoutEffect,useRef} from 'react';
import {Modal as NativeModal,Platform,type ModalProps} from 'react-native';
import {useExperienceFeedback} from './ExperienceFeedbackContext';

/** Existing native modals reserve the screen too. Keep their callbacks/props, and never present two visible modals. */
export const ExperienceModal=React.forwardRef<React.ElementRef<typeof NativeModal>,ModalProps>(function ExperienceModal(props,ref){
 const {active,block}=useExperienceFeedback(),requested=props.visible!==false;
 const presented=useRef(false),release=useRef<(()=>void)|undefined>(undefined);
 const free=()=>{release.current?.();release.current=undefined};
 useLayoutEffect(()=>{
  if(requested)release.current??=block?.('native-modal');
  else if(Platform.OS!=='ios'||!presented.current)free();
 },[requested,block]);
 useLayoutEffect(()=>()=>free(),[]);
 return <NativeModal {...props} ref={ref} visible={requested&&!active} onShow={event=>{presented.current=true;props.onShow?.(event)}} onDismiss={()=>{presented.current=false;if(!requested)free();props.onDismiss?.()}}/>;
});
