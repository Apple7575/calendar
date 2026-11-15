import React,{useEffect,useRef,useState} from 'react';
import {Platform,ScrollView,View} from 'react-native';
import {loadUnseenSummary,markSummarySeen,type DaySummary} from '../../lib/videos/videoApi';
import {useTheme} from '../../theme/ThemeContext';
import {radii,space} from '../../theme/tokens';
import {ExperienceModal as Modal} from '../routine/ExperienceModal';
import {Action} from '../routine/ui';
import {VideoSummaryCard,shortDayLabel} from './VideoSummaryCard';

/** 앱을 연 뒤 한 번: 안 본 결산이 있으면 띄우고, 닫으면 본 것으로 저장한다. 그날 결산은 다시 뜨지 않는다. */
export function VideoSummaryPopup(){
 const {colors:c}=useTheme(),[summary,setSummary]=useState<DaySummary|null>(null),live=useRef(true);
 useEffect(()=>{
  live.current=true;
  loadUnseenSummary().then(s=>{if(live.current&&s)setSummary(s);}).catch(()=>{});
  return ()=>{live.current=false;};
 },[]);
 if(!summary)return null;
 const close=()=>{
  const day=summary.day;
  setSummary(null);
  markSummarySeen(day).catch(()=>{});
 };
 return <Modal trailName="영상 결산" supportedOrientations={['portrait','landscape']} visible transparent animationType={Platform.OS==='web'?'none':'fade'} onRequestClose={close} statusBarTranslucent>
  <View style={{flex:1,justifyContent:'center',padding:space.md,backgroundColor:'rgba(20,30,25,0.35)'}}>
   <View testID="video-summary-popup" accessibilityViewIsModal style={{width:'100%',maxWidth:480,alignSelf:'center',maxHeight:'85%',borderRadius:radii.card,backgroundColor:c.background,padding:space.md,gap:space.md}}>
    <ScrollView contentContainerStyle={{gap:space.md}}>
     <VideoSummaryCard summary={summary} title={`${shortDayLabel(summary.day)} 영상 결산`}/>
    </ScrollView>
    <Action label="닫기" onPress={close}/>
   </View>
  </View>
 </Modal>;
}
