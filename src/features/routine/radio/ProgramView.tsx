import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import type {LongProgram} from '../../../lib/longRadio';
import {useTheme} from '../../../theme/ThemeContext';
import type {RadioCollection} from '../radioPodcast';
import {ArtHero} from './ArtHero';
import {EpisodeRow} from './EpisodeRow';
import {ProgressPill} from './ProgressPill';
import type {Anchor} from './GlassPopover';
import {continueList,episodeProgress,pillLabel,type RadioProgress} from './radioPodcastModel';

/** 프로그램 큰 알약이 틀 회차: 듣던 회차 → 다 들은 회차 다음 → 첫 회. */
export function programTarget(collection:RadioCollection,progress:RadioProgress):LongProgram|undefined{
 return continueList(collection.episodes,progress,1)[0]??collection.episodes[0];
}
/** 큰 알약 글: "이어 듣기 · 2분 남음" / "첫 회 듣기 · 3분" / "다음 회 듣기 · 3분" / "처음부터 다시 듣기". */
export function programPillText(collection:RadioCollection,target:LongProgram,progress:RadioProgress){
 const pr=episodeProgress(target,progress),time=pillLabel(pr);
 if(pr.state==='listening')return `이어 듣기 · ${time}`;
 if(pr.state==='done')return '처음부터 다시 듣기';
 return `${target===collection.episodes[0]?'첫 회':'다음 회'} 듣기 · ${time}`;
}
const language=(collection:RadioCollection)=>collection.ko?'두 진행자 대화':collection.id.startsWith('en-')?'영어':'일본어';
const EPISODE_PAGE_SIZE=20;

/** 2. 프로그램 페이지: 아트 + 대표색, 큰 알약, 소개 2줄(더 보기), 메타, 에피소드 목록. */
export function ProgramView({collection,progress,isPlaying,onBack,onPlay,onOpenEpisode,onMore,disabled=false,before,empty}:{collection:RadioCollection;progress:RadioProgress;isPlaying:(id:string)=>boolean;onBack:()=>void;onPlay:(p:LongProgram)=>void;onOpenEpisode:(p:LongProgram)=>void;/** ⋯ 회차 메뉴(위 ⋯는 큰 알약이 틀 회차) */onMore?:(p:LongProgram,a:Anchor)=>void;/** 지금은 들을 수 없음 */disabled?:boolean;/** 목록 앞(만드는 중 회차·링크 만들기) */before?:React.ReactNode;empty?:React.ReactNode}){
 const {colors:c}=useTheme(),[more,setMore]=useState(false),[long,setLong]=useState(false);
 const [visibleCount,setVisibleCount]=useState(EPISODE_PAGE_SIZE);
 const visibleEpisodes=collection.episodes.slice(0,visibleCount);
 const target=programTarget(collection,progress),pr=target?episodeProgress(target,progress):undefined,on=!!target&&isPlaying(target.id);
 const text=target?programPillText(collection,target,progress):'';
 return <View style={s.wrap}>
  <ArtHero cover={collection.cover??`program:${collection.id}`} label={collection.title} badge={`${collection.level} · ${collection.episodes.length}편`} onBack={onBack} onMore={onMore&&target?a=>onMore(target,a):undefined} moreLabel={target?`${target.title} 메뉴`:'메뉴'}>
   <Text accessibilityRole="header" lineBreakStrategyIOS="hangul-word" style={[s.title,{color:c.text}]}>{collection.title}</Text>
   {target&&pr?<ProgressPill size="large" state={pr.state} progress={pr.fraction} playing={on} label={text} accessibilityLabel={on?'일시정지':text.split(' · ')[0]} disabled={disabled} onPress={()=>onPlay(target)}/>:null}
   <View>
    {/* 줄 수를 재는 보이지 않는 사본: 2줄을 넘을 때만 "더 보기" */}
    <Text testID="program-desc-measure" accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" lineBreakStrategyIOS="hangul-word" onTextLayout={e=>setLong(e.nativeEvent.lines.length>2)} style={[s.desc,s.measure]}>{collection.description}</Text>
    <Text numberOfLines={more?undefined:2} lineBreakStrategyIOS="hangul-word" style={[s.desc,{color:c.text}]}>{collection.description}</Text>
   </View>
   {long?<Pressable accessibilityRole="button" accessibilityLabel={more?'소개 접기':'소개 더 보기'} onPress={()=>setMore(!more)} hitSlop={10} style={s.more}><Text style={{color:c.primary,fontSize:14,fontWeight:'700'}}>{more?'접기':'더 보기'}</Text></Pressable>:null}
   <Text style={[s.meta,{color:c.textMuted}]}>{collection.level} · {language(collection)} · 에피소드 {collection.episodes.length}편</Text>
  </ArtHero>
  {before}
  <Text accessibilityRole="header" style={[s.section,{color:c.text}]}>에피소드</Text>
  {visibleEpisodes.length?<View>{visibleEpisodes.map((p,i)=><EpisodeRow key={p.id} program={p} progress={episodeProgress(p,progress)} playing={isPlaying(p.id)} divider={i<visibleEpisodes.length-1} disabled={disabled} onMore={onMore?a=>onMore(p,a):undefined} onOpen={()=>onOpenEpisode(p)} onPlay={()=>onPlay(p)}/>)}</View>:empty}
  {visibleCount<collection.episodes.length?<Pressable accessibilityRole="button" onPress={()=>setVisibleCount(count=>count+EPISODE_PAGE_SIZE)} style={s.pageMore}>
   <Text style={{color:c.primary,fontWeight:'700'}}>회차 더 보기 · {visibleEpisodes.length}/{collection.episodes.length}편</Text>
  </Pressable>:null}
 </View>;
}
const s=StyleSheet.create({
 wrap:{gap:10},title:{fontSize:28,lineHeight:35,fontWeight:'800',letterSpacing:-.6},
 desc:{fontSize:15,lineHeight:22},measure:{position:'absolute',left:0,right:0,top:0,opacity:0},more:{alignSelf:'flex-start',minHeight:44,justifyContent:'center'},meta:{fontSize:13},
 section:{fontSize:22,fontWeight:'700',marginTop:12},
 pageMore:{minHeight:44,alignItems:'center',justifyContent:'center'},
});
