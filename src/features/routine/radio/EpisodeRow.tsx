import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import type {LongProgram} from '../../../lib/longRadio';
import {useTheme} from '../../../theme/ThemeContext';
import {RadioCover} from '../RadioCovers';
import {coverOf} from '../radioPodcast';
import {ProgressPill} from './ProgressPill';
import {pillLabel,type EpisodeProgress} from './radioPodcastModel';

/** 작은 회색 머리글: "N2-01 · 30문장" (링크 라디오는 "링크 · 12문장"). */
export const episodeRowTag=(p:LongProgram)=>`${p.link?'링크':p.id.toUpperCase()} · ${p.sentences.length}${p.unit??'문장'}`;

/** 알약 접근성 이름: "제목 듣기" / "제목 이어 듣기" / "제목 일시정지". */
export const pillA11y=(p:LongProgram,progress:EpisodeProgress,playing:boolean)=>playing?`${p.title} 일시정지`:progress.state==='listening'?`${p.title} 이어 듣기`:`${p.title} 듣기`;

/** 에피소드 목록 한 줄: 줄을 누르면 회차 상세, 알약을 누르면 바로 재생(듣던 중이면 이어서, 재생 중이면 멈춤). */
export function EpisodeRow({program,progress,playing=false,onOpen,onPlay,divider=true}:{program:LongProgram;progress:EpisodeProgress;/** 이 회차가 지금 소리 나는 중 */playing?:boolean;onOpen:()=>void;onPlay:()=>void;divider?:boolean}){
 const {colors:c}=useTheme();
 return <Pressable accessibilityRole="button" accessibilityLabel={`${program.title} 회차 상세`} onPress={onOpen} style={({pressed})=>[s.row,divider?{borderBottomWidth:StyleSheet.hairlineWidth,borderColor:c.border}:null,{opacity:pressed?.8:1}]}>
  <View style={s.text}>
   <Text numberOfLines={1} style={[s.tag,{color:c.textMuted}]}>{episodeRowTag(program)}</Text>
   <Text numberOfLines={3} lineBreakStrategyIOS="hangul-word" style={[s.title,{color:c.text}]}>{program.title}</Text>
   {program.subtitle?<Text numberOfLines={1} style={[s.sub,{color:c.textMuted}]}>{program.subtitle}</Text>:null}
   <View style={s.pill}><ProgressPill size="small" state={progress.state} progress={progress.fraction} playing={playing} label={pillLabel(progress)} accessibilityLabel={pillA11y(program,progress,playing)} onPress={onPlay}/></View>
  </View>
  <RadioCover id={coverOf(program)} label={program.title} size="thumb"/>
 </Pressable>;
}
const s=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'flex-start',gap:14,paddingVertical:16},
 text:{flex:1,minWidth:0,gap:4},tag:{fontSize:12,fontWeight:'600'},title:{fontSize:17,lineHeight:23,fontWeight:'700'},sub:{fontSize:13},pill:{marginTop:8},
});
