import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../theme/ThemeContext';
import {LoadingSkeleton} from '../features/routine/LoadingSkeleton';
import type {TabName} from '../lib/tabPerformance';

const titles:Record<TabName,string>={Today:'오늘',Study:'학습',Challenge:'챌린지',GoalTab:'목표',Learn:'비디오',Records:'기록'};

/** Give the tab selection and its shell a paint opportunity before first mounting the full screen. */
export function DeferredTabContent({name,children}:{name:TabName;children:React.ReactNode}){
 const focused=useIsFocused(),[mounted,setMounted]=useState(name==='Today');
 const {colors:c}=useTheme(),insets=useSafeAreaInsets();
 useEffect(()=>{
  if(!focused||mounted)return;
  let second:number|undefined;
  const first=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>setMounted(true))});
  return()=>{cancelAnimationFrame(first);if(second!==undefined)cancelAnimationFrame(second)};
 },[focused,mounted]);
 if(mounted)return <>{children}</>;
 return <View style={{flex:1,paddingTop:insets.top+12,paddingHorizontal:18,backgroundColor:c.background}}>
  <LoadingSkeleton title={titles[name]} label={`${titles[name]} 불러오는 중`} shape={name==='Study'?'study':name==='Learn'?'video':'list'}/>
 </View>;
}
