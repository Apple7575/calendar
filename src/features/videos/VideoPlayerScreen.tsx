import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {View,useWindowDimensions} from 'react-native';
import WebView from 'react-native-webview';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {loadVideo,saveWatch,type VideoCard} from '../../lib/videos/videoApi';
import {PAUSE_JS,EMBED_ORIGIN,allowEmbedNavigation,embedHtml,parseEmbedMessage} from '../../lib/videos/youtubeEmbed';
import {useVideoMeter} from '../../lib/videos/useVideoMeter';
import {useVideoTimeException} from '../../lib/videos/videoTimeException';
import {radii,space} from '../../theme/tokens';
import {useRoutine} from '../routine/RoutineProvider';
import {Action,Copy,EmptyState,Link,LoadingState,Notice,Page} from '../routine/ui';

type Props=NativeStackScreenProps<RootStackParamList,'VideoPlayer'>;
type WatchStatus=VideoCard['status'];
type EmbedEvent={nativeEvent:{data:string}};

const PLAYING=1,ENDED=0;
const SAVE_EVERY_S=10;
/** 끝에서 이만큼 안쪽에서 멈춘 영상은 처음부터 다시 튼다. */
const RESTART_NEAR_END_S=10;

/** 처음부터 틀지, 이어서 틀지. 다 본 영상이나 끝 바로 앞에서 멈춘 영상은 처음부터. */
function startFor(card:VideoCard|null):number{
 if(!card||card.status==='done')return 0;
 if(card.durationS&&card.positionS>=card.durationS-RESTART_NEAR_END_S)return 0;
 return Math.max(0,card.positionS);
}

function errorText(code:number){
 return code===101||code===150?'이 영상은 앱 안에서 재생할 수 없어요':`영상을 재생하지 못했어요 (오류 ${code})`;
}

/** 앱 안 재생 화면. 공식 IFrame 플레이어만 크게 두고, 끝나도 자동 완료·다음 영상은 없다. 재생한 분은 남은 시간에서 빠진다. */
export function VideoPlayerScreen({route,navigation}:Props){
 const {videoId}=route.params;
 const {dayKey}=useRoutine();
 const meter=useVideoMeter(dayKey);
 const exception=useVideoTimeException(videoId);
 const blocked=!exception.enabled&&meter.exhausted;
 const {height}=useWindowDimensions();
 const [card,setCard]=useState<VideoCard|null|undefined>(undefined);
 const [ended,setEnded]=useState(false),[errorCode,setErrorCode]=useState<number|null>(null),[busy,setBusy]=useState(false);
 const web=useRef<WebView>(null);
 const position=useRef(0),watched=useRef(0),playing=useRef(false),playingTicks=useRef(0),left=useRef(false),status=useRef<WatchStatus>('unwatched');
 const exhausted=useRef(blocked);exhausted.current=blocked;
 const tick=useRef(meter.tick);tick.current=exception.enabled?()=>{}:meter.tick;

 useEffect(()=>{
  let live=true;
  loadVideo(videoId).catch(()=>null).then(c=>{
   if(!live)return;
   position.current=startFor(c);watched.current=c?.watchedS??0;status.current=c?.status??'unwatched';
   setCard(c);
  });
  return ()=>{live=false;};
 },[videoId]);

 /** 재생 중 저장. 다 본 영상을 다시 볼 때는 완료를 지우지 않는다. */
 const progress=useCallback(()=>({...(status.current==='done'?{}:{status:'watching' as const}),positionS:position.current,watchedS:watched.current}),[]);

 useEffect(()=>{
  const id=setInterval(()=>{
   // 버튼을 누른 뒤에는 저장 중이라도 'watching'을 다시 쓰지 않는다(완료·관심 없음을 덮지 않게).
   if(left.current)return;
   const on=playing.current&&!exhausted.current;
   tick.current(on);
   if(!on)return;
   watched.current+=1;playingTicks.current+=1;
   if(playingTicks.current%SAVE_EVERY_S===0)void saveWatch(videoId,progress());
  },1000);
  return ()=>clearInterval(id);
 },[videoId,progress]);

 // 버튼 없이 닫거나 밀어서 나가도 본 만큼은 남긴다.
 useEffect(()=>()=>{if(!left.current&&playingTicks.current>0)void saveWatch(videoId,progress());},[videoId,progress]);

 const pause=useCallback(()=>web.current?.injectJavaScript(PAUSE_JS),[]);
 useEffect(()=>{if(blocked&&card){playing.current=false;pause();}},[blocked,card,pause]);

 const onMessage=useCallback((e:EmbedEvent)=>{
  const m=parseEmbedMessage(e.nativeEvent.data);
  if(!m)return;
  // 다른 영상(플레이어 안에서 누른 관련 영상)의 시간·상태는 이 영상에 남기지 않는다.
  if(m.type!=='error'&&m.v!==undefined&&m.v!==videoId){playing.current=false;pause();return;}
  if(m.type==='time'){position.current=m.t;return;}
  if(m.type==='error'){playing.current=false;setErrorCode(m.code);return;}
  playing.current=m.state===PLAYING&&!exhausted.current;
  if(m.state===PLAYING&&exhausted.current)pause();
  if(m.state===ENDED)setEnded(true);
  else if(m.state===PLAYING)setEnded(false);
 },[pause,videoId]);

 const finish=async(next:WatchStatus)=>{
  if(busy)return;
  setBusy(true);left.current=true;playing.current=false;
  // 다 본 영상에서 '나중에 이어보기'는 완료를 지우지 않고 위치·본 초만 남긴다.
  const keepDone=next==='watching'&&status.current==='done';
  try{await saveWatch(videoId,{...(keepDone?{}:{status:next}),positionS:position.current,watchedS:watched.current});}catch{}
  navigation.goBack();
 };

 const close=<Link label="닫기" onPress={()=>navigation.goBack()}/>;
 if(card===undefined||!exception.ready||(card&&card.videoId!==videoId))return <Page title="영상 재생" right={close}><LoadingState label="영상을 불러오는 중…"/></Page>;
 if(card===null)return <Page title="영상 재생" right={close}><EmptyState title="영상을 찾을 수 없어요"/></Page>;
 return <Page title="영상 재생" right={close}>
  <PlayerBox shorts={card.kind==='shorts'} height={height} blocked={blocked}>
   <EmbedView key={videoId} ref={web} videoId={videoId} startS={startFor(card)} autoplay={!blocked} restrictedToVideo={exception.enabled} onMessage={onMessage}/>
  </PlayerBox>
  <View style={{gap:space.xs}}>
   <Copy variant="section">{card.title}</Copy>
   {exception.enabled?<Copy variant="caption" muted>이 영상은 시청 시간을 차감하지 않아요.</Copy>:meter.remaining!==null?<Copy variant="caption" muted>{`남은 시간 ${Math.max(0,meter.remaining)}분`}</Copy>:null}
  </View>
  {blocked?<Notice tone="warning">남은 시간을 다 썼어요</Notice>:null}
  {errorCode!==null?<Notice tone="error">{errorText(errorCode)}</Notice>:null}
  {ended?<Notice>다 봤으면 시청 완료를 눌러 주세요</Notice>:null}
  <View style={{gap:space.sm}}>
   <Action label="시청 완료" disabled={busy} onPress={()=>void finish('done')}/>
   <Action label="나중에 이어보기" secondary disabled={busy} onPress={()=>void finish('watching')}/>
   <Action label="관심 없음" secondary disabled={busy} onPress={()=>void finish('not_interested')}/>
  </View>
 </Page>;
}

/** 일반 영상은 폭에 맞춘 16:9, 쇼츠는 화면 높이 70%의 9:16. 남은 시간이 없으면 위를 덮어 다시 누를 수 없게 한다. */
function PlayerBox({shorts,height,blocked,children}:{shorts:boolean;height:number;blocked:boolean;children:React.ReactNode}){
 const size=shorts?{height:Math.round(height*0.7),aspectRatio:9/16,alignSelf:'center' as const}:{width:'100%' as const,aspectRatio:16/9};
 return <View style={[size,{backgroundColor:'#000',borderRadius:radii.card,overflow:'hidden'}]}>
  {children}
  {blocked?<View testID="video-blocked" style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:'rgba(0,0,0,0.6)'}}/>:null}
 </View>;
}

type EmbedProps={videoId:string;startS:number;autoplay:boolean;restrictedToVideo:boolean;onMessage:(e:EmbedEvent)=>void};
/** html은 처음 위치로 한 번만 만든다. 화면이 다시 그려져도 플레이어가 새로 뜨지 않게. */
const EmbedView=React.memo(React.forwardRef<WebView,EmbedProps>(function EmbedView({videoId,startS,autoplay,restrictedToVideo,onMessage},ref){
 // 처음 값으로 한 번만 만든다. 남은 시간 없이 열면 자동 재생하지 않는다.
 const [start]=useState(startS),[auto]=useState(autoplay);
 const source=useMemo(()=>({html:embedHtml(videoId,start,auto),baseUrl:EMBED_ORIGIN}),[videoId,start,auto]);
 return <WebView ref={ref} source={source} originWhitelist={['*']} style={{flex:1,backgroundColor:'#000'}}
  allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} allowsFullscreenVideo allowsLinkPreview={false}
  onShouldStartLoadWithRequest={req=>allowEmbedNavigation(req.url,req.isTopFrame!==false,restrictedToVideo?videoId:undefined)} onMessage={onMessage}/>;
}));
