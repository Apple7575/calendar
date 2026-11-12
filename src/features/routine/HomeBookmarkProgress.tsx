import React from 'react';
import {Text,View,useWindowDimensions} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {useTheme} from '../../theme/ThemeContext';
import {type} from '../../theme/tokens';

export type HomeBookmarkProgressValue={done:number;total:number;ready:boolean;error?:string|null};
const arc='M26.302 79.698 A42 42 0 1 1 85.698 79.698',length=2*Math.PI*42*.75;
/** Reads the parent's existing four-entry summary. This gauge never defines completion or writes rewards. */
export function HomeBookmarkProgress({value}:{value?:HomeBookmarkProgressValue}){
 const theme=useTheme(),c=theme.colors,{fontScale}=useWindowDimensions();
 const known=!!value?.ready&&Number.isFinite(value.done)&&Number.isFinite(value.total)&&value.total>0&&value.done>=0;
 const ratio=known?Math.min(1,Math.max(0,value!.done/value!.total)):0,size=fontScale>1.3?116:96;
 const summary=known?`${value!.total}개 중 ${value!.done}개 완료`:'기록을 확인하는 중이에요';
 return <View testID="home-bookmark-progress" accessibilityLabel={'오늘 루틴과 학습 · '+summary} accessibilityRole={known?'progressbar':undefined} accessibilityValue={known?{min:0,max:value!.total,now:Math.min(value!.total,value!.done)}:undefined} style={{width:size,marginLeft:'auto',alignItems:'center',gap:2}}>
  <Text style={[type.caption,{fontSize:12,lineHeight:17,color:c.textMuted,textAlign:'center'}]}>오늘 루틴과 학습</Text>
  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:size,height:size*.89,justifyContent:'center',alignItems:'center'}}>
   <Svg width={size} height={size*.89} viewBox="0 0 112 100" style={{position:'absolute',left:0,top:0}}><Path d={arc} fill="none" stroke={theme.isDark?'#161B20':'#E3E5E0'} strokeWidth={8} strokeLinecap="round"/>{known&&ratio>0?<Path d={arc} fill="none" stroke={c.primary} strokeWidth={8} strokeLinecap="round" strokeDasharray={`${length} ${length}`} strokeDashoffset={length*(1-ratio)}/>:null}</Svg>
   <Text style={{fontSize:18,fontWeight:'800',color:c.primary,marginTop:6}}>{known?`${Math.round(ratio*100)}%`:'—'}</Text>
  </View>
  <Text style={[type.label,{color:c.text,textAlign:'center'}]}>{known?`${value!.done}/${value!.total} 완료`:'확인 중'}</Text>{value?.error&&known?<Text style={[type.caption,{color:c.textMuted,textAlign:'center'}]}>저장된 기록 기준</Text>:null}
 </View>;
}
