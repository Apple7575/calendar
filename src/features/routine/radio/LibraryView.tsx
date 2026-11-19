import React from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import type {LongProgram} from '../../../lib/longRadio';
import {useTheme} from '../../../theme/ThemeContext';
import {RadioCover} from '../RadioCovers';
import {coverOf,type RadioCollection} from '../radioPodcast';
import {EpisodeRow,MoreDots,pillA11y,rowA11yActions} from './EpisodeRow';
import type {Anchor} from './GlassPopover';
import {GlassButton} from './GlassButton';
import {ProgressPill} from './ProgressPill';
import {continueList,episodeProgress,newEpisodes,pillLabel,type RadioProgress} from './radioPodcastModel';

export type LibraryViewProps={programs:LongProgram[];collections:RadioCollection[];progress:RadioProgress;/** 이 회차가 지금 소리 나는 중인지 */isPlaying:(id:string)=>boolean;notice?:React.ReactNode;
 onClose:()=>void;onCreate:()=>void;onOpenEpisode:(p:LongProgram)=>void;onOpenProgram:(collectionId:string)=>void;onPlay:(p:LongProgram)=>void;/** ⋯ 회차 메뉴 */onMore?:(p:LongProgram,a:Anchor)=>void;/** 지금은 들을 수 없음(집중 중) */disabled?:boolean;/** 프로그램 줄 아래 '한국어 라디오' 칸 */koSection?:React.ReactNode};
const stateWord={listening:'듣는 중',done:'다 들음',new:'새 회차'} as const;

/** 1. 첫 화면(라이브러리): 큰 제목 + 글래스 +, 이어 듣기 카드, 프로그램 줄, 새 에피소드. */
export function LibraryView({programs,collections,progress,isPlaying,notice,onClose,onCreate,onOpenEpisode,onOpenProgram,onPlay,onMore,disabled=false,koSection}:LibraryViewProps){
 const {colors:c}=useTheme();
 // 이어 듣기 카드에 이미 있는 회차는 새 에피소드에 다시 넣지 않는다.
 const cont=continueList(programs,progress),fresh=newEpisodes(programs,progress,programs.length).filter(p=>!cont.includes(p)).slice(0,3);
 const programName=(p:LongProgram)=>collections.find(item=>item.episodes.includes(p))?.title??'긴 라디오';
 return <View style={s.wrap}>
  <View style={s.top}><GlassButton icon="chevron-back" label="라디오 닫기" onPress={onClose}/><GlassButton icon="add" label="링크로 새 라디오 만들기" onPress={onCreate}/></View>
  <Text accessibilityRole="header" style={[s.big,{color:c.text}]}>긴 라디오</Text>
  {notice}
  {cont.length?<>
   <Text accessibilityRole="header" style={[s.section,{color:c.text}]}>이어 듣기</Text>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail} style={s.bleed}>
    {cont.map(p=>{const pr=episodeProgress(p,progress),on=isPlaying(p.id),playLabel=pillA11y(p,pr,on);return <Pressable key={p.id} testID="continue-card" accessibilityRole="button" accessibilityLabel={`${p.title} 회차 상세`} {...rowA11yActions(playLabel,()=>onPlay(p),onMore?()=>onMore(p,null):undefined)} onPress={()=>onOpenEpisode(p)} style={[s.card,{backgroundColor:c.card,borderColor:c.border}]}>
     <RadioCover id={coverOf(p)} label={p.title} size="large"/>
     <View style={s.cardText}>
      <Text numberOfLines={1} style={[s.meta,{color:c.textMuted}]}>{programName(p)} · {stateWord[pr.state]}</Text>
      <Text numberOfLines={2} lineBreakStrategyIOS="hangul-word" style={[s.cardTitle,{color:c.text}]}>{p.title}</Text>
      <View style={s.cardRow}><ProgressPill size="large" state={pr.state} progress={pr.fraction} playing={on} label={pillLabel(pr)} accessibilityLabel={playLabel} disabled={disabled} onPress={()=>onPlay(p)}/>{onMore?<MoreDots label={`${p.title} 메뉴`} onMore={a=>onMore(p,a)} color={c.textMuted}/>:null}</View>
     </View>
    </Pressable>})}
   </ScrollView>
  </>:null}
  <Text accessibilityRole="header" style={[s.section,{color:c.text}]}>프로그램</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail} style={s.bleed}>
   {collections.filter(item=>!item.ko).map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.title} 프로그램 소개`} onPress={()=>onOpenProgram(item.id)} style={s.tile}>
    <RadioCover id={item.cover??`program:${item.id}`} label={item.title} size="tile"/>
    <Text numberOfLines={2} lineBreakStrategyIOS="hangul-word" style={[s.tileTitle,{color:c.text}]}>{item.title}</Text>
    <Text style={[s.meta,{color:c.textMuted}]}>에피소드 {item.episodes.length}편</Text>
   </Pressable>)}
  </ScrollView>
  {koSection}
  {fresh.length?<>
   <Text accessibilityRole="header" style={[s.section,{color:c.text}]}>새 에피소드</Text>
   <View>{fresh.map((p,i)=><EpisodeRow key={p.id} program={p} progress={episodeProgress(p,progress)} playing={isPlaying(p.id)} divider={i<fresh.length-1} disabled={disabled} onMore={onMore?a=>onMore(p,a):undefined} onOpen={()=>onOpenEpisode(p)} onPlay={()=>onPlay(p)}/>)}</View>
  </>:null}
 </View>;
}
const s=StyleSheet.create({
 wrap:{gap:10},top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingTop:4},
 big:{fontSize:34,lineHeight:41,fontWeight:'800',letterSpacing:-.6},
 section:{fontSize:22,fontWeight:'700',marginTop:18},
 bleed:{marginHorizontal:-16},rail:{paddingHorizontal:16,gap:12},
 card:{width:280,borderRadius:18,overflow:'hidden',borderWidth:StyleSheet.hairlineWidth},cardText:{padding:14,gap:6},cardTitle:{fontSize:18,lineHeight:24,fontWeight:'700',minHeight:48},
 meta:{fontSize:12,fontWeight:'600'},cardRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 tile:{width:150,gap:4},tileTitle:{fontSize:14,lineHeight:19,fontWeight:'700',marginTop:4},
});
