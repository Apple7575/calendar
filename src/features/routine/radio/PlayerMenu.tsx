import React from 'react';
import {Pressable,StyleSheet,Switch,Text,View} from 'react-native';
import {Icon} from '../ui';
import {GlassPopover,type Anchor} from './GlassPopover';
import {PODCAST_PURPLE} from '../podcastTheme';
import {nextRepeat,repeatLabel,type RadioRepeat} from './radioPodcastModel';

type IconName=React.ComponentProps<typeof Icon>['name'];
/** 메뉴 동작. 없는(undefined) 항목은 보이지 않는다. 플레이어 밖(목록 줄·카드·상세)에서는 회차에 맞는 것만 넘긴다. */
export type PlayerMenuActions={
 onSaveWord?:()=>void;onShadow?:()=>void;onTranscript?:()=>void;
 onMarkDone?:()=>void;onOpenEpisode?:()=>void;onOpenProgram?:()=>void;onWordPrep?:()=>void;
 onClosePlayer?:()=>void;onDeleteEpisode?:()=>void;
};
const FG='#FFFFFF',LINE='rgba(255,255,255,0.18)';
/** 전체 플레이어 ⋯ 메뉴의 위 끝: 안전 영역 아래 49(시안 phone top 96 − 상태 막대 47). */
export const PLAYER_MENU_TOP=49;

/** 9. ⋯ 메뉴: 글래스 팝업. 위 아이콘 3개(단어장에 저장 · 따라 말하기 · 대본), 아래 줄 항목, 자동으로 다음 회차 스위치, 반복(끔 → 한 편 → 목록), 플레이어 닫기. */
export function PlayerMenu({open,onClose,anchor,title,actions,autoNext,onAutoNext,repeat,onRepeat,inPlayer=false}:{open:boolean;onClose:()=>void;anchor:Anchor;/** 전체 플레이어·대본: 아트 위 오른쪽 위에 고정(시안 top 96 = 안전 영역 아래 약 49) */inPlayer?:boolean;/** 어느 회차 메뉴인지(접근성) */title:string;actions:PlayerMenuActions;autoNext:boolean;onAutoNext:(on:boolean)=>void;/** 반복(#BWBS4). 누를 때마다 끔 → 한 편 반복 → 목록 반복. 메뉴는 닫지 않는다. */repeat:RadioRepeat;onRepeat:(r:RadioRepeat)=>void}){
 const run=(fn?:()=>void)=>()=>{onClose();fn?.()};
 const icon=(label:string,name:IconName,fn?:()=>void)=>fn?<Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={run(fn)} style={s.iconBtn}><Icon name={name} size={22} color={FG}/><Text style={s.iconText}>{label}</Text></Pressable>:null;
 const item=(label:string,name:IconName,fn?:()=>void,danger=false)=>fn?<Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={run(fn)} style={({pressed})=>[s.item,{opacity:pressed?.6:1}]}><Icon name={name} size={20} color={danger?'#FF6B6B':FG}/><Text style={[s.itemText,danger?{color:'#FF6B6B'}:null]}>{label}</Text></Pressable>:null;
 const icons=[icon('단어장에 저장','bookmark-outline',actions.onSaveWord),icon('따라 말하기','mic-outline',actions.onShadow),icon('대본','chatbubble-ellipses-outline',actions.onTranscript)].filter(Boolean);
 const moves=[item('회차로 이동','information-circle-outline',actions.onOpenEpisode),item('프로그램으로 이동','albums-outline',actions.onOpenProgram),item('듣기 전 단어','book-outline',actions.onWordPrep)].filter(Boolean);
 return <GlassPopover open={open} onClose={onClose} anchor={inPlayer?null:anchor} place="below" align="right" width={248} height={476} fixedTop={inPlayer?PLAYER_MENU_TOP:undefined} label={`${title} 메뉴`}>
  <View>
   {icons.length?<View style={[s.icons,{borderColor:LINE}]}>{icons}</View>:null}
   {item('다 들은 회차로 표시','checkmark-circle-outline',actions.onMarkDone)}
   {moves.length?<><View style={s.hr}/>{moves}</>:null}
   <View style={s.hr}/>
   <View style={s.item}><Icon name="infinite-outline" size={20} color={FG}/><Text style={[s.itemText,{flex:1}]}>자동으로 다음 회차</Text><Switch accessibilityLabel="자동으로 다음 회차" value={autoNext} onValueChange={onAutoNext} trackColor={{true:PODCAST_PURPLE.dark.primary,false:'rgba(255,255,255,0.2)'}}/></View>
   <Pressable accessibilityRole="button" accessibilityLabel="반복" accessibilityValue={{text:repeatLabel(repeat)}} accessibilityHint="누를 때마다 끔, 한 편 반복, 목록 반복으로 바뀌어요" onPress={()=>onRepeat(nextRepeat(repeat))} style={({pressed})=>[s.item,{opacity:pressed?.6:1}]}>
    <Icon name={repeat==='off'?'repeat-outline':'repeat'} size={20} color={repeat==='off'?FG:PODCAST_PURPLE.dark.primary}/><Text style={[s.itemText,{flex:1}]}>반복</Text><Text style={[s.value,repeat==='off'?null:{color:PODCAST_PURPLE.dark.primary}]}>{repeatShort(repeat)}</Text>
   </Pressable>
   {item('이 회차 지우기','trash-outline',actions.onDeleteEpisode,true)}
   {item('플레이어 닫기','close',actions.onClosePlayer,true)}
  </View>
 </GlassPopover>;
}
const repeatShort=(r:RadioRepeat)=>r==='one'?'한 편':r==='all'?'목록':'끔';
const s=StyleSheet.create({
 icons:{flexDirection:'row',justifyContent:'space-around',paddingTop:12,paddingBottom:10,paddingHorizontal:6,borderBottomWidth:StyleSheet.hairlineWidth},
 iconBtn:{alignItems:'center',gap:4,width:70,minHeight:52,justifyContent:'center'},iconText:{color:FG,fontSize:11,textAlign:'center'},
 item:{flexDirection:'row',alignItems:'center',gap:12,minHeight:46,paddingHorizontal:16},itemText:{color:FG,fontSize:15},
 hr:{height:StyleSheet.hairlineWidth,backgroundColor:LINE},value:{color:'rgba(235,235,245,0.6)',fontSize:15,fontWeight:'600'},
});
