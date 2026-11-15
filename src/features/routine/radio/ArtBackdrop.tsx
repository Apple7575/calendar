import React from 'react';
import {StyleSheet,type StyleProp,type ViewStyle} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {useTheme} from '../../../theme/ThemeContext';

/** 표지 대표색(coverTint) → 배경색(어두운 테마는 검정, 밝은 테마는 테마 배경)으로 흐르는 그라데이션. 자식은 위에 놓인다. */
export function ArtBackdrop({tint,children,style}:{tint:string;children?:React.ReactNode;style?:StyleProp<ViewStyle>}){
 const {colors:c,isDark}=useTheme(),end=isDark?'#000000':(c.background??'#FFFFFF');
 return <LinearGradient colors={[tint,end]} locations={[0,.85]} style={[s.fill,style]}>{children}</LinearGradient>;
}
const s=StyleSheet.create({fill:{flex:1}});
