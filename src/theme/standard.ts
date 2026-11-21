// 11/19 승인된 디자인 기준('id:4' 토스 기준 + 기능색·유리면). 새로 고치는 화면만 이 값을 쓴다(다른 화면은 그대로).
// 글자 7단계·굵기 4가지(400/600/700/800)·회색 5단계·기능색 5가지·상태색 3가지.
import type {Theme} from './themes';
import {mixColor} from './roles';

/** 글자 단계. number는 큰 숫자 전용, title은 화면 제목, section은 묶음 제목. */
export const stdType={
 number:{fontSize:46,lineHeight:52,fontWeight:'800',letterSpacing:-1.2},
 title:{fontSize:26,lineHeight:34,fontWeight:'700',letterSpacing:-0.5},
 section:{fontSize:19,lineHeight:26,fontWeight:'700',letterSpacing:-0.3},
 strong:{fontSize:16,lineHeight:23,fontWeight:'600',letterSpacing:-0.2},
 body:{fontSize:15,lineHeight:22,fontWeight:'400',letterSpacing:-0.2},
 caption:{fontSize:13,lineHeight:19,fontWeight:'400',letterSpacing:-0.1},
 small:{fontSize:11,lineHeight:15,fontWeight:'600',letterSpacing:0},
} as const;
export type StdTypeRole=keyof typeof stdType;

export const stdRadius={card:16,button:14,tile:10,chip:8,pill:999} as const;
/** 버튼 큰 것 56, 작은 것 40. 목록 줄은 56 이상, 누르는 곳은 44 이상. */
export const stdControl={large:56,small:40,row:56,touch:44,tile:36} as const;

/** 어두운 화면의 회색 5단계(배경·면·눌림·선) + 글자 3단계. */
export const STD_DARK={bg:'#000000',surface:'#111214',pressed:'#1C1D20',line:'#26272B',text:'#F5F5F2',text2:'#A3A3A3',text3:'#6E6E73'} as const;
export type StdColors={bg:string;surface:string;pressed:string;line:string;text:string;text2:string;text3:string};

/** 기본 다크 테마는 기준 회색을 그대로 쓰고, 라이트·밤 화면은 그 테마의 같은 역할 색을 쓴다. */
export function stdColors(theme:Theme):StdColors{
 const c=theme.colors;
 if(theme.isDark&&c.background==='#000000')return {...STD_DARK};
 return {bg:c.background,surface:c.card,pressed:c.inputBg,line:c.border,text:c.text,text2:c.textMuted,text3:mixColor(c.textMuted,c.background,.35)};
}

/** 기능색: 한 화면에 하나, 주 버튼·켜진 스위치·고른 탭에만 쓴다. */
export type Feature='focus'|'speaking'|'radio'|'video'|'creator';
export const FEATURE_COLORS:Record<Feature,string>={focus:'#C4EA89',speaking:'#5EC8FF',radio:'#B191FF',video:'#FF9F43',creator:'#FF6FB5'};
/** 밝은 화면에서는 흰 글자와 4.5:1 이상이 되게 진하게 쓴다. */
const FEATURE_LIGHT:Record<Feature,string>={focus:'#3E6A2A',speaking:'#0B6E9E',radio:'#6A4FC2',video:'#A14F00',creator:'#B02E6E'};
/** 상태색(아이콘과 함께만 쓴다). */
export const STATUS_COLORS={danger:'#FF5C5C',success:'#5BD08A',warn:'#FFD84D'} as const;

export function featureColor(theme:Theme,feature:Feature){
 const fill=theme.isDark?FEATURE_COLORS[feature]:FEATURE_LIGHT[feature];
 const on=theme.isDark?theme.colors.background:theme.colors.white;
 return {fill,on,soft:mixColor(fill,theme.colors.background,.84)};
}
/** 그 기능색을 주 색(primary)으로 쓰는 테마. ThemeOverride로 감싸면 안쪽 주 버튼·스위치가 이 색이 된다. */
export function featureTheme(theme:Theme,feature:Feature):Theme{
 const f=featureColor(theme,feature);
 return {...theme,colors:{...theme.colors,primary:f.fill,primarySoft:f.soft}};
}

const luminance=(hex:string)=>{const [r,g,b]=[1,3,5].map(i=>{const v=parseInt(hex.slice(i,i+2),16)/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b;};
/** WCAG 대비. #RRGGBB 두 색. */
export function contrastRatio(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
