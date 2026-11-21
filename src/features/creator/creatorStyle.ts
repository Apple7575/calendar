/**
 * 유튜버 연습 화면 전용 모양 값(디자인 기준 11/19 방향 4). 공용 standard.ts가 합쳐지면 그쪽으로 옮기기 쉽게 이 파일에만 둔다.
 * 기능색은 분홍 하나(주 버튼·스위치·고른 칸·진행 막대). 녹화 점만 위험 빨강.
 */
import {useTheme} from '../../theme/ThemeContext';

export const PINK='#ff6fb5';
export const ON_PINK='#24030f';
export const PINK_SOFT='rgba(255,111,181,0.16)';
export const REC_RED='#ff5c5c';
export const WARN='#ffb547';
export const OK='#5bd08a';

export const type={
 display:{fontSize:46,fontWeight:'800' as const,lineHeight:52},
 title:{fontSize:26,fontWeight:'700' as const,lineHeight:32},
 heading:{fontSize:19,fontWeight:'700' as const,lineHeight:25},
 body:{fontSize:16,fontWeight:'600' as const,lineHeight:22},
 text:{fontSize:15,fontWeight:'400' as const,lineHeight:22},
 caption:{fontSize:13,fontWeight:'400' as const,lineHeight:18},
 label:{fontSize:11,fontWeight:'600' as const,lineHeight:14},
};
export const radius={button:14,card:16,tile:10,field:12,chip:999};
export const size={buttonL:56,buttonS:40,row:56,tile:36,gutter:16};

export type CreatorColors={bg:string;surface:string;pressed:string;line:string;text:string;text2:string;text3:string;dark:boolean};
const DARK:CreatorColors={bg:'#000000',surface:'#111214',pressed:'#1c1d20',line:'#26272b',text:'#f5f5f2',text2:'#a3a3a3',text3:'#6e6e73',dark:true};
const LIGHT:CreatorColors={bg:'#f7f6f2',surface:'#ffffff',pressed:'#ececea',line:'#dcdcd8',text:'#141414',text2:'#5c5c5c',text3:'#8a8a8a',dark:false};
/** 앱 테마가 밝으면 밝은 회색, 기본(다크)은 기준 회색. 촬영 화면은 늘 DARK. */
export function useCreatorColors():CreatorColors{
 const theme=useTheme();
 return theme?.isDark===false?LIGHT:DARK;
}
export const CAMERA_COLORS=DARK;
