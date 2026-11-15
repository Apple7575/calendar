import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useTheme} from '../../../theme/ThemeContext';
import {LinearGradient} from 'expo-linear-gradient';
import {GlassFill,measureAnchor,type Anchor} from '../radio/GlassPopover';
import {GlassButton} from '../radio/GlassButton';
import {mixHex} from '../radio/ArtBackdrop';
import {coverTint} from '../RadioCovers';
import {RadioCover} from '../RadioCovers';
import {Icon} from '../ui';
import {SPEAKING_ACCENT,SPEAKING_ON_ACCENT} from './speakingTheme';

type IconName=React.ComponentProps<typeof Icon>['name'];

/** 알약 버튼: white(흰 알약·검은 글자) · soft(옅은 유리·포인트색 글자) · accent(포인트색). 시각 높이 32, 눌리는 영역 44. */
export function SpeakPill({text,label,icon,onPress,tone='soft',disabled=false,big=false}:{text:string;label?:string;icon?:IconName;onPress:()=>void;tone?:'white'|'soft'|'accent';disabled?:boolean;big?:boolean}){
 const bg=tone==='white'?'#FFFFFF':tone==='accent'?SPEAKING_ACCENT:'rgba(255,255,255,0.14)',fg=tone==='white'?'#111111':tone==='accent'?SPEAKING_ON_ACCENT:SPEAKING_ACCENT;
 const h=big?48:32,slop=Math.max(0,(44-h)/2);
 return <Pressable accessibilityRole="button" accessibilityLabel={label??text} accessibilityState={{disabled}} disabled={disabled} onPress={disabled?undefined:onPress} hitSlop={{top:slop,bottom:slop,left:6,right:6}}
  style={({pressed})=>[s.pill,{height:h,paddingHorizontal:big?20:13,backgroundColor:bg,opacity:disabled?.45:pressed?.75:1},big?s.pillBig:null]}>
  {icon?<Icon name={icon} size={big?19:14} color={fg}/>:null}
  <Text numberOfLines={1} style={{color:fg,fontSize:big?16:13,fontWeight:'700'}}>{text}</Text>
 </Pressable>;
}

/** 큰 제목 아래 작은 머리글. 누를 수 있으면 "›". */
export function SectionHead({title,count,onPress,label}:{title:string;count?:string;onPress?:()=>void;label?:string}){
 const {colors:c}=useTheme();
 const inner=<View style={s.headRow}><Text accessibilityRole="header" style={[s.head,{color:c.text}]}>{title}</Text>{count?<Text style={[s.headCount,{color:c.textMuted}]}>{count}</Text>:null}{onPress?<Icon name="chevron-forward" size={20} color={c.textMuted}/>:null}</View>;
 return onPress?<Pressable accessibilityRole="button" accessibilityLabel={label??title} onPress={onPress} style={({pressed})=>({minHeight:44,justifyContent:'center',opacity:pressed?.6:1})}>{inner}</Pressable>:<View style={{minHeight:44,justifyContent:'center'}}>{inner}</View>;
}

/** 라디오 회차 줄 모양: 작은 회색 머리글 / 굵은 질문 3줄 / 작은 설명 / 알약, 오른쪽 작은 표지(와 ›). 줄을 누르면 onOpen. */
export function QuestionLine({meta,title,desc,cover,onOpen,openLabel,pill,chevron=false,divider=true,testID}:{meta:string;title:string;desc?:string;cover?:string;onOpen?:()=>void;openLabel?:string;pill?:React.ReactNode;chevron?:boolean;divider?:boolean;testID?:string}){
 const {colors:c}=useTheme();
 const body=<>
  <View style={s.lineText}>
   <Text numberOfLines={1} style={[s.meta,{color:c.textMuted}]}>{meta}</Text>
   <Text numberOfLines={3} lineBreakStrategyIOS="hangul-word" style={[s.lineTitle,{color:c.text}]}>{title}</Text>
   {desc?<Text numberOfLines={2} style={[s.desc,{color:c.textMuted}]}>{desc}</Text>:null}
   {pill?<View style={{marginTop:8,alignSelf:'flex-start'}}>{pill}</View>:null}
  </View>
  {cover||chevron?<View style={s.lineRight}>{cover?<RadioCover id={cover} label={title} size="mini"/>:null}{chevron?<Icon name="chevron-forward" size={18} color={c.textMuted}/>:null}</View>:null}
 </>;
 const style=[s.line,divider?{borderBottomWidth:StyleSheet.hairlineWidth,borderColor:c.border}:null];
 return onOpen?<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={openLabel??title} onPress={onOpen} style={({pressed})=>[...style,{opacity:pressed?.8:1}]}>{body}</Pressable>:<View testID={testID} style={style}>{body}</View>;
}

/** 떠 있는 글래스 카드(이어서 · 다시 답할 질문 · 코치가 짚어 준 것). */
export function GlassCard({children,style}:{children:React.ReactNode;style?:object}){
 return <View style={[s.glass,style]}><GlassFill radius={18}/>{children}</View>;
}

/** 질문·회차 머리: 표지 대표색 → 검정 그라데이션, 글래스 ‹ ⋯. 아래 내용(children)은 그 위에. */
export function TintHero({cover,onBack,onMore,moreLabel='메뉴',children}:{cover:string;onBack:()=>void;onMore?:(a:Anchor)=>void;moreLabel?:string;children:React.ReactNode}){
 const ref=React.useRef<View>(null),tint=coverTint(cover);
 return <View style={s.bleed}><LinearGradient colors={[tint,mixHex(tint,'#000000',.6),'#000000']} locations={[0,.8,1]} style={s.hero}>
  <View style={s.heroTop}><GlassButton dark icon="chevron-back" label="뒤로" onPress={onBack}/>{onMore?<View ref={ref} collapsable={false}><GlassButton dark icon="ellipsis-horizontal" label={moreLabel} onPress={()=>measureAnchor(ref,onMore)}/></View>:null}</View>
  {children}
 </LinearGradient></View>;
}

const s=StyleSheet.create({
 bleed:{marginHorizontal:-16},hero:{paddingHorizontal:16,paddingBottom:18,gap:8},heroTop:{flexDirection:'row',justifyContent:'space-between',paddingTop:4,marginBottom:6},
 pill:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,borderRadius:999,alignSelf:'flex-start'},pillBig:{alignSelf:'stretch'},
 headRow:{flexDirection:'row',alignItems:'center',gap:6},head:{fontSize:22,fontWeight:'700'},headCount:{fontSize:15,fontWeight:'600'},
 line:{flexDirection:'row',alignItems:'flex-start',gap:14,paddingVertical:14},lineText:{flex:1,minWidth:0,gap:3},lineRight:{alignItems:'flex-end',gap:6,flexDirection:'row'},
 meta:{fontSize:12,fontWeight:'600'},lineTitle:{fontSize:16,lineHeight:22,fontWeight:'700'},desc:{fontSize:13},
 glass:{borderRadius:18,padding:14,overflow:'hidden',borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.14)'},
});
