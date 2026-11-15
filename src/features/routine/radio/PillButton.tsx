import React from 'react';
import {ActivityIndicator,Pressable,StyleSheet,Text} from 'react-native';
import {useTheme} from '../../../theme/ThemeContext';
import {Icon} from '../ui';

/** 아래 큰 버튼: 플레이어 알약 모양(높이 48, 둥근 끝). 기본은 보라 알약(어두운 테마 검은 글자·밝은 테마 흰 글자), secondary는 은은한 유리 알약. */
export function PillButton({label,onPress,icon,secondary=false,disabled=false,loading=false,accessibilityLabel}:{label:string;onPress:()=>void;icon?:React.ComponentProps<typeof Icon>['name'];secondary?:boolean;disabled?:boolean;loading?:boolean;accessibilityLabel?:string}){
 const {colors:c,isDark}=useTheme(),inactive=disabled||loading;
 const fg=secondary?c.text:isDark?c.background:'#FFFFFF',bg=secondary?(isDark?'rgba(255,255,255,0.14)':'rgba(120,120,128,0.14)'):c.primary;
 return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{disabled:inactive,busy:loading}} aria-busy={loading} disabled={inactive} onPress={onPress}
  style={({pressed})=>[s.pill,{backgroundColor:bg,opacity:disabled?.45:pressed?.75:1}]}>
  {loading?<ActivityIndicator size="small" color={fg}/>:icon?<Icon name={icon} size={20} color={fg}/>:null}
  <Text numberOfLines={1} style={[s.text,{color:fg}]}>{label}</Text>
 </Pressable>;
}
const s=StyleSheet.create({
 pill:{minHeight:48,borderRadius:24,paddingHorizontal:22,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,alignSelf:'stretch'},
 text:{fontSize:16,fontWeight:'700'},
});
