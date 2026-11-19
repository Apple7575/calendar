import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import type {LongProgram} from '../../../lib/longRadio';
import {useTheme} from '../../../theme/ThemeContext';
import {RadioEpisodeMeta} from '../RadioPodcastUI';
import {coverOf,episodeBadge} from '../radioPodcast';
import {ArtHero} from './ArtHero';
import {episodeRowTag} from './EpisodeRow';
import {ProgressPill} from './ProgressPill';
import type {Anchor} from './GlassPopover';
import {episodeProgress,pillLabel,type RadioProgress} from './radioPodcastModel';

/** 회차 소개 두 줄: 앞 문장들의 한국어 뜻(없으면 원제). 따로 쓴 소개 글이 없어서 대본 첫머리로 대신한다. */
export const episodeIntro=(p:LongProgram)=>p.sentences.slice(0,3).map(x=>x.ko).filter((x):x is string=>!!x).join(' ')||p.subtitle||'';
/** 상세 큰 알약: 글("듣기 · 3분" / "이어 듣기 · 2분 남음" / "다시 듣기")과 접근성 이름. */
export function detailPill(program:LongProgram,progress:RadioProgress,playing:boolean){
 const pr=episodeProgress(program,progress),time=pillLabel(pr);
 const text=pr.state==='listening'?`이어 듣기 · ${time}`:pr.state==='done'?'다시 듣기':`듣기 · ${time}`;
 const a11y=playing?'일시정지':pr.state==='listening'?'이어서 듣기':pr.state==='done'?'이 에피소드 다시 듣기':'이 에피소드 듣기';
 return {pr,text,a11y};
}

/** 4. 회차 상세: 아트 + 대표색, 큰 알약 하나, 회차 소개 2줄, 듣기 전 단어(children). */
export function EpisodeDetailView({program,programName,progress,playing,onBack,onPlay,notice,onMore,disabled=false,children}:{program:LongProgram;programName:string;progress:RadioProgress;playing:boolean;onBack:()=>void;onPlay:()=>void;/** 아트 아래 알림(집중 중·오류) */notice?:React.ReactNode;/** 글래스 ⋯ 회차 메뉴 */onMore?:(a:Anchor)=>void;/** 지금은 들을 수 없음 */disabled?:boolean;children?:React.ReactNode}){
 const {colors:c}=useTheme(),{pr,text,a11y}=detailPill(program,progress,playing),intro=episodeIntro(program);
 return <View style={s.wrap}>
  <ArtHero cover={coverOf(program)} label={program.title} badge={episodeBadge(program)} onBack={onBack} onMore={onMore} moreLabel={`${program.title} 메뉴`}>
   <Text numberOfLines={1} style={[s.tag,{color:c.textMuted}]}>{programName} · {episodeRowTag(program)}</Text>
   <Text accessibilityRole="header" lineBreakStrategyIOS="hangul-word" style={[s.title,{color:c.text}]}>{program.title}</Text>
   {program.subtitle?<Text numberOfLines={1} style={[s.sub,{color:c.textMuted}]}>{program.subtitle}</Text>:null}
   <RadioEpisodeMeta program={program}/>
   <ProgressPill size="large" state={pr.state} progress={pr.fraction} playing={playing} label={text} accessibilityLabel={a11y} disabled={disabled} onPress={onPlay}/>
  </ArtHero>
  {notice}
  {intro?<><Text accessibilityRole="header" style={[s.section,{color:c.text}]}>회차 소개</Text><Text numberOfLines={2} lineBreakStrategyIOS="hangul-word" style={[s.intro,{color:c.text}]}>{intro}</Text></>:null}
  <Text accessibilityRole="header" style={[s.section,{color:c.text}]}>{program.lang==='ko'?'회차 정보':'듣기 전 단어'}</Text>
  {children}
 </View>;
}
const s=StyleSheet.create({
 wrap:{gap:10},tag:{fontSize:12,fontWeight:'600'},title:{fontSize:26,lineHeight:33,fontWeight:'800',letterSpacing:-.6},sub:{fontSize:14},
 section:{fontSize:20,fontWeight:'700',marginTop:14},intro:{fontSize:15,lineHeight:22},
});
