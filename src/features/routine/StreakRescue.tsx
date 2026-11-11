// BL-126 (결정 #74·#75·#76): 어제 빠진 날의 얼음 화면과 2배를 끝낸 날의 불 축하. 화면 표시만 하고 기록과 보상은 바꾸지 않는다.
import React,{useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {Animated,AppState,Platform,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import {ExperienceModal as Modal} from './ExperienceModal';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {SafeAreaView} from 'react-native-safe-area-context';
import {StatusBar} from 'expo-status-bar';
import {NavigationContainerRefContext,useIsFocused} from '@react-navigation/native';
import Svg,{Circle,Defs,RadialGradient,Stop} from 'react-native-svg';
import {tapLight,tapMedium,tapSuccess} from '../../lib/haptics';
import {routineStreak} from '../../lib/routineActivity';
import {parseRescueShown,RESCUE_TIMES,rescueCellArt,rescueCellShowsDouble,rescueScreenDue,rescueScreenView,rescueTicks,type RescueCell,type RescueMode} from '../../lib/streakRescueView';
import {BoriAnimation} from './BoriAnimation';
import {Icon,Mascot} from './ui';
import {useRaisedPress,useReducedMotion} from './motion';
import {useRoutine} from './RoutineProvider';
import {koreanTitle} from '../../theme/tokens';
import {STREAK_ART} from './streakArt';
import {BLACK_CAT_FIT} from './animalCast';
import type {AnimalActionId,AnimalCharacterId} from './animalAssets';

const SHOWN_KEY='celebration.streakRescue.v1';
/** 검은 고양이. A21은 앉아 있기(sit), A23은 응원(cheer)이다. */
const CAT:{character:AnimalCharacterId;ice:AnimalActionId;fire:AnimalActionId}={character:'C05',ice:'A21',fire:'A23'};
/** Lottie 안의 몸이 상자의 절반쯤이라 시안 크기(약 280pt)로 키운다(Diana). */
const CAT_SCALE=1.8;
const INK={ground:'#000000',cell:'#161616',text:'#FFFFFF',soft:'#E8E8E8',muted:'#A0A0A0',accent:'#C4EA89',accentEdge:'#95B268',ice:'#BFE6FA',fire:'#FFB765'};
const SNOW=[[.14,.05],[.22,.2],[.42,.1],[.61,.32],[.66,.02],[.83,.14],[.87,.42],[.3,.5]] as const;
const CELL_GAP=10;

/** Steps through the timeline. Reduced motion jumps straight to the end. */
function useRescueClock(mode:RescueMode,reduced:boolean){
 const [at,setAt]=useState(reduced?Number.POSITIVE_INFINITY:0);
 useEffect(()=>{
  if(reduced)return;
  const timers=rescueTicks(mode).map(t=>setTimeout(()=>setAt(t),t));
  return()=>timers.forEach(clearTimeout);
 },[mode,reduced]);
 return at;
}
function useReveal(on:boolean,reduced:boolean){
 const v=useRef(new Animated.Value(reduced||on?1:0)).current;
 useEffect(()=>{if(on&&!reduced)Animated.timing(v,{toValue:1,duration:220,useNativeDriver:true}).start();},[on,reduced,v]);
 return v;
}

function Art({id,loop,still}:{id:keyof typeof STREAK_ART;loop:boolean;still:boolean}){
 return <BoriAnimation source={STREAK_ART[id] as never} loop={loop} active onFinish={()=>{}} onFailure={()=>{}} stillFrame={still?0:undefined}/>;
}
function Cell({cell,size,mode,at,reduced}:{cell:RescueCell;size:number;mode:RescueMode;at:number;reduced:boolean}){
 const layers=rescueCellArt(mode,cell,at),near=cell.role!=='past',double=rescueCellShowsDouble(mode,cell,at);
 return <View accessible accessibilityLabel={cell.spoken} style={{alignItems:'center',gap:6}}>
  <View style={{width:size,height:size,borderRadius:18,backgroundColor:INK.cell,alignItems:'center',justifyContent:'center',borderWidth:double?2:0,borderColor:INK.accent}}>
   {layers.map(l=><View key={l.id} style={{position:'absolute',width:size*.74,height:size*.74}}><Art id={l.id} loop={l.loop} still={reduced||cell.role==='past'||!!l.still}/></View>)}
   {double?<Text style={{color:INK.accent,fontSize:20,fontWeight:'900'}}>×2</Text>:null}
  </View>
  <Text style={{color:near?INK.text:INK.muted,fontSize:14,fontWeight:near?'800':'500'}}>{cell.label}</Text>
 </View>;
}
function Glow({size,color,id}:{size:number;color:string;id:string}){
 return <Svg width={size} height={size}><Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0%" stopColor={color} stopOpacity={.95}/><Stop offset="55%" stopColor={color} stopOpacity={.75}/><Stop offset="100%" stopColor={color} stopOpacity={0}/></RadialGradient></Defs><Circle cx={size/2} cy={size/2} r={size/2} fill={`url(#${id})`}/></Svg>;
}
function Snow({size,reduced}:{size:number;reduced:boolean}){
 const fall=useRef(new Animated.Value(0)).current;
 useEffect(()=>{if(reduced)return;const run=Animated.loop(Animated.timing(fall,{toValue:1,duration:6000,useNativeDriver:true}));run.start();return()=>run.stop();},[reduced,fall]);
 return <Animated.View pointerEvents="none" style={{position:'absolute',left:0,top:0,width:size,height:size,transform:[{translateY:fall.interpolate({inputRange:[0,1],outputRange:[0,size*.08]})}]}}>
  {SNOW.map(([x,y])=><View key={`${x}`} style={{position:'absolute',left:x*size,top:y*size,width:7,height:7,borderRadius:4,backgroundColor:INK.ice,opacity:.75}}/>)}
 </Animated.View>;
}
function Cat({mode,size,at,reduced}:{mode:RescueMode;size:number;at:number;reduced:boolean}){
 const fireOn=mode==='fire'&&at>=RESCUE_TIMES.fire.burst,warm=useReveal(fireOn,reduced),disc=size*1.14;
 const cheer=mode==='fire'&&at>=RESCUE_TIMES.fire.todayOn;
 return <View style={{width:disc,height:disc,alignItems:'center',justifyContent:'center'}}>
  <View style={{position:'absolute'}}><Glow size={disc} color={INK.ice} id="rescue-ice"/></View>
  {mode==='fire'?<Animated.View style={{position:'absolute',opacity:warm}}><Glow size={disc} color={INK.fire} id="rescue-fire"/></Animated.View>:null}
  <View pointerEvents="none" style={{transform:[{translateY:-size*BLACK_CAT_FIT.moveDown*CAT_SCALE},{scale:CAT_SCALE}]}}><Mascot character={CAT.character} size={size} action={cheer?CAT.fire:CAT.ice} interactive={false}/></View>
  {mode==='ice'?<Snow size={disc} reduced={reduced}/>:null}
 </View>;
}
function Spark({size,at}:{size:number;at:number}){
 const go=useRef(new Animated.Value(0)).current,t=RESCUE_TIMES.fire,flying=at>=t.spark&&at<t.todayOn;
 useEffect(()=>{if(flying)Animated.timing(go,{toValue:1,duration:t.todayOn-t.spark,useNativeDriver:true}).start();},[flying,go,t]);
 if(!flying)return null;
 const start=(size+CELL_GAP)*3+size/2-7;
 return <Animated.View pointerEvents="none" style={{position:'absolute',left:start,top:size/2-7,width:14,height:14,borderRadius:7,backgroundColor:'#DF7436',transform:[{translateX:go.interpolate({inputRange:[0,1],outputRange:[0,size+CELL_GAP]})}]}}/>;
}
function useRescueHaptics(mode:RescueMode,reduced:boolean){
 useEffect(()=>{
  if(reduced)return;
  const steps:[number,()=>void][]=mode==='ice'?[[RESCUE_TIMES.ice.freeze,tapLight]]:[[RESCUE_TIMES.fire.crack,tapLight],[RESCUE_TIMES.fire.burst,tapMedium],[RESCUE_TIMES.fire.todayOn,tapSuccess]];
  const timers=steps.map(([t,run])=>setTimeout(run,t));
  return()=>timers.forEach(clearTimeout);
 },[mode,reduced]);
}

const BUTTON_DEPTH=6;
function RaisedButton({label,onPress}:{label:string;onPress:()=>void}){
 const press=useRaisedPress(BUTTON_DEPTH);
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onPressIn={press.pressIn} onPressOut={press.pressOut} style={{alignSelf:'stretch',paddingBottom:BUTTON_DEPTH}}>
  <View style={{position:'absolute',left:0,right:0,top:BUTTON_DEPTH,bottom:0,borderRadius:16,backgroundColor:INK.accentEdge}}/>
  <Animated.View style={{minHeight:50,borderRadius:16,backgroundColor:INK.accent,alignItems:'center',justifyContent:'center',paddingHorizontal:16,transform:[{translateY:press.offset}]}}>
   <Text style={{color:'#111111',fontSize:18,fontWeight:'800'}}>{label}</Text>
  </Animated.View>
 </Pressable>;
}

/** Full black screen like the reward screen. Closing changes nothing but the once-a-day display note. */
export function StreakRescueScreen({mode,onClose,onGo}:{mode:RescueMode;onClose:()=>void;onGo:()=>void}){
 const {data,dayKey}=useRoutine(),reduced=useReducedMotion(),{width,height}=useWindowDimensions(),landscape=width>height;
 // The screen keeps the numbers it opened with, so a save behind it cannot change the story halfway through.
 const view=useMemo(()=>rescueScreenView(data,dayKey,mode),[mode]);// eslint-disable-line react-hooks/exhaustive-deps
 const at=useRescueClock(mode,reduced);useRescueHaptics(mode,reduced);
 const times=RESCUE_TIMES[mode] as {title:number;button:number},title=useReveal(at>=times.title,reduced),button=useReveal(at>=times.button,reduced);
 const lit=mode==='ice'?false:at>=RESCUE_TIMES.fire.burst,count=mode==='fire'&&at>=RESCUE_TIMES.fire.todayOn?view.after:view.before;
 const column=landscape?Math.min(width*.5,420):width-40,cell=Math.min(62,(column-CELL_GAP*4)/5),catSize=landscape?Math.max(150,Math.min(height*.68,300)):Math.max(150,Math.min(height-560,300));
 const header=<View accessibilityRole="header" accessibilityLabel={`연속 실천 ${count}일`} style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6}}>
  <View style={{width:26,height:26}}><Art id={mode==='ice'||!lit?'iceIdle':'flameLoop'} loop={false} still/></View>
  <Text style={{color:INK.muted,fontSize:16,fontWeight:'800'}}>연속 실천</Text>
  <Text testID="streak-rescue-count" style={{color:INK.text,fontSize:30,fontWeight:'900',fontVariant:['tabular-nums']}}>{count}</Text>
  <Text style={{color:INK.muted,fontSize:16,fontWeight:'800'}}>일</Text>
 </View>;
 const cells=<View style={{flexDirection:'row',gap:CELL_GAP,justifyContent:'center'}}>
  {view.cells.map(c=><Cell key={c.key} cell={c} size={cell} mode={mode} at={at} reduced={reduced}/>)}
  {mode==='fire'&&!reduced?<Spark size={cell} at={at}/>:null}
 </View>;
 const words=<Animated.View style={{opacity:title,alignItems:'center',gap:6}}>
  <Text {...koreanTitle.props} style={{...koreanTitle.style,color:INK.text,fontSize:26,fontWeight:'900',textAlign:'center'}}>{view.title}</Text>
  <Text {...koreanTitle.props} style={{...koreanTitle.style,color:INK.soft,fontSize:17,lineHeight:25,textAlign:'center'}}>{view.body}</Text>
  {mode==='ice'?<Text testID="streak-rescue-needs" {...koreanTitle.props} style={{...koreanTitle.style,color:INK.accent,fontSize:15,lineHeight:23,fontWeight:'700',textAlign:'center'}}>{view.needs}</Text>:null}
 </Animated.View>;
 const actions=<Animated.View style={{opacity:button,alignSelf:'stretch',gap:4}}>
  <RaisedButton label={mode==='ice'?'2배 하러 가기':'계속하기'} onPress={mode==='ice'?onGo:onClose}/>
  {mode==='ice'?<Pressable accessibilityRole="button" onPress={onClose} style={{minHeight:48,alignItems:'center',justifyContent:'center'}}><Text style={{color:INK.muted,fontSize:16}}>나중에 할게요</Text></Pressable>:null}
 </Animated.View>;
 return <View testID={'streak-rescue-'+mode} style={{flex:1,backgroundColor:INK.ground}}>
  <StatusBar style="light"/>
  <SafeAreaView style={{flex:1}} edges={['top','bottom','left','right']}>
   <ScrollView contentContainerStyle={{flexGrow:1,padding:20,paddingTop:12}} showsVerticalScrollIndicator={false}>
    {landscape
     ?<View style={{flex:1,flexDirection:'row',alignItems:'center',gap:24}}><View style={{flex:1,alignItems:'center'}}><Cat mode={mode} size={catSize} at={at} reduced={reduced}/></View><View style={{width:column,alignItems:'center',gap:12}}>{header}{cells}{words}{actions}</View></View>
     :<View style={{flex:1,alignItems:'center',gap:16}}>{header}{cells}{words}<View style={{flex:1,justifyContent:'center'}}><Cat mode={mode} size={catSize} at={at} reduced={reduced}/></View>{actions}</View>}
   </ScrollView>
   <Pressable accessibilityRole="button" accessibilityLabel="닫기" hitSlop={10} onPress={onClose} style={{position:'absolute',right:12,top:6,width:44,height:44,alignItems:'center',justifyContent:'center'}}><Icon name="close" size={28} color={INK.soft}/></Pressable>
  </SafeAreaView>
 </View>;
}

let askFire:((today:string)=>void)|null=null;
/** Sits beside AchievementWatcher in the tabs, so the fire screen waits until the reward screen has closed. */
export function StreakFireWatcher(){
 const {data,dayKey,ready}=useRoutine(),focused=useIsFocused(),due=ready&&focused&&routineStreak(data,dayKey).rescue==='done';
 useEffect(()=>{
  if(!due)return;
  const timer=setTimeout(()=>askFire?.(dayKey),700);
  return()=>clearTimeout(timer);
 },[due,dayKey]);
 return null;
}

/** Decides which screen is up. CelebrationHost renders it instead of any other celebration, so two modals never open at once. */
export function useStreakRescueScreen(){
 const {data,dayKey,ready}=useRoutine(),nav=useContext(NavigationContainerRefContext),[mode,setMode]=useState<RescueMode|null>(null);
 const [active,setActive]=useState(AppState.currentState==='active'),rescue=useMemo(()=>ready?routineStreak(data,dayKey).rescue:'none',[ready,data,dayKey]);
 useEffect(()=>{const s=AppState.addEventListener('change',v=>setActive(v==='active'));return()=>s.remove();},[]);
 const show=useCallback((wanted:RescueMode,today:string,state:typeof rescue)=>{
  void AsyncStorage.getItem(SHOWN_KEY).then(raw=>{
   const shown=parseRescueShown(raw);
   if(!rescueScreenDue(state,wanted,shown,today))return;
   AsyncStorage.setItem(SHOWN_KEY,JSON.stringify({...shown,[wanted]:today})).catch(()=>{});
   setMode(wanted);
  }).catch(()=>{});
 },[]);
 useEffect(()=>{if(active&&rescue==='open')show('ice',dayKey,rescue);},[active,rescue,dayKey,show]);
 useEffect(()=>{askFire=today=>show('fire',today,'done');return()=>{askFire=null;};},[show]);
 const close=useCallback(()=>setMode(null),[]);
 const go=useCallback(()=>{
  setMode(null);
  if(nav?.isReady())(nav as unknown as {navigate:(name:'Main',params:{screen:'Today'})=>void}).navigate('Main',{screen:'Today'});
 },[nav]);
 return {mode,close,go};
}

export function StreakRescueModal({mode,onClose,onGo}:{mode:RescueMode;onClose:()=>void;onGo:()=>void}){
 return <Modal supportedOrientations={['portrait','landscape']} visible animationType={Platform.OS==='web'?'none':'fade'} onRequestClose={onClose} statusBarTranslucent>
  <StreakRescueScreen key={mode} mode={mode} onClose={onClose} onGo={onGo}/>
 </Modal>;
}
