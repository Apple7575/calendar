import React,{useEffect,useState,useSyncExternalStore} from 'react';
import {ActivityIndicator,AppState,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {cancelTabMeasurement,pendingTabTransition,subscribeTabTransitions} from '../lib/tabPerformance';
import {useTheme} from '../theme/ThemeContext';

const labels={Today:'오늘',Study:'학습',Challenge:'챌린지',GoalTab:'목표',Learn:'비디오',Records:'기록'};
/** Avoid flashes on fast switches. Readiness is layout + two JS frames, not native first pixels. */
export function TabTransitionFeedback(){
 const pending=useSyncExternalStore(subscribeTabTransitions,pendingTabTransition,()=>null),[visibleId,setVisibleId]=useState<number|null>(null),{colors:c}=useTheme(),insets=useSafeAreaInsets();
 useEffect(()=>{setVisibleId(null);if(!pending)return;const timer=setTimeout(()=>setVisibleId(pending.id),120);return()=>clearTimeout(timer)},[pending?.id]);
 useEffect(()=>{const cancel=()=>{const current=pendingTabTransition();if(current)cancelTabMeasurement(current.to);};const listener=AppState.addEventListener('change',state=>{if(state!=='active')cancel();});return()=>{listener.remove();cancel();}},[]);
 if(!pending||pending.id!==visibleId)return null;
 const label=labels[pending.to]+' 불러오는 중';
 return <View testID="tab-transition-feedback" pointerEvents="none" accessibilityRole="progressbar" accessibilityLabel={label} accessibilityLiveRegion="polite" style={{position:'absolute',top:insets.top+8,left:16,right:16,alignItems:'center',zIndex:20}}><View style={{flexDirection:'row',alignItems:'center',gap:8,padding:10,borderRadius:18,backgroundColor:c.card}}><ActivityIndicator color={c.primary}/><Text style={{color:c.text,fontSize:13}}>{label}</Text></View></View>;
}
