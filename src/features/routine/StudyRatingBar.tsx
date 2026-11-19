import { BlurView } from 'expo-blur';
import React,{useEffect,useRef,useState} from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Grade,Rating } from 'ts-fsrs';
import { useTheme } from '../../theme/ThemeContext';
import { Icon } from './ui';
import { StdButton } from './std';

/** pill(11/19 디자인 기준 B2): 정답 보기·채점 버튼 바로 위에 떠 있는 유리 칩 한 줄("12/20장 · +5분까지 3장"). */
export function StudyRatingBar({revealed,busy,onReveal,onAnswer,interval,reward,revealLabel='정답 보기',pill}:{revealed:boolean;busy:boolean;onReveal:()=>void;onAnswer:(grade:Grade)=>void;interval:(grade:Grade)=>string;reward?:(grade:Grade)=>number;revealLabel?:string;pill?:string}) {
  const {colors:c,isDark}=useTheme(),insets=useSafeAreaInsets();const [opaque,setOpaque]=useState(false);
  // 11/14 대표님: 누르는 순간 다음 카드로. 손가락이 닿을 때 채점하고, 그 손을 뗄 때의 onPress는 건너뛴다.
  // VoiceOver처럼 닿는 신호 없이 onPress만 오는 경우는 그대로 채점한다.
  const pressedIn=useRef(false);useEffect(()=>{pressedIn.current=false},[revealed]);
  useEffect(()=>{let live=true;if(Platform.OS==='ios')void AccessibilityInfo.isReduceTransparencyEnabled().then(value=>{if(live)setOpaque(value)}).catch(()=>{});
    const listener=AccessibilityInfo.addEventListener('reduceTransparencyChanged',setOpaque);return()=>{live=false;listener.remove()};},[]);
  const chip=pill?<View testID="study-session-pill" style={{alignSelf:'center',marginBottom:10,borderRadius:999,overflow:'hidden',borderWidth:1,borderColor:isDark?'rgba(255,255,255,0.12)':'rgba(0,0,0,0.08)'}}>
    <BlurView intensity={opaque?100:24} tint={isDark?'systemUltraThinMaterialDark':'systemUltraThinMaterialLight'} style={{flexDirection:'row',alignItems:'center',gap:6,height:36,paddingHorizontal:14,backgroundColor:opaque?c.card:isDark?'rgba(30,30,30,0.72)':'rgba(255,255,255,0.72)'}}>
      <Icon name="time-outline" size={16} color={c.textMuted}/><Text style={{color:c.text,fontSize:13,lineHeight:19,fontWeight:'600'}}>{pill}</Text>
    </BlurView>
  </View>:null;
  if(!revealed)return <View style={{marginBottom:Math.max(insets.bottom,12)}}>{chip}<StdButton label={revealLabel} accessibilityLabel={revealLabel} disabled={busy} onPress={onReveal}/></View>;
  return <View style={{marginBottom:Math.max(insets.bottom,12)}}>{chip}<View style={{borderRadius:26,shadowColor:c.shadow,shadowOpacity:0.1,shadowRadius:18,shadowOffset:{width:0,height:5}}}>
    <BlurView intensity={opaque?100:18} tint={isDark?'systemUltraThinMaterialDark':'systemUltraThinMaterialLight'} style={{borderRadius:26,overflow:'hidden',padding:6,borderWidth:1,borderColor:isDark?'rgba(255,255,255,0.22)':'rgba(255,255,255,0.75)',backgroundColor:opaque?c.card:isDark?'rgba(20,25,34,0.16)':'rgba(255,255,255,0.12)'}}>
      <View style={{flexDirection:'row',gap:4}}>{([[Rating.Again,'다시'],[Rating.Hard,'어려움'],[Rating.Good,'좋음'],[Rating.Easy,'쉬움']]as const).map(([grade,label])=><Pressable key={grade} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:busy}} disabled={busy} onPressIn={()=>{pressedIn.current=true;onAnswer(grade)}} onPress={()=>{if(pressedIn.current){pressedIn.current=false;return;}onAnswer(grade)}}
        style={({pressed})=>({flex:1,minHeight:66,borderRadius:20,alignItems:'center',justifyContent:'center',gap:5,opacity:busy?0.45:1,backgroundColor:pressed?c.primarySoft:isDark?'rgba(255,255,255,0.045)':'rgba(255,255,255,0.2)'})}>
        <Text style={{color:c.text,fontSize:15,fontWeight:'700'}}>{label}</Text><Text style={{color:c.textMuted,fontSize:12}}>{interval(grade)}</Text>{reward?.(grade)?<Text testID={`grade-reward-${grade}`} style={{color:c.primary,fontSize:12,fontWeight:'700'}}>+{reward(grade)}초</Text>:null}
      </Pressable>)}</View>
    </BlurView>
  </View></View>;
}
