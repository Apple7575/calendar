import React,{useRef} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import type {LongProgram} from '../../../lib/longRadio';
import {useTheme} from '../../../theme/ThemeContext';
import {RadioCover} from '../RadioCovers';
import {coverOf} from '../radioPodcast';
import {ProgressPill} from './ProgressPill';
import {Icon} from '../ui';
import {measureAnchor,type Anchor} from './GlassPopover';
import {pillLabel,type EpisodeProgress} from './radioPodcastModel';

/** 작은 회색 머리글: "N2-01 · 30문장" (링크 라디오는 "링크 · 12문장"). */
export const episodeRowTag=(p:LongProgram)=>`${p.link?'링크':p.id.toUpperCase()} · ${p.sentences.length}${p.unit??'문장'}`;

/** 알약 접근성 이름: "제목 듣기" / "제목 이어 듣기" / "제목 일시정지". */
export const pillA11y=(p:LongProgram,progress:EpisodeProgress,playing:boolean)=>playing?`${p.title} 일시정지`:progress.state==='listening'?`${p.title} 이어 듣기`:`${p.title} 듣기`;

/** ⋯ 버튼(회차 메뉴). 누른 자리를 재서 넘긴다. 눌리는 영역 44. */
export function MoreDots({label,onMore,color}:{label:string;onMore:(a:Anchor)=>void;color:string}){
 const ref=useRef<View>(null);
 return <View ref={ref} collapsable={false}><Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={4} onPress={()=>measureAnchor(ref,onMore)} style={s.more}><Icon name="ellipsis-horizontal" size={18} color={color}/></Pressable></View>;
}
/** 알약·⋯가 든 줄/카드의 VoiceOver 동작: 재생, 메뉴. */
export function rowA11yActions(playLabel:string,onPlay:()=>void,onMenu?:()=>void){
 return {accessibilityActions:[{name:'play',label:playLabel},...(onMenu?[{name:'menu',label:'회차 메뉴'}]:[])],
  onAccessibilityAction:(e:{nativeEvent:{actionName:string}})=>{if(e.nativeEvent.actionName==='play')onPlay();else if(e.nativeEvent.actionName==='menu')onMenu?.()}};
}

/** 에피소드 목록 한 줄: 줄을 누르면 회차 상세, 알약을 누르면 바로 재생(듣던 중이면 이어서, 재생 중이면 멈춤). */
export function EpisodeRow({program,progress,playing=false,onOpen,onPlay,onMore,disabled=false,divider=true}:{program:LongProgram;progress:EpisodeProgress;/** 이 회차가 지금 소리 나는 중 */playing?:boolean;onOpen:()=>void;onPlay:()=>void;/** ⋯ 회차 메뉴 */onMore?:(a:Anchor)=>void;/** 지금은 들을 수 없음 */disabled?:boolean;divider?:boolean}){
 const {colors:c}=useTheme();
 const playLabel=pillA11y(program,progress,playing);
 return <Pressable accessibilityRole="button" accessibilityLabel={`${program.title} 회차 상세`} {...rowA11yActions(playLabel,onPlay,onMore?()=>onMore(null):undefined)} onPress={onOpen} style={({pressed})=>[s.row,divider?{borderBottomWidth:StyleSheet.hairlineWidth,borderColor:c.border}:null,{opacity:pressed?.8:1}]}>
  <View style={s.text}>
   <Text numberOfLines={1} style={[s.tag,{color:c.textMuted}]}>{episodeRowTag(program)}</Text>
   <Text numberOfLines={3} lineBreakStrategyIOS="hangul-word" style={[s.title,{color:c.text}]}>{program.title}</Text>
   {program.subtitle?<Text numberOfLines={1} style={[s.sub,{color:c.textMuted}]}>{program.subtitle}</Text>:null}
   <View style={s.pill}><ProgressPill size="small" state={progress.state} progress={progress.fraction} playing={playing} label={pillLabel(progress)} accessibilityLabel={playLabel} disabled={disabled} onPress={onPlay}/></View>
  </View>
  <View style={s.right}><RadioCover id={coverOf(program)} label={program.title} size="thumb"/>{onMore?<MoreDots label={`${program.title} 메뉴`} onMore={onMore} color={c.textMuted}/>:null}</View>
 </Pressable>;
}
const s=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'flex-start',gap:14,paddingVertical:16},
 text:{flex:1,minWidth:0,gap:4},tag:{fontSize:12,fontWeight:'600'},title:{fontSize:17,lineHeight:23,fontWeight:'700'},sub:{fontSize:13},pill:{marginTop:8},right:{alignItems:'flex-end',gap:6},more:{width:44,height:44,alignItems:'center',justifyContent:'center'},
});
