import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useTheme} from '../../../theme/ThemeContext';
import {Icon} from '../ui';
import type {PillState} from './radioPodcastModel';

export type ProgressPillProps={size:'small'|'large';state:PillState;/** pillLabel(...) 결과 */label:string;onPress:()=>void;/** 지금 이 회차가 재생 중이면 ❚❚ */playing?:boolean;/** 0..1, 듣던 중(listening)일 때만 막대를 그린다 */progress?:number;accessibilityLabel?:string;/** 지금은 들을 수 없음(공부 타이머 집중 중): 흐리게. 누르면 부르는 쪽이 안내한다. */disabled?:boolean};

/** [▶/❚❚][진행 막대][남은 분] 알약. 다 들은 회차는 ✓ 글자만. 작은 알약은 시각 높이 28, 눌리는 영역은 hitSlop으로 44 이상. */
export function ProgressPill({size,state,label,onPress,playing=false,progress=0,accessibilityLabel,disabled=false}:ProgressPillProps){
 const {colors:c,isDark}=useTheme(),large=size==='large',h=large?44:28;
 const fg=large?'#FFFFFF':c.text,bg=large?c.primary:isDark?'rgba(255,255,255,0.14)':'rgba(120,120,128,0.14)';
 const icon=state==='done'&&!playing?'checkmark':playing?'pause':'play';
 const showBar=state==='listening',ratio=Math.min(Math.max(progress,0),1);
 const slop=Math.max(0,(44-h)/2);
 return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel??label} accessibilityState={{disabled}} onPress={onPress} hitSlop={{top:slop,bottom:slop,left:8,right:8}}
  style={({pressed})=>[s.pill,{height:h,minWidth:large?132:72,paddingHorizontal:large?18:10,backgroundColor:bg,opacity:disabled?.45:pressed?.75:1}]}>
  <Icon name={icon} size={large?20:14} color={fg}/>
  {showBar?<View testID="pill-progress" style={[s.track,{width:large?64:36,backgroundColor:large?'rgba(255,255,255,0.35)':c.border}]}><View style={{width:`${ratio*100}%`,height:'100%',borderRadius:2,backgroundColor:large?'#FFFFFF':c.primary}}/></View>:null}
  <Text numberOfLines={1} style={{color:fg,fontSize:large?15:12,fontWeight:'700'}}>{label}</Text>
 </Pressable>;
}
const s=StyleSheet.create({
 pill:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,borderRadius:22,alignSelf:'flex-start'},
 track:{height:4,borderRadius:2,overflow:'hidden'},
});
