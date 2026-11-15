import React from 'react';
import {Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import {BlurView} from 'expo-blur';
import {useTheme} from '../../../theme/ThemeContext';
import {Icon} from '../ui';

type IconName=React.ComponentProps<typeof Icon>['name'];
export type GlassButtonProps={label:string;onPress:()=>void;icon?:IconName;/** 알약(글자 있는) 모양 */pill?:boolean;text?:string;size?:number;disabled?:boolean;/** 어두운 배경(전체 플레이어) 위: 테마와 상관없이 어두운 유리 */dark?:boolean};

/** 떠 있는 유리 버튼: 지름(또는 높이) 44 이상. 웹은 BlurView 대신 반투명 배경. */
export function GlassButton({label,onPress,icon,pill=false,text,size=44,disabled=false,dark=false}:GlassButtonProps){
 const theme=useTheme(),c=theme.colors,isDark=dark||theme.isDark,box=Math.max(size,44),web=Platform.OS==='web';
 const fg=isDark?'#FFFFFF':c.text,tint=isDark?'rgba(30,30,34,0.45)':'rgba(255,255,255,0.55)';
 const shape=pill?{minWidth:box,height:box,paddingHorizontal:16,borderRadius:box/2}:{width:box,height:box,borderRadius:box/2};
 const inner=<View style={[s.inner,pill&&s.row]}>
  {icon?<Icon name={icon} size={pill?18:22} color={fg}/>:null}
  {pill&&text?<Text style={[s.text,{color:fg}]}>{text}</Text>:null}
 </View>;
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={disabled?undefined:onPress}
  style={({pressed})=>[s.base,shape,{minWidth:box,minHeight:box,borderColor:isDark?'rgba(255,255,255,0.22)':'rgba(0,0,0,0.12)',opacity:disabled?.4:pressed?.7:1}]}>
  {web?<View style={[StyleSheet.absoluteFill,{backgroundColor:tint}]}/>:<BlurView intensity={40} tint={isDark?'dark':'light'} style={StyleSheet.absoluteFill}/>}
  {inner}
 </Pressable>;
}
const s=StyleSheet.create({
 base:{overflow:'hidden',alignItems:'center',justifyContent:'center',borderWidth:StyleSheet.hairlineWidth*2},
 inner:{alignItems:'center',justifyContent:'center'},row:{flexDirection:'row',gap:6},
 text:{fontSize:14,fontWeight:'700'},
});
