import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Animated,FlatList,Pressable,StyleSheet,Text,View,type LayoutChangeEvent,type NativeScrollEvent,type NativeSyntheticEvent} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import type {LongProgram,LongSentence} from '../../../lib/longRadio';
import {LongRadioTranscriptRow,type RadioTextRange} from '../LongRadioTranscriptRow';
import {RadioCover} from '../RadioCovers';
import {coverOf} from '../radioPodcast';
import {useReducedMotion} from '../motion';
import {GlassButton} from './GlassButton';
import {GlassFill,measureAnchor,type Anchor} from './GlassPopover';
import {scrollHideReducer,type ScrollHideState} from './radioPodcastModel';

/** 지금 문장이 화면 위쪽 1/3 자리에 오게(viewPosition). */
export const LYRIC_FOLLOW_AT=.3;
/** 손으로 스크롤한 뒤 이만큼 가만히 두면 다시 지금 문장을 따라간다. */
export const LYRIC_IDLE_MS=4000;
/** 컨트롤 숨김·보임 시간. */
export const DOCK_HIDE_MS=220;
const BG='#121418';

/** 7. 대본 위 글래스 카드: 작은 아트 · 회차 제목 · 프로그램 · ⋯ */
export function TranscriptCard({program,programName,onMenu}:{program:LongProgram;programName:string;onMenu:(a:Anchor)=>void}){
 const ref=useRef<View>(null);
 return <View style={s.card}>
  <GlassFill radius={16}/>
  <RadioCover id={coverOf(program)} label={`${program.title} 작은`} size="small"/>
  <View style={s.cardText}><Text numberOfLines={1} style={s.cardTitle}>{program.title}</Text><Text numberOfLines={1} style={s.cardSub}>{programName}</Text></View>
  <View ref={ref} collapsable={false}><GlassButton dark icon="ellipsis-horizontal" label="플레이어 메뉴" onPress={()=>measureAnchor(ref,onMenu)}/></View>
 </View>;
}

export type LyricsTranscriptProps={
 program:LongProgram;index:number;unit:string;canSeek:boolean;showKo:boolean;showReading:boolean;
 /** 자동으로 지금 문장을 따라가는지. 부모가 들고 있다(문장 누르기 = 다시 따라감, 단어 고르기 = 멈춤). */
 follow:boolean;onFollow:(on:boolean)=>void;
 /** 단어 시트가 열려 있는 동안은 저절로 다시 따라가지 않는다. */
 hold?:boolean;
 onSeek:(index:number)=>void;onPick:(range:RadioTextRange|'whole',index:number)=>void;
 /** 위 카드(손잡이 영역) · 안내 · 아래 컨트롤(PlayerDock) */
 top:React.ReactNode;notices?:React.ReactNode;dock:React.ReactNode;
};

/**
 * 가사형 대본. 지금 문장은 밝고 굵게, 이웃 문장은 조금 흐리게, 나머지는 더 흐리게.
 * 재생에 따라 지금 문장이 위쪽 1/3에 오게 부드럽게 스크롤한다. 손으로 스크롤하면 따라가기를 멈추고 "지금 문장으로" 알약을 띄운다(4초 가만히 두면 다시).
 * 아래로 읽어 내려가면(같은 방향 12px) 컨트롤이 아래로 미끄러지며 사라지고, 위로 조금 올리면 다시 나온다(scrollHideReducer). 맨 위·맨 아래에서는 보인다.
 */
export function LyricsTranscript({program,index,unit,canSeek,showKo,showReading,follow,onFollow,hold=false,onSeek,onPick,top,notices,dock}:LyricsTranscriptProps){
 const reduced=useReducedMotion();
 const list=useRef<FlatList<LongSentence>>(null);
 const [selecting,setSelecting]=useState(false),[hidden,setHidden]=useState(false),[dockH,setDockH]=useState(0);
 const hide=useRef<ScrollHideState>({hidden:false,acc:0}),lastY=useRef(0),autoUntil=useRef(0),idle=useRef<ReturnType<typeof setTimeout>|null>(null),retry=useRef<ReturnType<typeof setTimeout>|null>(null),first=useRef(true),mounted=useRef(true);
 const latest=useRef({follow,hold,selecting,onFollow,index,reduced});latest.current={follow,hold,selecting,onFollow,index,reduced};
 const shown=useRef(new Animated.Value(0)).current;

 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(idle.current)clearTimeout(idle.current);if(retry.current)clearTimeout(retry.current)}},[]);
 // 컨트롤 숨김/보임: translateY + opacity, native driver. 동작 줄이기면 애니메이션 없이 바로.
 useEffect(()=>{
  if(reduced){shown.stopAnimation();shown.setValue(hidden?1:0);return}
  const anim=Animated.timing(shown,{toValue:hidden?1:0,duration:DOCK_HIDE_MS,useNativeDriver:true});anim.start();return()=>anim.stop();
 },[hidden,reduced,shown]);
 const setHide=(next:ScrollHideState)=>{const was=hide.current.hidden;hide.current=next;if(next.hidden!==was)setHidden(next.hidden)};
 const show=()=>setHide({hidden:false,acc:0});

 const scrollTo=useCallback((at:number,animated:boolean)=>{
  if(retry.current){clearTimeout(retry.current);retry.current=null}
  // 자동 스크롤로 생긴 스크롤 이벤트는 컨트롤 숨김에 세지 않는다(손으로 끌기 시작하면 바로 풀림).
  autoUntil.current=Date.now()+(animated?700:400);
  list.current?.scrollToIndex({index:at,animated,viewPosition:LYRIC_FOLLOW_AT});
 },[]);
 const total=program.sentences.length,target=Math.max(0,Math.min(index,total-1));
 useEffect(()=>{
  if(!follow||!total)return;
  const animated=!first.current&&!reduced;first.current=false;
  scrollTo(target,animated);
 },[target,follow,total,reduced,scrollTo]);
 // 아직 그리지 않은 문장이면: 대략 자리로 먼저 옮긴 다음 한 번 더.
 const onScrollToIndexFailed=useCallback(({index:at,averageItemLength}:{index:number;averageItemLength:number})=>{
  autoUntil.current=Date.now()+400;
  list.current?.scrollToOffset({offset:Math.max(0,averageItemLength*at-200),animated:false});
  if(retry.current)clearTimeout(retry.current);
  retry.current=setTimeout(()=>{retry.current=null;const l=latest.current;if(!mounted.current||!l.follow||l.index!==at)return;autoUntil.current=Date.now()+400;list.current?.scrollToIndex({index:at,animated:false,viewPosition:LYRIC_FOLLOW_AT})},80);
 },[]);

 const stopIdle=()=>{if(idle.current){clearTimeout(idle.current);idle.current=null}};
 // 11/15 대표님: 숨긴 재생바는 위로 스크롤할 때만 다시 나온다. 따라가기를 다시 켜도(알약·4초 쉼) 재생바는 그대로 둔다.
 const resume=()=>{stopIdle();latest.current.onFollow(true)};
 const scheduleIdle=()=>{stopIdle();idle.current=setTimeout(()=>{idle.current=null;const l=latest.current;if(!mounted.current||l.follow||l.hold||l.selecting)return;l.onFollow(true)},LYRIC_IDLE_MS)};
 const latestFns=useRef({scheduleIdle,stopIdle});latestFns.current={scheduleIdle,stopIdle};

 const onScroll=(e:NativeSyntheticEvent<NativeScrollEvent>)=>{
  const {contentOffset,contentSize,layoutMeasurement}=e.nativeEvent,y=contentOffset.y,dy=y-lastY.current;lastY.current=y;
  if(Date.now()<autoUntil.current)return;
  setHide(scrollHideReducer(hide.current,{y,dy,contentHeight:contentSize.height,viewport:layoutMeasurement.height}));
 };
 const onBeginDrag=()=>{autoUntil.current=0;stopIdle();hide.current={...hide.current,acc:0};if(latest.current.follow)onFollow(false)};
 const onEndDrag=()=>scheduleIdle();
 const onMomentumBegin=()=>stopIdle();
 const onMomentumEnd=()=>{if(!latest.current.follow)scheduleIdle()};

 // 줄에는 늘 같은 함수를 넘긴다(문장이 바뀔 때 바뀐 줄만 다시 그리기).
 const rowExplore=useCallback(()=>{const l=latest.current;if(l.follow)l.onFollow(false);latestFns.current.scheduleIdle()},[]);
 const rowSelecting=useCallback((on:boolean)=>{setSelecting(on);if(on)latestFns.current.stopIdle()},[]);
 const renderItem=useCallback(({item,index:at}:{item:LongSentence;index:number})=><LongRadioTranscriptRow sentence={item} index={at} unit={unit} current={at===target} near={Math.abs(at-target)===1}
  canSeek={canSeek} showKo={showKo} showReading={showReading} onExplore={rowExplore} onSeek={onSeek} onSelecting={rowSelecting} onPick={onPick}/>,[unit,target,canSeek,showKo,showReading,rowExplore,onSeek,rowSelecting,onPick]);
 const contentStyle=useMemo(()=>({paddingTop:8,paddingBottom:dockH+32}),[dockH]);
 const slide=dockH+48;

 return <View style={s.wrap}>
  {top}
  {notices}
  <View style={s.body}>
   <FlatList ref={list} style={s.list} data={program.sentences} keyExtractor={line=>String(line.id)} renderItem={renderItem} extraData={target}
    scrollEnabled={!selecting} showsVerticalScrollIndicator={false} scrollEventThrottle={16} initialNumToRender={Math.min(total,Math.max(12,target+6))} windowSize={9}
    onScroll={onScroll} onScrollBeginDrag={onBeginDrag} onScrollEndDrag={onEndDrag} onMomentumScrollBegin={onMomentumBegin} onMomentumScrollEnd={onMomentumEnd}
    onScrollToIndexFailed={onScrollToIndexFailed} contentContainerStyle={contentStyle}/>
   {!follow?<View pointerEvents="box-none" style={[s.pillRow,{bottom:hidden?16:dockH+10}]}>
    <Pressable accessibilityRole="button" accessibilityLabel={`지금 ${unit}으로`} accessibilityHint="지금 듣는 곳으로 돌아가 따라가요" onPress={resume} style={({pressed})=>[s.pill,{opacity:pressed?.7:1}]}>
     <GlassFill radius={22}/><Text style={s.pillText}>{`지금 ${unit}으로`}</Text>
    </Pressable>
   </View>:null}
   <Animated.View testID="transcript-dock" pointerEvents={hidden?'none':'box-none'} accessibilityElementsHidden={hidden} importantForAccessibility={hidden?'no-hide-descendants':'auto'}
    onLayout={(e:LayoutChangeEvent)=>{const h=Math.round(e.nativeEvent.layout.height);if(h!==dockH)setDockH(h)}}
    style={[s.dock,{opacity:shown.interpolate({inputRange:[0,1],outputRange:[1,0]}),transform:[{translateY:shown.interpolate({inputRange:[0,1],outputRange:[0,slide]})}]}]}>
    <LinearGradient pointerEvents="none" colors={['rgba(18,20,24,0)','rgba(18,20,24,0.94)',BG]} locations={[0,.14,1]} style={StyleSheet.absoluteFill}/>
    {dock}
   </Animated.View>
  </View>
 </View>;
}
const s=StyleSheet.create({
 wrap:{flex:1},body:{flex:1,minHeight:0},list:{flex:1},
 card:{flexDirection:'row',alignItems:'center',gap:10,borderRadius:16,paddingVertical:6,paddingLeft:8,paddingRight:6,marginBottom:6,borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.16)',overflow:'hidden'},
 cardText:{flex:1,minWidth:0,gap:1},cardTitle:{color:'#FFFFFF',fontSize:14,fontWeight:'700'},cardSub:{color:'rgba(235,235,245,0.6)',fontSize:12},
 pillRow:{position:'absolute',left:0,right:0,alignItems:'center'},
 pill:{minHeight:44,paddingHorizontal:18,borderRadius:22,alignItems:'center',justifyContent:'center',overflow:'hidden',borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.22)'},
 pillText:{color:'#FFFFFF',fontSize:13,fontWeight:'600'},
 dock:{position:'absolute',left:-20,right:-20,bottom:0,paddingHorizontal:20,paddingTop:24},
});
