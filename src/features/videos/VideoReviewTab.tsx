import React,{useCallback,useRef,useState} from 'react';
import {Modal,Pressable,ScrollView,View} from 'react-native';
import {useFocusEffect,useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {loadReview,loadToday,moveToToday,type VideoCard} from '../../lib/videos/videoApi';
import {LIMITS,type ReviewReason} from '../../../supabase/functions/_shared/videoCuration';
import {useTheme} from '../../theme/ThemeContext';
import {control,radii,space} from '../../theme/tokens';
import {useRoutine} from '../routine/RoutineProvider';
import {Action,Copy,EmptyState,LoadingState,Notice} from '../routine/ui';
import {VideoRow,lengthLabel} from './VideoRow';

type Nav=NativeStackNavigationProp<RootStackParamList>;
const GROUPS:{reason:ReviewReason;title:string}[]=[{reason:'uncertain',title:'애매해요'},{reason:'overflow',title:'오늘 개수 초과'},{reason:'ai_failed',title:'AI 판단 실패'}];
const groupOf=(c:VideoCard):ReviewReason=>c.reason??'uncertain';

/** '검토함' 탭: 이유별 묶음. [오늘에 넣기]는 자리가 있으면 바로, 꽉 찼으면 같은 종류의 오늘 영상 하나와 바꾼다. */
export function VideoReviewTab(){
 const nav=useNavigation<Nav>(),{colors:c}=useTheme(),{dayKey}=useRoutine();
 const [list,setList]=useState<VideoCard[]|null>(null),[failed,setFailed]=useState(false);
 const [note,setNote]=useState<{tone:'success'|'error';text:string}|null>(null),[busy,setBusy]=useState(false);
 const [swap,setSwap]=useState<{incoming:VideoCard;options:VideoCard[]}|null>(null);
 const live=useRef(true),busyRef=useRef(false);
 /** 빠르게 두 번 눌러도 한 번만: 상태보다 먼저 ref로 잠근다(오늘 30/10개를 넘지 않게). */
 const lock=()=>{if(busyRef.current)return false;busyRef.current=true;setBusy(true);return true;};
 const unlock=()=>{busyRef.current=false;if(live.current)setBusy(false);};
 const load=useCallback(async()=>{
  try{const r=await loadReview();if(live.current){setList(r);setFailed(false);}}
  catch{if(live.current)setFailed(true);}
 },[]);
 useFocusEffect(useCallback(()=>{live.current=true;void load();return ()=>{live.current=false;};},[load]));

 /** 잠근 상태에서 부른다. */
 const doMove=async(incoming:VideoCard,outId:string|null)=>{
  setNote(null);
  try{
   await moveToToday(incoming.videoId,outId,dayKey);
   if(!live.current)return;
   setSwap(null);setNote({tone:'success',text:'오늘 목록에 넣었어요'});
   await load();
  }catch(e){if(live.current){setSwap(null);setNote({tone:'error',text:e instanceof Error?e.message:'오늘 목록에 넣지 못했어요.'});}}
 };
 const move=async(incoming:VideoCard,outId:string|null)=>{
  if(!lock())return;
  try{await doMove(incoming,outId);}finally{unlock();}
 };
 const addToday=async(v:VideoCard)=>{
  if(!lock())return;
  try{
   setNote(null);
   let today;
   try{today=await loadToday(dayKey);}
   catch(e){if(live.current)setNote({tone:'error',text:e instanceof Error?e.message:'오늘 목록을 불러오지 못했어요.'});return;}
   if(!live.current)return;
   const same=v.kind==='shorts'?today.shorts:today.normal;
   if(same.length<LIMITS[v.kind]){await doMove(v,null);return;}
   setSwap({incoming:v,options:same});
  }finally{unlock();}
 };

 if(failed&&!list)return <Notice tone="error" actionLabel="다시 불러오기" onAction={()=>void load()}>검토함을 불러오지 못했어요.</Notice>;
 if(!list)return <LoadingState label="검토함을 불러오는 중…"/>;
 const noteView=note?<Notice tone={note.tone}>{note.text}</Notice>:null;
 if(!list.length)return <View style={{gap:space.md}}>{noteView}<EmptyState title="검토함이 비어 있어요" description="애매하거나 오늘 자리가 모자란 영상이 여기에 모여요."/></View>;
 return <View style={{gap:space.lg}}>
  {noteView}
  {GROUPS.map(g=>{
   const items=list.filter(v=>groupOf(v)===g.reason);
   if(!items.length)return null;
   return <View key={g.reason} style={{gap:space.xs}}>
    <Copy variant="section">{`${g.title} ${items.length}개`}</Copy>
    {items.map(v=><View key={v.videoId} style={{gap:space.xxs}}>
     <VideoRow card={v} order={false} onPress={()=>nav.navigate('VideoPreview',{videoId:v.videoId})}/>
     <View style={{alignSelf:'flex-end'}}><Action label="오늘에 넣기" compact secondary disabled={busy} onPress={()=>void addToday(v)}/></View>
    </View>)}
   </View>;
  })}
  <Modal supportedOrientations={['portrait','landscape']} visible={!!swap} transparent animationType="slide" onRequestClose={()=>setSwap(null)}>
   <View style={{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,0.4)'}}>
    <View style={{maxHeight:'80%',gap:space.sm,padding:space.md,paddingBottom:space.xxl,borderTopLeftRadius:radii.card,borderTopRightRadius:radii.card,backgroundColor:c.background}}>
     <Copy variant="section">어떤 영상과 바꿀까요?</Copy>
     <Copy variant="caption" muted>{`오늘 ${swap?.incoming.kind==='shorts'?'쇼츠':'일반 영상'} 자리가 꽉 찼어요. 고른 영상은 검토함으로 가요.`}</Copy>
     <ScrollView contentContainerStyle={{gap:space.xs}}>
      {swap?.options.map(o=><Pressable key={o.videoId} accessibilityRole="button" accessibilityLabel={`${o.title} 대신 넣기`} disabled={busy} onPress={()=>void move(swap.incoming,o.videoId)}
       style={({pressed})=>({minHeight:control.touch,justifyContent:'center',gap:2,paddingHorizontal:space.sm,paddingVertical:space.xs,borderRadius:radii.card,backgroundColor:c.card,opacity:pressed?0.7:1})}>
       <Copy variant="label" numberOfLines={2}>{o.title}</Copy>
       <Copy variant="caption" muted numberOfLines={1}>{`${o.channelTitle} · ${lengthLabel(o.durationS)}${o.status==='done'?' · 봤어요':''}`}</Copy>
      </Pressable>)}
     </ScrollView>
     <Action label="취소" secondary onPress={()=>setSwap(null)}/>
    </View>
   </View>
  </Modal>
 </View>;
}
