import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import type {LongProgram} from '../../lib/longRadio';
import {useTheme} from '../../theme/ThemeContext';
import {CloseControl} from './CloseControl';
import {Icon} from './ui';

export function RadioIconButton({label,icon,onPress,disabled=false,primary=false,size=48}:{label:string;icon:React.ComponentProps<typeof Icon>['name'];onPress:()=>void;disabled?:boolean;primary?:boolean;size?:number}){
 const {colors:c,isDark}=useTheme();
 // Same round, filled footprint as the neighbouring radio buttons; the shared CloseControl keeps its own touch/a11y.
 if(icon==='close')return <View style={[s.icon,{width:size,height:size,borderRadius:size/2,backgroundColor:c.primarySoft,opacity:disabled?0.4:1}]}><CloseControl onPress={onPress} accessibilityLabel={label} disabled={disabled} color={c.text}/></View>;
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[s.icon,{width:size,minHeight:size,borderRadius:size/2,backgroundColor:primary?c.primary:c.primarySoft,opacity:disabled?0.4:1}]}>
  <Icon name={icon} size={primary?30:23} color={primary?(isDark?c.background:c.white):c.text}/>
 </Pressable>;
}
// 배속은 radio/SpeedBubble(1× 위 글래스 말풍선), 보기 설정은 radio/FullPlayer의 글래스 작은 창으로 옮겼다.
export function RadioEpisodeMeta({program}:{program:LongProgram}){
 const {colors:c}=useTheme();return <Text lineBreakStrategyIOS="hangul-word" style={{color:c.textMuted,fontSize:13,lineHeight:21}}>{program.sentences.length}{program.unit??'문장'}{program.durationSeconds?` · 약 ${Math.round(program.durationSeconds/60)}분`:''}</Text>;
}
const s=StyleSheet.create({
 icon:{alignItems:'center',justifyContent:'center',flexShrink:0},
});
