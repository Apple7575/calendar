import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {learnFlowState,subscribeLearnFlow} from '../../lib/learnLinkFlow';
import {learnLinks,loadLearnLinks,subscribeLearnLinks} from '../../lib/learnLinksStore';

/** 배움 링크 목록. 처음 부를 때 기기 저장소에서 읽는다. ready=false면 아직 읽는 중, error는 읽기 실패. */
export function useLearnLinks(){
 const links=useSyncExternalStore(subscribeLearnLinks,learnLinks,learnLinks);
 const [ready,setReady]=useState(false),[error,setError]=useState<string|null>(null);
 useEffect(()=>{let live=true;loadLearnLinks().then(()=>{if(live){setReady(true);setError(null);}}).catch(()=>{if(live)setError('저장한 링크를 읽지 못했어요.');});return()=>{live=false;};},[]);
 return {links,ready,error};
}

export function useLearnFlow(){return useSyncExternalStore(subscribeLearnFlow,learnFlowState,learnFlowState);}

/** 입력을 잠깐 멈추면 저장하고, 화면을 떠날 때 남은 글도 저장한다. */
export function useAutosave(value:string,saved:string,save:(value:string)=>void,delay=500){
 const pending=useRef<string|null>(null),saver=useRef(save);saver.current=save;
 useEffect(()=>{
  if(value===saved){pending.current=null;return;}
  pending.current=value;
  const timer=setTimeout(()=>{pending.current=null;saver.current(value);},delay);
  return()=>clearTimeout(timer);
 },[value,saved,delay]);
 useEffect(()=>()=>{if(pending.current!==null)saver.current(pending.current);},[]);
}
