import React,{useCallback,useRef,useState} from 'react';
import {View} from 'react-native';
import {useFocusEffect,useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {finishDay,loadSummary,loadToday,markSummarySeen,reorder,runCurate,type DaySummary,type VideoCard} from '../../lib/videos/videoApi';
import {space} from '../../theme/tokens';
import {useRoutine} from '../routine/RoutineProvider';
import {Action,CardView,Copy,EmptyState,LoadingState,Notice,Progress} from '../routine/ui';
import {LoadingSkeleton} from '../routine/LoadingSkeleton';
import {NOT_MADE,NEEDS_YOUTUBE,needsYoutube} from './videoRunStatus';
import {ShortTile,VideoRow,formatMinutes,remainingSeconds} from './VideoRow';
import {VideoSummaryCard} from './VideoSummaryCard';

type Nav=NativeStackNavigationProp<RootStackParamList>;
type Today=Awaited<ReturnType<typeof loadToday>>;

/** '오늘' 탭: 요약, 일반 영상 목록(화살표로 순서 바꾸기), 쇼츠 2열, 맨 끝 [오늘 시청 마치기]와 결산. 일반 영상을 모두 끝내면 결산을 한 번 자동으로 만든다. */
export function VideoTodayTab({onOpenSettings}:{onOpenSettings?:()=>void}={}){
 const nav=useNavigation<Nav>(),{native,dayKey}=useRoutine();
 const [data,setData]=useState<Today|null>(null),[failed,setFailed]=useState(false),[error,setError]=useState(''),[rebuilding,setRebuilding]=useState(false);
 const [summary,setSummary]=useState<DaySummary|null>(null),[finishing,setFinishing]=useState(false),[nothing,setNothing]=useState(false);
 const live=useRef(true),autoFinished=useRef<string|undefined>(undefined),finishingRef=useRef(false),request=useRef(0),summaryEpoch=useRef(0),day=dayKey;
 const show=useCallback((s:DaySummary|null)=>{
  if(!live.current)return;
  setSummary(s);
  if(s&&!s.seenAt)markSummarySeen(s.day).catch(()=>{});
 },[]);
 const finish=useCallback(async()=>{
  if(finishingRef.current)return;
  finishingRef.current=true;++summaryEpoch.current;setFinishing(true);setError('');setNothing(false);
  try{await finishDay(day);const s=await loadSummary(day);show(s);if(live.current)setNothing(!s);}
  catch{if(live.current)setError('결산을 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.');}
  finally{finishingRef.current=false;if(live.current)setFinishing(false);}
 },[day,show]);
 const load=useCallback(async()=>{
  const id=++request.current,epoch=summaryEpoch.current,current=()=>live.current&&request.current===id;
  const summaryRequest=loadSummary(day).catch(()=>null);
  try{
   const t=await loadToday(day);
   if(!current())return;
   setData(t);setFailed(false);
   const s=await summaryRequest;
   if(!current()||summaryEpoch.current!==epoch)return;
   show(s);
   // 일반 영상을 모두 끝냈는데 결산이 없거나 그 뒤에 더 끝냈으면 한 번만 자동으로 만든다.
   const done=t.normal.filter(v=>v.status==='done').length;
   if(t.normal.length&&done===t.normal.length&&autoFinished.current!==day&&(!s||(s.stats?.normal?.done??0)<done)){autoFinished.current=day;void finish();}
  }
  catch{if(current())setFailed(true);}
 },[day,finish,show]);
 useFocusEffect(useCallback(()=>{live.current=true;void load();return ()=>{live.current=false;++request.current;};},[load]));
 const rebuild=async()=>{
  if(rebuilding)return;
  setRebuilding(true);setError('');
  try{await runCurate();await load();}
  catch(e){if(live.current)setError(e instanceof Error?e.message:'다시 만들지 못했어요.');}
  finally{if(live.current)setRebuilding(false);}
 };
 const move=(i:number,d:-1|1)=>{
  if(!data)return;
  const list=[...data.normal],j=i+d;
  if(j<0||j>=list.length)return;
  [list[i],list[j]]=[list[j],list[i]];
  setData({...data,normal:list});
  reorder(day,'normal',list.map(v=>v.videoId)).catch(e=>{if(live.current){setError(e instanceof Error?e.message:'순서를 저장하지 못했어요.');void load();}});
 };
 if(failed&&!data)return <Notice tone="error" actionLabel={rebuilding?undefined:'다시 만들기'} onAction={()=>void rebuild()}>{NOT_MADE}</Notice>;
 if(!data)return <LoadingSkeleton label="오늘 영상을 불러오는 중" shape="video"/>;
 const {normal,shorts}=data;
 const errorNote=error?<Notice tone="error">{error}</Notice>:null;
 // 유튜브 권한이 없어 확인을 못 했으면 '새 영상 없음' 대신 연결을 안내한다.
 const scope=needsYoutube(data.run);
 if(!normal.length&&!shorts.length)return <View style={{gap:space.md}}>
  {errorNote}
  {scope?<EmptyState title={NEEDS_YOUTUBE} description="설정 탭에서 Google로 다시 로그인해 주세요." actionLabel={onOpenSettings?'설정으로 가기':undefined} onAction={onOpenSettings}/>
  :<EmptyState title={data.run?.status==='done'?'오늘은 새 영상이 없어요':NOT_MADE} actionLabel={rebuilding?undefined:'다시 만들기'} onAction={()=>void rebuild()}/>}
  {rebuilding?<LoadingState label="목록을 만드는 중…"/>:null}
 </View>;
 const done=normal.filter(v=>v.status==='done').length,left=normal.reduce((s,v)=>s+remainingSeconds(v),0)/60;
 // 네이티브의 오늘이 이 day일 때만(날이 바뀐 직후 어제 잔액을 보이지 않게).
 const balance=native?.enabled&&native.rewardMode&&native.day===dayKey?Math.max(0,native.grantedMinutes-native.consumedMinutes):null;
 const open=(v:VideoCard)=>v.kind==='shorts'?nav.navigate('VideoPlayer',{videoId:v.videoId}):nav.navigate('VideoPreview',{videoId:v.videoId});
 return <View style={{gap:space.md}}>
  {errorNote}
  {scope?<Notice tone="warning" actionLabel={onOpenSettings?'설정으로 가기':undefined} onAction={onOpenSettings}>{NEEDS_YOUTUBE}</Notice>:null}
  <CardView>
   <Copy variant="section">{`일반 영상 ${normal.length}개 · 약 ${formatMinutes(left)}`}</Copy>
   <Progress value={normal.length?done/normal.length:0} label={`완료 ${done}/${normal.length}`}/>
   <View style={{flexDirection:'row',justifyContent:'space-between'}}>
    <Copy variant="caption" muted>{`완료 ${done}/${normal.length}`}</Copy>
    {balance!=null?<Copy variant="caption" muted>{`남은 시간 ${balance}분`}</Copy>:null}
   </View>
  </CardView>
  {normal.length?<View style={{gap:space.xs}}>
   {normal.map((v,i)=><VideoRow key={v.videoId} card={v} onPress={()=>open(v)} onUp={i>0?()=>move(i,-1):undefined} onDown={i<normal.length-1?()=>move(i,1):undefined}/>)}
  </View>:null}
  {shorts.length?<View style={{gap:space.xs}}>
   <Copy variant="section">{`쇼츠 ${shorts.length}개`}</Copy>
   <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:space.sm}}>
    {shorts.map(v=><ShortTile key={v.videoId} card={v} onPress={()=>open(v)}/>)}
   </View>
  </View>:null}
  <Action label="오늘 시청 마치기" secondary loading={finishing} disabled={finishing} onPress={()=>void finish()}/>
  {summary?<VideoSummaryCard summary={summary} title="오늘 결산"/>:nothing?<Notice>아직 결산할 영상이 없어요</Notice>:null}
 </View>;
}
