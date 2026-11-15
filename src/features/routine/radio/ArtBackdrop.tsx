import React from 'react';
import {StyleSheet,type StyleProp,type ViewStyle} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {useTheme} from '../../../theme/ThemeContext';

/** '#rrggbb' 두 색을 t(0~1)만큼 섞는다. 모르는 모양이면 a 그대로. */
export function mixHex(a:string,b:string,t:number){
 const p=(h:string)=>/^#[0-9a-f]{6}$/i.test(h)?[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)):null,x=p(a),y=p(b);
 if(!x||!y)return a;
 return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('');
}
/**
 * 표지 대표색(coverTint) → 배경색(어두운 테마는 검정, 밝은 테마는 테마 배경)으로 흐르는 그라데이션. 자식은 위에 놓인다.
 * soft: 프로그램·회차 상세 위쪽. 대표색이 더 아래까지 남다가 끝에서 배경과 이어진다(전체 플레이어는 기존 그대로).
 */
export function ArtBackdrop({tint,children,style,soft=false}:{tint:string;children?:React.ReactNode;style?:StyleProp<ViewStyle>;soft?:boolean}){
 const {colors:c,isDark}=useTheme(),end=isDark?'#000000':(c.background??'#FFFFFF');
 if(soft){const bg=c.background??(isDark?'#000000':'#FFFFFF');return <LinearGradient colors={[mixHex(tint,'#000000',isDark?.12:0),mixHex(tint,bg,.45),bg]} locations={[0,.35,.62]} style={[s.fill,style]}>{children}</LinearGradient>}
 return <LinearGradient colors={[tint,end]} locations={[0,.85]} style={[s.fill,style]}>{children}</LinearGradient>;
}
const s=StyleSheet.create({fill:{flex:1}});
