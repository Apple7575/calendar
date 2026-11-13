import type {Theme} from '../../theme/themes';

/** 긴 라디오만 팟캐스트 보라색을 포인트 색으로 쓴다(대표님 11/13). 다른 화면은 앱 기본 녹색 그대로. */
export const PODCAST_PURPLE={light:{primary:'#7A3BC8',primarySoft:'#F0E7FB'},dark:{primary:'#C9A6F5',primarySoft:'#2E2140'}};
export function podcastTheme(theme:Theme):Theme{
 const tone=theme.isDark?PODCAST_PURPLE.dark:PODCAST_PURPLE.light;
 return {...theme,colors:{...theme.colors,...tone}};
}
