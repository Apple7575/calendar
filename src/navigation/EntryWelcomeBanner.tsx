import React,{useEffect,useState} from 'react';
import {Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useSession} from '../hooks/useSession';
import {useTheme} from '../theme/ThemeContext';
import {pendingTabTransition,subscribeTabTransitions} from '../lib/tabPerformance';

export function welcomeName(metadata:Record<string,unknown>|undefined){
 for(const key of ['display_name','full_name','name']){const value=metadata?.[key];if(typeof value==='string'&&value.trim())return value.trim().replace(/\s+/g,' ').slice(0,24);}
 return '';
}
/** MainTabs entry only; no disk marker, tab focus listener, alert or accessibility announcement. */
export function EntryWelcomeBanner(){
 const [visible,setVisible]=useState(true),{session}=useSession(),{colors:c}=useTheme(),insets=useSafeAreaInsets();
 useEffect(()=>{const timer=setTimeout(()=>setVisible(false),1000);return()=>clearTimeout(timer)},[]);
 useEffect(()=>{if(!visible)return;const dismiss=()=>{if(pendingTabTransition())setVisible(false)};const off=subscribeTabTransitions(dismiss);dismiss();return off},[visible]);
 if(!visible)return null;
 const name=welcomeName(session?.user.user_metadata);
 return <View testID="entry-welcome-banner" pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{position:'absolute',top:insets.top+8,left:16,right:16,alignItems:'center',zIndex:10}}><View style={{maxWidth:'100%',backgroundColor:c.card,borderRadius:18,paddingHorizontal:18,paddingVertical:10}}><Text numberOfLines={1} style={{color:c.text,fontSize:15,fontWeight:'700'}}>{name?`${name}${name.endsWith('님')?'':'님'}, 반가워요`:'반가워요, 오늘도 함께해요'}</Text></View></View>;
}
