// 떠 있는 글래스 탭 막대(11/15, 결정함 1-B, 애플 팟캐스트처럼). 화면 양옆 12px 안쪽에 뜬 둥근 캡슐이고,
// 고른 탭 뒤에 밝은 알약을 깐다. 아래로 스크롤하면 고른 탭 아이콘 동그라미 하나로 접히고,
// 긴 라디오가 소리 나는 중이면 비는 오른쪽 자리에 같은 높이의 미니 플레이어가 나온다(누르면 전체 플레이어).
import React,{useEffect,useRef,useSyncExternalStore} from 'react';
import {Animated,Easing,Platform,Pressable,StyleSheet,Text,useWindowDimensions,View,type LayoutChangeEvent} from 'react-native';
import {BlurView} from 'expo-blur';
import {Ionicons} from '@expo/vector-icons';
import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useReducedMotion} from '../features/routine/motion';
import {TabBarScroll,useTabBarCollapsed} from './tabBarScroll';
import {longRadioState,pauseLongRadio,resumeLongRadio,subscribeLongRadio} from '../lib/longRadioPlayer';
import {radioNowPlaying} from '../features/routine/radio/radioSession';
import {RadioCover} from '../features/routine/RadioCovers';
import {coverOf} from '../features/routine/radioPodcast';
import {miniLine} from '../features/routine/radio/MiniPlayer';
import {useStartLoading} from '../features/routine/radio/radioLoading';
import {useRoutine} from '../features/routine/RoutineProvider';
import {radioCanStart} from '../lib/commuteRadio';

export const GLASS_BAR={side:12,height:62,radius:31,pill:26,gap:8,fill:'rgba(36,36,40,0.58)',fillWeb:'rgba(36,36,40,0.92)',border:'rgba(255,255,255,0.14)',pillFill:'rgba(255,255,255,0.14)',idle:'rgba(255,255,255,0.78)'} as const;
/** 홈 인디케이터 바로 위. 인디케이터가 없는 기기는 12px 띄운다. */
export const glassBarBottom=(insetBottom:number)=>Math.max(insetBottom-8,12);
export type GlassTabItem={label:string;icon:keyof typeof Ionicons.glyphMap;active:keyof typeof Ionicons.glyphMap};

function Glass({web}:{web:boolean}){
 return <>{web?null:<BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill}/>}<View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:web?GLASS_BAR.fillWeb:GLASS_BAR.fill}]}/></>;
}

const useLongRadio=()=>useSyncExternalStore(subscribeLongRadio,longRadioState,longRadioState);

/** 접힌 막대 오른쪽의 작은 라디오 알약. 소리 나는(또는 멈춘) 회차가 없으면 아무것도 그리지 않는다. */
function TabRadioMini({progress,collapsed,onOpen}:{progress:Animated.Value;collapsed:boolean;onOpen:()=>void}){
 const radio=useLongRadio(),{data}=useRoutine(),now=radio.status==='idle'?null:radioNowPlaying(radio),startLoading=useStartLoading(radio);
 if(!now)return null;
 const playing=radio.status==='playing',canStart=radioCanStart(data),off=!playing&&!canStart,web=Platform.OS==='web';
 return <Animated.View testID="tabbar-radio-mini" pointerEvents={collapsed?'box-none':'none'} accessibilityElementsHidden={!collapsed} importantForAccessibility={collapsed?'auto':'no-hide-descendants'}
  style={[s.mini,{opacity:progress,transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[30,0]})}]}]}>
  <View style={s.clip}><Glass web={web}/></View>
  <Pressable accessibilityRole="button" accessibilityLabel="전체 플레이어 열기" onPress={onOpen} style={s.miniOpen}>
   <RadioCover id={coverOf(now.program)} label={now.program.title} size="small"/>
   <View style={s.miniText}>
    <Text numberOfLines={1} style={s.miniTitle}>{now.program.title}</Text>
    <Text numberOfLines={1} style={s.miniSub}>{miniLine(now.program,now.programName,radio.index,startLoading)}</Text>
   </View>
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={playing?'미니 일시정지':'미니 이어 듣기'} accessibilityState={{disabled:off}} disabled={off}
   onPress={()=>{void (playing?pauseLongRadio():resumeLongRadio())}} style={[s.miniPP,{opacity:off?.4:1}]}>
   <Ionicons name={playing?'pause':'play'} size={22} color="#FFFFFF"/>
  </Pressable>
 </Animated.View>;
}

export function GlassTabBar({state,navigation,items,tint,onPressTab,onLongPressTab,onLayout}:Pick<BottomTabBarProps,'state'|'navigation'>&{
 items:Record<string,GlassTabItem>;tint:(route:string,selected:boolean)=>string;
 onPressTab:(index:number)=>void;onLongPressTab:(index:number)=>void;onLayout:(e:LayoutChangeEvent)=>void;
}){
 const insets=useSafeAreaInsets(),reduced=useReducedMotion(),{width}=useWindowDimensions(),store=React.useContext(TabBarScroll),collapsed=useTabBarCollapsed();
 const full=Math.max(width-GLASS_BAR.side*2,GLASS_BAR.height),progress=useRef(new Animated.Value(collapsed?1:0)).current,web=Platform.OS==='web';
 // 다른 탭으로 넘어가면 펼친 채로 시작한다.
 useEffect(()=>{store?.expand()},[state.index,store]);
 useEffect(()=>{
  if(reduced){progress.setValue(collapsed?1:0);return}
  const run=Animated.timing(progress,{toValue:collapsed?1:0,duration:320,easing:Easing.bezier(.2,.8,.2,1),useNativeDriver:false});
  run.start();return()=>run.stop();
 },[collapsed,reduced,progress]);
 const current=state.routes[state.index],currentItem=items[current.name];
 const rowOpacity=progress.interpolate({inputRange:[0,.5],outputRange:[1,0],extrapolate:'clamp'}),dotOpacity=progress.interpolate({inputRange:[.5,1],outputRange:[0,1],extrapolate:'clamp'});
 return <View testID="glass-tabbar" pointerEvents="box-none" onLayout={e=>{store?.setHeight(e.nativeEvent.layout.height);onLayout(e)}} style={[s.dock,{paddingBottom:glassBarBottom(insets.bottom)}]}>
  <View pointerEvents="box-none" style={s.lane}>
   <Animated.View style={[s.capsule,{width:progress.interpolate({inputRange:[0,1],outputRange:[full,GLASS_BAR.height]})}]}>
    <View style={s.clip}>
     <Glass web={web}/>
     <Animated.View accessibilityRole="tablist" pointerEvents={collapsed?'none':'auto'} accessibilityElementsHidden={collapsed} importantForAccessibility={collapsed?'no-hide-descendants':'auto'} style={[s.row,{width:full,opacity:rowOpacity}]}>
      {state.routes.map((route,i)=>{const selected=i===state.index,item=items[route.name],color=tint(route.name,selected);
       return <Pressable testID={`tab-${route.name}`} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{selected}} aria-selected={selected} key={route.key} onPress={()=>onPressTab(i)} onLongPress={()=>onLongPressTab(i)}
        style={({pressed})=>[s.tab,selected?{backgroundColor:GLASS_BAR.pillFill}:null,{opacity:pressed?0.7:1,transform:[{scale:pressed&&!reduced?0.96:1}]}]}>
        <Ionicons name={selected?item.active:item.icon} color={color} size={22}/>
        <Text numberOfLines={1} style={[s.label,{color,fontWeight:selected?'800':'500'}]}>{item.label}</Text>
       </Pressable>})}
     </Animated.View>
     <Animated.View pointerEvents={collapsed?'auto':'none'} accessibilityElementsHidden={!collapsed} importantForAccessibility={collapsed?'auto':'no-hide-descendants'} style={[s.dot,{opacity:dotOpacity}]}>
      <Pressable testID="tabbar-expand" accessibilityRole="button" accessibilityLabel={`${currentItem.label} · 탭 막대 펼치기`} onPress={()=>{store?.expand();onPressTab(state.index)}} style={s.dotPill}>
       <Ionicons name={currentItem.active} color={tint(current.name,true)} size={23}/>
      </Pressable>
     </Animated.View>
    </View>
   </Animated.View>
   <TabRadioMini progress={progress} collapsed={collapsed} onOpen={()=>navigation.navigate('LongRadio')}/>
  </View>
 </View>;
}

const s=StyleSheet.create({
 dock:{position:'absolute',left:0,right:0,bottom:0,paddingTop:GLASS_BAR.gap,paddingHorizontal:GLASS_BAR.side},
 lane:{height:GLASS_BAR.height,flexDirection:'row'},
 capsule:{height:GLASS_BAR.height,borderRadius:GLASS_BAR.radius,shadowColor:'#000',shadowOpacity:.35,shadowRadius:16,shadowOffset:{width:0,height:8},elevation:8},
 clip:{...StyleSheet.absoluteFillObject,borderRadius:GLASS_BAR.radius,overflow:'hidden',borderWidth:1,borderColor:GLASS_BAR.border},
 row:{height:GLASS_BAR.height,flexDirection:'row',alignItems:'center',paddingHorizontal:5},
 tab:{flex:1,minWidth:0,minHeight:52,height:52,borderRadius:GLASS_BAR.pill,alignItems:'center',justifyContent:'center',gap:2},
 label:{fontSize:11},
 dot:{position:'absolute',left:0,top:0,width:GLASS_BAR.height,height:GLASS_BAR.height,alignItems:'center',justifyContent:'center'},
 dotPill:{width:52,height:52,borderRadius:GLASS_BAR.pill,backgroundColor:GLASS_BAR.pillFill,alignItems:'center',justifyContent:'center'},
 mini:{position:'absolute',left:GLASS_BAR.height+GLASS_BAR.gap,right:0,top:0,height:GLASS_BAR.height,borderRadius:GLASS_BAR.radius,flexDirection:'row',alignItems:'center',paddingLeft:9,paddingRight:6,gap:6,
  shadowColor:'#000',shadowOpacity:.35,shadowRadius:16,shadowOffset:{width:0,height:8},elevation:8},
 miniOpen:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:10,minHeight:52},
 miniText:{flex:1,minWidth:0,gap:1},miniTitle:{color:'#FFFFFF',fontSize:13,fontWeight:'700'},miniSub:{color:'rgba(235,235,245,0.6)',fontSize:11},
 miniPP:{width:46,height:46,alignItems:'center',justifyContent:'center'},
});
