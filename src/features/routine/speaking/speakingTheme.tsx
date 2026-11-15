import React from 'react';
import {ThemeOverride} from '../../../theme/ThemeContext';
import {getTheme,type Theme} from '../../../theme/themes';

/**
 * 말하기 포인트 색(대표님 11/15 승인 시안: 하늘 파랑). 라디오 보라와 구분한다.
 * 진행 막대·선택된 탭·알약 글자·스위치·점수 동그라미·고친 곳 표시는 모두 이 색. 녹음 중 큰 버튼만 빨강(SPEAKING_REC).
 */
export const SPEAKING_ACCENT='#5EC8FF';
/** 포인트 색 위의 글자(어두운 남색). */
export const SPEAKING_ON_ACCENT='#0B1A24';
/** 녹음 중 큰 버튼. */
export const SPEAKING_REC='#FF453A';
/** 포인트 색 옅은 바탕(칩·고친 곳 표시). */
export const SPEAKING_ACCENT_SOFT='rgba(94,200,255,0.18)';

/** 말하기 화면은 늘 어두운 톤(라디오 플레이어와 같음) + 하늘 파랑. */
export function speakingTheme(base:Theme=getTheme('dark')):Theme{
 return {...base,colors:{...base.colors,primary:SPEAKING_ACCENT,primarySoft:'#12324A'}};
}
const DARK_SPEAKING=speakingTheme();
/** 말하기 화면 바깥 틀: 어두운 테마 + 포인트 색. */
export function SpeakingThemed({children}:{children:React.ReactNode}){
 return <ThemeOverride theme={DARK_SPEAKING}>{children}</ThemeOverride>;
}
