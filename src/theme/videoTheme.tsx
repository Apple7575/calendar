import React,{ReactNode,useMemo} from 'react';
import {ThemeOverride,useTheme} from './ThemeContext';
import type {Theme} from './themes';

/** 11/15 대표님: 비디오 탭은 앱의 연두 대신 유튜브 빨강을 포인트 색으로 쓴다. 나머지 색(배경·글자·완료색)은 고른 테마 그대로다. */
export const VIDEO_RED={dark:{primary:'#FF0000',primarySoft:'#3A1010'},light:{primary:'#D90000',primarySoft:'#FDE4E4'}} as const;

export function videoTheme(theme:Theme):Theme{
 const red=theme.isDark?VIDEO_RED.dark:VIDEO_RED.light;
 return {...theme,colors:{...theme.colors,...red}};
}

/** 비디오 탭과 그 안쪽 화면(미리보기·재생·결산)을 빨간 포인트 색으로 그린다. */
export function VideoThemed({children}:{children:ReactNode}){
 const base=useTheme(),theme=useMemo(()=>videoTheme(base),[base]);
 return <ThemeOverride theme={theme}>{children}</ThemeOverride>;
}

/** 쌓이는 화면(미리보기·재생)을 빨간 포인트 색으로 감싼다. */
export function withVideoTheme<P extends object>(Screen:React.ComponentType<P>){
 const Wrapped=(props:P)=><VideoThemed><Screen {...props}/></VideoThemed>;
 Wrapped.displayName=`VideoThemed(${Screen.displayName??Screen.name??'Screen'})`;
 return Wrapped;
}
