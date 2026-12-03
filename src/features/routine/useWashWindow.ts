import {useEffect,useRef,useState} from 'react';
import {endWashWindow,startWashWindow,WashStartResult} from '../../lib/screenTime';
import {washWindowMinutes} from '../../lib/washWindow';

/**
 * 씻기 중 유튜브: when the wash step's timer runs, asks the phone to open the allowed apps for the timer's minutes (at most
 * 20). Leaving the step (finished, skipped, back) or the screen shields them again. A pause keeps the window: the phone
 * ends it on time by itself. stepId is null when the current step is not the wash step.
 */
export function useWashWindow({stepId,running,secondsLeft,timerKey,focused}:{stepId:string|null;running:boolean;secondsLeft:number;timerKey:string|null;focused:boolean}){
 const [result,setResult]=useState<{round:number;value:WashStartResult}|null>(null);
 // round moves on whenever the wash step is left (or the screen closes), so a late answer knows it came too late.
 const opened=useRef(false),tried=useRef<string|null>(null),round=useRef(0);
 const wasFocused=useRef(focused);
 const canStart=!!stepId&&running&&secondsLeft>0&&!!timerKey;
 useEffect(()=>{
  const returned=focused&&!wasFocused.current;
  wasFocused.current=focused;
  if(!focused||!canStart||!stepId)return;
  const needsApps=result?.round===round.current&&!result.value.ok&&result.value.reason==='notConfigured';
  if(tried.current===timerKey&&!(returned&&needsApps))return;
  tried.current=timerKey;
  const asked=round.current;
  void startWashWindow(washWindowMinutes(secondsLeft)).then(value=>{
   if(round.current!==asked){
    // The step ended while the phone was answering: shield again at once.
    if(value.ok)void endWashWindow().catch(()=>{});
    return;
   }
   if(value.ok)opened.current=true;
   setResult({round:asked,value});
  });
  // secondsLeft is read only when the timer starts.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[canStart,stepId,timerKey,focused,result]);
 useEffect(()=>{
  if(!stepId)return;
  return()=>{
   tried.current=null;round.current+=1;
   if(opened.current){opened.current=false;void endWashWindow().catch(()=>{});}
  };
 },[stepId]);
 // An answer from an earlier visit to the step (left and come back) is not shown again.
 return stepId&&result&&result.round===round.current?result.value:null;
}
