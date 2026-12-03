import React,{useEffect,useRef,useState} from 'react';
import {InteractionManager} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {RoutineContext,RoutineValue,useOptionalRoutine} from './RoutineProvider';

/**
 * BL-134: 무엇을 화면에 줄지 고른다. 안 보는 탭은 값을 붙들어 다시 그리지 않고, 돌아온 탭은 전환이 끝난 뒤 새 값을 받는다.
 * 기록·하루·준비 상태가 바뀌었으면 전환을 기다리지 않는다(옛 숫자를 보여 주지 않게). 15초 시계만 바뀐 경우에만 기다린다.
 */
export function nextShownRoutine(shown:RoutineValue|null,live:RoutineValue|null,focused:boolean,settled:boolean):RoutineValue|null{
 if(!shown||!live||shown===live)return live;
 if(!focused)return shown;
 if(settled)return live;
 return shown.data!==live.data||shown.dayKey!==live.dayKey||shown.ready!==live.ready||shown.error!==live.error?live:shown;
}

/**
 * freezeOnBlur 대신 쓴다. 새 구조(Fabric)에서 얼리기는 display:none으로 숨겨 네이티브 뷰를 떼어 내므로,
 * 돌아올 때마다 친구(Lottie)를 다시 만들게 된다. 여기서는 뷰는 그대로 두고 그리기만 막는다.
 */
export function HoldWhileAway({children}:{children:React.ReactNode}){
 const live=useOptionalRoutine(),focused=useIsFocused(),[settled,setSettled]=useState(true),shown=useRef(live);
 shown.current=nextShownRoutine(shown.current,live,focused,settled);
 useEffect(()=>{
  if(!focused){setSettled(false);return;}
  const task=InteractionManager.runAfterInteractions(()=>setSettled(true));
  return()=>task.cancel();
 },[focused]);
 return <RoutineContext.Provider value={shown.current}>{children}</RoutineContext.Provider>;
}
