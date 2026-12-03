import React,{useCallback,useRef,useState} from 'react';
import {View} from 'react-native';
import {useFocusEffect,useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {loadArchive,type VideoCard} from '../../lib/videos/videoApi';
import {space} from '../../theme/tokens';
import {useRoutine} from '../routine/RoutineProvider';
import {Copy,EmptyState,Notice} from '../routine/ui';
import {LoadingSkeleton} from '../routine/LoadingSkeleton';
import {VideoRow} from './VideoRow';
import {VideoSummaryCard,shortDayLabel} from './VideoSummaryCard';

type Nav=NativeStackNavigationProp<RootStackParamList>;
type Archive=Awaited<ReturnType<typeof loadArchive>>;
const ARCHIVE_DAYS=14;

/** '보관함' 탭: 지난 14일을 날짜별로 — 결산, 시청 기록(완료), 지난 영상(미완료). 누르면 바로 재생(같은 차감). */
export function VideoArchiveTab(){
 const nav=useNavigation<Nav>(),{dayKey}=useRoutine();
 const [data,setData]=useState<Archive|null>(null),[failed,setFailed]=useState(false),live=useRef(true);
 const load=useCallback(async()=>{
  setFailed(false);
  try{const a=await loadArchive(dayKey,ARCHIVE_DAYS);if(live.current)setData(a);}
  catch{if(live.current)setFailed(true);}
 },[dayKey]);
 useFocusEffect(useCallback(()=>{live.current=true;void load();return ()=>{live.current=false;};},[load]));
 if(failed&&!data)return <Notice tone="error" actionLabel="다시 불러오기" onAction={()=>void load()}>보관함을 불러오지 못했어요.</Notice>;
 if(!data)return <LoadingSkeleton label="보관함을 불러오는 중" shape="video"/>;
 if(!data.length)return <EmptyState title="아직 비어 있어요" description="지난 날의 영상과 결산이 여기에 모여요."/>;
 const play=(v:VideoCard)=>nav.navigate('VideoPlayer',{videoId:v.videoId});
 const list=(label:string,cards:VideoCard[])=>cards.length?<View style={{gap:space.xs}}>
  <Copy variant="label" muted>{`${label} ${cards.length}개`}</Copy>
  {cards.map(v=><VideoRow key={v.videoId} card={v} order={false} onPress={()=>play(v)}/>)}
 </View>:null;
 return <View style={{gap:space.xl}}>
  {data.map(d=><View key={d.day} testID={`video-archive-${d.day}`} style={{gap:space.sm}}>
   <Copy variant="section">{shortDayLabel(d.day)}</Copy>
   {d.summary?<VideoSummaryCard summary={d.summary} title="결산"/>:null}
   {list('시청 기록',d.done)}
   {list('지난 영상',d.missed)}
   {!d.summary&&!d.done.length&&!d.missed.length?<Copy variant="caption" muted>남은 기록이 없어요</Copy>:null}
  </View>)}
 </View>;
}
