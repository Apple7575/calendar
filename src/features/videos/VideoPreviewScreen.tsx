import React,{useEffect,useState} from 'react';
import {Image,View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {loadVideo,type VideoCard} from '../../lib/videos/videoApi';
import {useTheme} from '../../theme/ThemeContext';
import {radii,space} from '../../theme/tokens';
import {Action,CardView,Copy,EmptyState,LoadingState,Page} from '../routine/ui';
import {lengthLabel} from './VideoRow';

function Section({title,body}:{title:string;body:string}){
 return <View style={{gap:space.xxs}}>
  <Copy variant="label">{title}</Copy>
  <Copy variant="body">{body}</Copy>
 </View>;
}

/** 영상 미리보기: 썸네일, 제목, 채널·길이, 제목·설명 기반 미리보기(핵심 주제·요약·관심사와의 연관성), 재생. */
export function VideoPreviewScreen({route,navigation}:NativeStackScreenProps<RootStackParamList,'VideoPreview'>){
 const {videoId}=route.params;
 const {colors:c}=useTheme();
 const [card,setCard]=useState<VideoCard|null|undefined>(undefined);
 useEffect(()=>{
  let live=true;
  loadVideo(videoId).catch(()=>null).then(v=>{if(live)setCard(v);});
  return ()=>{live=false;};
 },[videoId]);
 if(card===undefined)return <Page title="영상 미리보기"><LoadingState label="미리보기를 불러오는 중…"/></Page>;
 if(card===null)return <Page title="영상 미리보기"><EmptyState title="영상을 찾을 수 없어요"/></Page>;
 const p=card.preview;
 const resumeMin=card.status!=='done'&&card.positionS>=60?Math.floor(card.positionS/60):0;
 return <Page title="영상 미리보기">
  <View style={{gap:space.md}}>
   <View style={{width:'100%',aspectRatio:16/9,borderRadius:radii.card,overflow:'hidden',backgroundColor:c.border}}>
    {card.thumb?<Image source={{uri:card.thumb}} style={{width:'100%',height:'100%'}} accessibilityIgnoresInvertColors/>:null}
   </View>
   <View style={{gap:space.xxs}}>
    <Copy variant="heading">{card.title}</Copy>
    <Copy variant="caption" muted>{`${card.channelTitle} · ${lengthLabel(card.durationS)}`}</Copy>
   </View>
   <CardView>
    <View style={{gap:space.sm}}>
     <View style={{alignSelf:'flex-start',paddingHorizontal:space.xs,paddingVertical:2,borderRadius:radii.chip,backgroundColor:c.primarySoft}}>
      <Copy variant="caption" weight="700" style={{color:c.primary}}>제목·설명 기반 미리보기</Copy>
     </View>
     {p?<>
      <Section title="핵심 주제" body={p.topic}/>
      <Section title="요약" body={p.summary}/>
      {p.relevance?<Section title="내 관심사와의 연관성" body={p.relevance}/>:null}
     </>:<Copy variant="body" muted>{card.kind==='shorts'?'쇼츠는 미리보기 없이 바로 봐요':'아직 미리보기가 없어요'}</Copy>}
    </View>
   </CardView>
   <Action label={resumeMin?`${resumeMin}분부터 이어보기`:'재생'} icon="play" onPress={()=>navigation.navigate('VideoPlayer',{videoId:card.videoId})}/>
  </View>
 </Page>;
}
