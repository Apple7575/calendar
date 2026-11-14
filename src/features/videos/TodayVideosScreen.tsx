import React,{useState} from 'react';
import {Pressable,View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {control,radii,space} from '../../theme/tokens';
import {Copy,Page} from '../routine/ui';
import {VideoArchiveTab} from './VideoArchiveTab';
import {VideoReviewTab} from './VideoReviewTab';
import {VideoSettingsTab} from './VideoSettingsTab';
import {VideoTodayTab} from './VideoTodayTab';

type Tab='today'|'review'|'archive'|'settings';
const TABS:{key:Tab;label:string}[]=[{key:'today',label:'오늘'},{key:'review',label:'검토함'},{key:'archive',label:'보관함'},{key:'settings',label:'설정'}];

/** 오늘의 영상: 위쪽 탭 4개(오늘·검토함·보관함·설정). */
export function TodayVideosScreen({route}:NativeStackScreenProps<RootStackParamList,'TodayVideos'>){
 const {colors:c}=useTheme(),[tab,setTab]=useState<Tab>(route.params?.tab??'today');
 return <Page title="오늘의 영상">
  <View accessibilityRole="tablist" style={{flexDirection:'row',gap:space.xxs,padding:space.xxs,borderRadius:radii.chip,backgroundColor:c.card}}>
   {TABS.map(t=>{const on=t.key===tab;return <Pressable key={t.key} accessibilityRole="tab" accessibilityLabel={`${t.label} 탭`} accessibilityState={{selected:on}} onPress={()=>setTab(t.key)}
    style={({pressed})=>({flex:1,minHeight:control.touch,alignItems:'center',justifyContent:'center',borderRadius:radii.chip,backgroundColor:on?c.primarySoft:'transparent',opacity:pressed?0.7:1})}>
    <Copy variant="label" weight={on?'700':'500'} style={on?{color:c.primary}:undefined}>{t.label}</Copy>
   </Pressable>;})}
  </View>
  {tab==='today'?<VideoTodayTab onOpenSettings={()=>setTab('settings')}/>:tab==='review'?<VideoReviewTab/>:tab==='archive'?<VideoArchiveTab/>:<VideoSettingsTab/>}
 </Page>;
}
