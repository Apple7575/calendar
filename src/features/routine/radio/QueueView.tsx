import React,{useRef} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import type {LongProgram} from '../../../lib/longRadio';
import {RadioCover} from '../RadioCovers';
import {coverOf} from '../radioPodcast';
import {Icon} from '../ui';
import {GlassFill,measureAnchor,type Anchor} from './GlassPopover';
import {episodeRowTag} from './EpisodeRow';
import {nextRepeat,queueMeta,repeatLabel,type RadioRepeat} from './radioPodcastModel';
import {PODCAST_PURPLE} from '../podcastTheme';

const FG='#FFFFFF',MUTED='rgba(235,235,245,0.6)';

/** 8. 계속 재생: 지금 회차 글래스 카드 + 같은 프로그램의 다음 회차들. 줄을 누르면 그 회차 재생. 순서 바꾸기는 없다. 머리 오른쪽 반복 버튼(끔 → 한 편 → 목록). */
export function QueueView({current,programName,queue,autoNext,repeat,onRepeat,onPlay,onMenu,onBack}:{current:LongProgram;programName:string;queue:LongProgram[];autoNext:boolean;repeat:RadioRepeat;onRepeat:(r:RadioRepeat)=>void;onPlay:(p:LongProgram)=>void;onMenu:(a:Anchor)=>void;onBack:()=>void}){
 const menuRef=useRef<View>(null);
 return <View style={s.wrap}>
  <View style={s.card}>
   <GlassFill radius={16}/>
   <View style={s.cardTop}>
    <RadioCover id={coverOf(current)} label={current.title} size="mini"/>
    <View style={s.text}><Text numberOfLines={1} style={s.title}>{current.title}</Text><Text numberOfLines={1} style={s.meta}>{programName}</Text></View>
    <View ref={menuRef} collapsable={false}><Pressable accessibilityRole="button" accessibilityLabel="플레이어 메뉴" onPress={()=>measureAnchor(menuRef,onMenu)} style={s.more}><Icon name="ellipsis-horizontal" size={18} color={FG}/></Pressable></View>
   </View>
   <Pressable accessibilityRole="button" accessibilityLabel="재생 화면으로" onPress={onBack} style={s.cardSub}><Text style={s.subText}>{episodeRowTag(current)}</Text><Icon name="chevron-down" size={16} color={FG}/></Pressable>
  </View>
  <View style={s.head}>
   <Text accessibilityRole="header" style={s.headText}>계속 재생</Text>
   <View style={s.headRight}>
    <View style={s.auto}><Icon name={repeat==='off'?'infinite-outline':'repeat'} size={14} color={MUTED}/><Text style={s.meta}>{repeat==='one'?'한 편 반복':repeat==='all'?'목록 반복':autoNext?'자동으로 다음 회차':'자동으로 다음 회차 꺼짐'}</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel="반복" accessibilityValue={{text:repeatLabel(repeat)}} accessibilityHint="누를 때마다 끔, 한 편 반복, 목록 반복으로 바뀌어요" onPress={()=>onRepeat(nextRepeat(repeat))} style={[s.repeat,repeat==='off'?null:s.repeatOn]}>
     <Icon name={repeat==='off'?'repeat-outline':'repeat'} size={18} color={repeat==='off'?FG:'#111'}/>{repeat==='one'?<Text style={s.repeatOne}>1</Text>:null}
    </Pressable>
   </View>
  </View>
  <ScrollView style={s.list} contentContainerStyle={{paddingBottom:8}}>
   {queue.length?queue.map(p=><Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.title} 재생`} onPress={()=>onPlay(p)} style={({pressed})=>[s.row,{opacity:pressed?.7:1}]}>
    <RadioCover id={coverOf(p)} label={p.title} size="mini"/>
    <View style={s.text}><Text numberOfLines={1} style={s.rowTitle}>{p.title}</Text><Text numberOfLines={1} style={s.meta}>{queueMeta(p)}</Text></View>
   </Pressable>):<Text style={[s.meta,{paddingVertical:12}]}>이 프로그램의 마지막 회차예요.</Text>}
  </ScrollView>
 </View>;
}
const s=StyleSheet.create({
 wrap:{flexShrink:1,minHeight:0},
 card:{borderRadius:16,padding:10,gap:8,borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.16)'},
 cardTop:{flexDirection:'row',alignItems:'center',gap:10},text:{flex:1,minWidth:0,gap:2},
 title:{color:FG,fontSize:14,fontWeight:'700'},meta:{color:MUTED,fontSize:12},
 more:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.14)'},
 cardSub:{borderTopWidth:StyleSheet.hairlineWidth,borderColor:'rgba(255,255,255,0.18)',paddingTop:8,minHeight:36,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},subText:{color:FG,fontSize:13,fontWeight:'600'},
 head:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:16,marginBottom:4,paddingHorizontal:4},headText:{color:FG,fontSize:15,fontWeight:'700'},auto:{flexDirection:'row',alignItems:'center',gap:4},headRight:{flexDirection:'row',alignItems:'center',gap:8},
 repeat:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.14)'},repeatOn:{backgroundColor:PODCAST_PURPLE.dark.primary},repeatOne:{position:'absolute',right:9,top:8,color:'#111',fontSize:9,fontWeight:'800'},
 list:{flexShrink:1},row:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8,minHeight:58,paddingHorizontal:4},rowTitle:{color:FG,fontSize:14,fontWeight:'500'},
});
