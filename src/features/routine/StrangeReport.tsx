import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Platform,View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {latestBuild} from '../../lib/buildChecklist';
import {evaluateSelfCheck} from '../../lib/selfCheck';
import {collectSelfCheckProbe} from '../../lib/selfCheckProbe';
import {buildStrangeReport,recentStrangeErrors} from '../../lib/strangeReport';
import {currentTrailScreen,recentTrail} from '../../lib/trail';
import {space} from '../../theme/tokens';
import {MenuRow} from './experience';
import {useRoutine} from './RoutineProvider';
import {Link,Notice} from './ui';

type Routine={native:ReturnType<typeof useRoutine>['native'];ready:boolean;error:string|null};
/** 칸막이 바깥(앱 전체가 멈춘 화면)에는 RoutineProvider가 없을 수 있다. 그때는 기록 상태를 "알 수 없음"으로 두고 복사는 그대로 한다. */
function useRoutineIfAny():Routine{
 let value:Routine={native:null,ready:false,error:'기록 상태를 읽을 수 없는 화면이에요.'};
 try{const r=useRoutine();value={native:r.native,ready:r.ready,error:r.error};}catch{/* Provider 바깥 */}
 return value;
}

/** where: 'settings' | 'focus.menu' | 'rest.<칸 이름>'. 복사만 하고 아무 데도 보내지 않는다. */
export function useStrangeCopy(where:string){
 const routine=useRoutineIfAny();
 const [message,setMessage]=useState<{tone:'success'|'error';text:string}|null>(null);
 const live=useRef(true);
 useEffect(()=>()=>{live.current=false;},[]);
 const copy=useCallback(async()=>{
  const checklistBuild=latestBuild();
  const probe=collectSelfCheckProbe({checklistBuild,native:routine.native,ready:routine.ready,error:routine.error});
  const text=buildStrangeReport({now:new Date(),where,installedBuild:probe.installedBuild,checklistBuild,platform:Platform.OS,osVersion:Platform.Version??null,
   screen:currentTrailScreen(),trail:recentTrail(),selfCheck:evaluateSelfCheck(probe),errors:recentStrangeErrors()});
  try{await Clipboard.setStringAsync(text);if(live.current)setMessage({tone:'success',text:'지금 상황을 복사했어요. PM에게 붙여 넣고, 무엇이 이상했는지 한 줄 적어 주세요.'});}
  catch{if(live.current)setMessage({tone:'error',text:'복사하지 못했어요. 다시 눌러 주세요.'});}
 },[routine.native,routine.ready,routine.error,where]);
 return {copy,message};
}

/** 설정·메뉴용 한 줄. 누르면 복사하고 바로 아래에 결과를 한 줄 보여 준다. */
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
  <Link label="이상해요 · 상황 복사" onPress={()=>void copy()}/>
  {message?<Notice tone={message.tone}>{message.text}</Notice>:null}
 </View>;
}
