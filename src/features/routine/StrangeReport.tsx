import React,{useCallback,useEffect,useRef,useState} from 'react';
import {View} from 'react-native';
import {copyStrangeReport,STRANGE_COPIED,STRANGE_FAILED,type StrangeRoutine} from '../../lib/strangeCopy';
import {space} from '../../theme/tokens';
import {MenuRow} from './experience';
import {useRoutine} from './RoutineProvider';
import {Link,Notice} from './ui';

/** 칸막이 바깥(앱 전체가 멈춘 화면)에는 RoutineProvider가 없을 수 있다. 그때는 null로 두고 기록 줄 없이 복사한다. */
function useRoutineIfAny():StrangeRoutine|null{
 try{const r=useRoutine();return {native:r.native,ready:r.ready,error:r.error};}catch{return null;}
}

/** where: 'settings' | 'focus.menu' | 'rest.<칸 이름>'. 복사만 하고 아무 데도 보내지 않는다. */
export function useStrangeCopy(where:string){
 const routine=useRoutineIfAny();
 const [message,setMessage]=useState<{tone:'success'|'error';text:string}|null>(null);
 const live=useRef(true);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const native=routine?.native??null,ready=routine?.ready,error=routine?.error,has=!!routine;
 const copy=useCallback(async()=>{
  const ok=await copyStrangeReport(where,has?{native,ready:!!ready,error:error??null}:null);
  if(live.current)setMessage(ok?{tone:'success',text:STRANGE_COPIED}:{tone:'error',text:STRANGE_FAILED});
 },[where,has,native,ready,error]);
 return {copy,message};
}

/** 설정용 한 줄. 누르면 복사하고 바로 아래에 결과를 한 줄 보여 준다. */
export function StrangeReportRow({where}:{where:string}){
 const {copy,message}=useStrangeCopy(where);
 return <View style={{gap:space.xxs}}>
  <MenuRow title="이상해요 · 지금 상황 복사" subtitle="빌드 · 화면 · 최근 누른 곳 · 자동 확인. 기록 내용은 안 담아요" icon="bug-outline" onPress={()=>void copy()}/>
  {message?<Notice tone={message.tone}>{message.text}</Notice>:null}
 </View>;
}

/** "잠시 쉬어요" 카드처럼 좁은 곳에 두는 글자 버튼. area는 칸막이 칸 이름. */
export function StrangeButton({area}:{area:string}){
 const {copy,message}=useStrangeCopy(`rest.${area}`);
 return <View style={{gap:space.xxs,alignItems:'center'}}>
  <Link label="이상해요 · 상황 복사" trail="이상해요" onPress={()=>void copy()}/>
  {message?<Notice tone={message.tone}>{message.text}</Notice>:null}
 </View>;
}
