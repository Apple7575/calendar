import React,{useMemo,useRef} from 'react';
import {Animated,PanResponder,Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import {BlurView} from 'expo-blur';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {LongProgram} from '../../../lib/longRadio';
import {RadioCover} from '../RadioCovers';
import {coverOf} from '../radioPodcast';
import {Icon} from '../ui';
import {pillLabel,playerClock,shouldCloseMini} from './radioPodcastModel';

/** 미니 둘째 줄: "프로그램 · 2분 남음" (불러오는 중이면 그 말). */
export function miniLine(program:LongProgram,programName:string,index:number,loading:boolean){
 if(loading)return `${programName} · 불러오는 중`;
 const c=playerClock(program,index);
 return `${programName} · ${pillLabel({state:'listening',remainingSec:c.remainingSec,totalSec:c.totalSec})}`;
}

/** 왼쪽으로 80px 넘게 또는 빠르게 밀면 닫기(재생 멈춤). 그만큼 안 밀면 제자리로. */
export function useMiniSwipe(onClose:()=>void){
 const x=useRef(new Animated.Value(0)).current,close=useRef(onClose);close.current=onClose;
 const pan=useMemo(()=>PanResponder.create({
  onMoveShouldSetPanResponder:(_e,g)=>Math.abs(g.dx)>8&&Math.abs(g.dx)>Math.abs(g.dy),
  onPanResponderMove:(_e,g)=>x.setValue(Math.min(0,g.dx)),
  onPanResponderRelease:(_e,g)=>{if(shouldCloseMini(g.dx,g.vx)){x.setValue(0);close.current()}else Animated.spring(x,{toValue:0,useNativeDriver:true}).start()},
  onPanResponderTerminate:()=>Animated.spring(x,{toValue:0,useNativeDriver:true}).start(),
 }),[x]);
 return {x,handlers:pan.panHandlers};
}

/** 10. 미니 플레이어: 아래에 떠 있는 둥근 글래스 알약. 작은 아트 / 제목 / "프로그램 · 남은 분" / ▶❚❚. 누르면 전체 플레이어, 왼쪽으로 밀면 닫기. */
export function MiniPlayer({program,programName,index,playing,loading,busy,canStart,onOpen,onToggle,onClose}:{program:LongProgram;programName:string;index:number;playing:boolean;loading:boolean;busy:boolean;canStart:boolean;onOpen:()=>void;onToggle:()=>void;onClose:()=>void}){
 const {x,handlers}=useMiniSwipe(onClose),off=busy||!playing&&!canStart;
 return <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={s.dock}>
  <Animated.View testID="mini-player" {...handlers} style={[s.pill,{transform:[{translateX:x}]}]}>
   {Platform.OS==='web'?null:<BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill}/>}
   <View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:Platform.OS==='web'?'rgba(40,40,46,0.92)':'rgba(40,40,46,0.55)'}]}/>
   <Pressable accessibilityRole="button" accessibilityLabel="전체 플레이어 열기" accessibilityHint="왼쪽으로 밀면 닫혀요"
    accessibilityActions={[{name:'close',label:'미니 플레이어 닫기'}]} onAccessibilityAction={e=>{if(e.nativeEvent.actionName==='close')onClose()}}
    onPress={onOpen} style={s.open}>
    <RadioCover id={coverOf(program)} label={program.title} size="small"/>
    <View style={s.text}>
     <Text numberOfLines={1} style={s.title}>{program.title}</Text>
     <Text numberOfLines={1} style={s.sub}>{miniLine(program,programName,index,loading)}</Text>
    </View>
   </Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={playing?'미니 일시정지':'미니 이어 듣기'} accessibilityState={{disabled:off}} disabled={off} onPress={onToggle} style={[s.pp,{opacity:off?.4:1}]}>
    <Icon name={playing?'pause':'play'} size={24} color="#FFFFFF"/>
   </Pressable>
  </Animated.View>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 dock:{paddingBottom:8},
 pill:{height:58,borderRadius:29,overflow:'hidden',flexDirection:'row',alignItems:'center',paddingLeft:8,paddingRight:6,gap:6,
  borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.14)',shadowColor:'#000',shadowOpacity:.45,shadowRadius:14,shadowOffset:{width:0,height:6}},
 open:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:10,minHeight:52},text:{flex:1,minWidth:0,gap:1},
 title:{color:'#FFFFFF',fontSize:14,fontWeight:'700'},sub:{color:'rgba(235,235,245,0.6)',fontSize:12},
 pp:{width:48,height:48,alignItems:'center',justifyContent:'center'},
});
