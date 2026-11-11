import React from 'react';
import {Text,View,type LayoutChangeEvent} from 'react-native';
import type {LongSentence} from '../../lib/longRadio';
import {useTheme} from '../../theme/ThemeContext';
import {Action} from './ui';

/** Selecting text must never seek. Transport actions have their own touch targets. */
export function LongRadioTranscriptRow({sentence,index,current,canSeek,onSeek,onCapture,showKo,showReading,onExplore,onLayout,unit='문장'}:{sentence:LongSentence;index:number;current:boolean;canSeek:boolean;onSeek:()=>void;onCapture:()=>void;showKo:boolean;showReading:boolean;onExplore?:()=>void;onLayout?:(e:LayoutChangeEvent)=>void;unit?:string}){
 const {colors:c}=useTheme();
 return <View onLayout={onLayout} onTouchStart={onExplore} style={{padding:12,gap:8,borderRadius:12,borderLeftWidth:3,borderLeftColor:current?c.primary:'transparent',backgroundColor:current?c.primarySoft:c.card}}>
  <Text style={{color:c.textMuted,fontSize:14,lineHeight:21}}>{index+1}{current?` · 지금 듣는 ${unit}`:''}</Text>
  <Text selectable style={{color:c.text,fontSize:20,lineHeight:32,fontWeight:current?'700':'400'}}>{sentence.ja}</Text>
  {showReading&&sentence.reading?<Text selectable style={{color:c.textMuted,fontSize:15,lineHeight:23}}>{sentence.reading}</Text>:null}
  {showKo&&current&&sentence.ko?<Text selectable style={{color:c.text,fontSize:17,lineHeight:26}}>{sentence.ko}</Text>:null}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>
   <View style={{flexGrow:1,flexBasis:130}}><Action compact secondary label="여기서 듣기" accessibilityLabel={`${index+1}번째 ${unit}부터 듣기`} disabled={!canSeek} onPress={onSeek}/></View>
   <View style={{flexGrow:1,flexBasis:130}}><Action compact secondary label="단어 저장" accessibilityLabel={`${index+1}번째 ${unit}에서 단어 담기`} onPress={onCapture}/></View>
  </View>
 </View>;
}
