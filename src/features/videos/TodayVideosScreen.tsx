import React,{useState} from 'react';
import {Pressable,View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {todayKey} from '../../lib/dateUtils';
import {dueCards} from '../../lib/learnLinks';
import {useTheme} from '../../theme/ThemeContext';
import {control,radii,space} from '../../theme/tokens';
import {VideoThemed} from '../../theme/videoTheme';
import {useLearnLinks} from '../routine/useLearnLinks';
import {Copy,Icon,Page,ProfileButton} from '../routine/ui';
import {VideoArchiveTab} from './VideoArchiveTab';
import {VideoReviewTab} from './VideoReviewTab';
import {VideoSettingsTab} from './VideoSettingsTab';
import {VideoTodayTab} from './VideoTodayTab';

export type VideoTab='today'|'review'|'archive'|'settings';
const TABS:{key:VideoTab;label:string}[]=[{key:'today',label:'오늘'},{key:'review',label:'검토함'},{key:'archive',label:'보관함'},{key:'settings',label:'설정'}];
type Nav=NativeStackNavigationProp<RootStackParamList>;

/** 오른쪽 위 +: 링크 저장 화면. 오늘 복습할 링크 카드가 있으면 작은 점. */
function AddLinkButton(){
 const nav=useNavigation<Nav>(),{colors:c}=useTheme(),{links}=useLearnLinks();
 const due=dueCards(links,todayKey()).length>0;
 return <Pressable testID="video-add-link" accessibilityRole="button" accessibilityLabel={due?'링크 저장, 오늘 복습할 카드 있어요':'링크 저장'} onPress={()=>nav.navigate('LearnLinks')}
  style={({pressed})=>({minWidth:control.touch,minHeight:control.touch,alignItems:'center',justifyContent:'center',opacity:pressed?0.7:1})}>
  <Icon name="add" size={28} color={c.text}/>
  {due?<View testID="video-add-link-dot" style={{position:'absolute',top:8,right:8,width:8,height:8,borderRadius:4,backgroundColor:c.primary}}/>:null}
 </Pressable>;
}

/** 비디오 탭(하단 탭): 위쪽 탭 4개(오늘·검토함·보관함·설정)와 오른쪽 위 링크 저장(+). */
export function TodayVideosScreen({initialTab='today'}:{initialTab?:VideoTab}){
 return <VideoThemed><VideoTabsPage initialTab={initialTab}/></VideoThemed>;
}

function VideoTabsPage({initialTab}:{initialTab:VideoTab}){
 const {colors:c}=useTheme(),[tab,setTab]=useState<VideoTab>(initialTab);
 return <Page title="비디오" right={<View style={{flexDirection:'row',alignItems:'center',gap:space.xxs}}><AddLinkButton/><ProfileButton/></View>}>
  <View accessibilityRole="tablist" style={{flexDirection:'row',gap:space.xxs,padding:space.xxs,borderRadius:radii.chip,backgroundColor:c.card}}>
   {TABS.map(t=>{const on=t.key===tab;return <Pressable key={t.key} accessibilityRole="tab" accessibilityLabel={`${t.label} 탭`} accessibilityState={{selected:on}} onPress={()=>setTab(t.key)}
    style={({pressed})=>({flex:1,minHeight:control.touch,alignItems:'center',justifyContent:'center',borderRadius:radii.chip,backgroundColor:on?c.primarySoft:'transparent',opacity:pressed?0.7:1})}>
    <Copy variant="label" weight={on?'700':'500'} style={on?{color:c.primary}:undefined}>{t.label}</Copy>
   </Pressable>;})}
  </View>
  {tab==='today'?<VideoTodayTab onOpenSettings={()=>setTab('settings')}/>:tab==='review'?<VideoReviewTab/>:tab==='archive'?<VideoArchiveTab/>:<VideoSettingsTab/>}
 </Page>;
}
