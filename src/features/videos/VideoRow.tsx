import React from 'react';
import {Image,Pressable,View} from 'react-native';
import type {VideoCard} from '../../lib/videos/videoApi';
import {useTheme} from '../../theme/ThemeContext';
import {control,radii,space} from '../../theme/tokens';
import {Copy,Icon} from '../routine/ui';

/** 남은 길이(초). 끝낸 영상은 0, 길이를 모르면 0. */
export const remainingSeconds=(c:VideoCard)=>c.status==='done'?0:Math.max(0,(c.durationS??0)-c.positionS);
/** 분 단위 길이 글자: "1시간 50분", "20분", "2시간". */
export function formatMinutes(totalMin:number){
 const m=Math.max(0,Math.round(totalMin)),h=Math.floor(m/60),r=m%60;
 return h?(r?`${h}시간 ${r}분`:`${h}시간`):`${r}분`;
}
export const lengthLabel=(s:number|null)=>s==null?'길이 모름':formatMinutes(Math.max(1,Math.ceil(s/60)));

/** 오늘 목록 한 줄: 썸네일, 제목 2줄, 채널·길이·이어보기 위치, 위/아래 화살표(order=false면 화살표 없음). */
export function VideoRow({card,onPress,onUp,onDown,order=true}:{card:VideoCard;onPress:()=>void;onUp?:()=>void;onDown?:()=>void;order?:boolean}){
 const {colors:c}=useTheme();
 const resume=card.status!=='done'&&card.positionS>=60?` · ${Math.floor(card.positionS/60)}분부터 이어보기`:'';
 const arrow=(name:'chevron-up'|'chevron-down',label:string,fn?:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={!fn} onPress={fn}
  style={({pressed})=>({minWidth:control.touch,minHeight:control.touch/2+8,alignItems:'center',justifyContent:'center',opacity:!fn?0.3:pressed?0.6:1})}><Icon name={name} size={20} color={c.textMuted}/></Pressable>;
 return <View style={{flexDirection:'row',alignItems:'center',gap:space.xs,borderRadius:radii.card,backgroundColor:c.card,paddingLeft:space.xs,paddingRight:order?0:space.xs}}>
  <Pressable accessibilityRole="button" accessibilityLabel={card.title} onPress={onPress} style={({pressed})=>({flex:1,flexDirection:'row',alignItems:'center',gap:space.sm,paddingVertical:space.xs,opacity:pressed?0.7:1})}>
   <View style={{width:120,aspectRatio:16/9,borderRadius:radii.chip,overflow:'hidden',backgroundColor:c.border}}>
    {card.thumb?<Image source={{uri:card.thumb}} style={{width:'100%',height:'100%'}} accessibilityIgnoresInvertColors/>:null}
   </View>
   <View style={{flex:1,gap:2}}>
    <Copy variant="label" numberOfLines={2}>{card.title}</Copy>
    <Copy variant="caption" muted numberOfLines={1}>{`${card.channelTitle} · ${lengthLabel(card.durationS)}${resume}`}</Copy>
    {card.status==='done'?<Copy variant="caption" muted>봤어요</Copy>:null}
   </View>
  </Pressable>
  {order?<View>{arrow('chevron-up',`${card.title} 위로`,onUp)}{arrow('chevron-down',`${card.title} 아래로`,onDown)}</View>:null}
 </View>;
}

/** 쇼츠 칸(2열 그리드 한 칸): 썸네일과 제목만. */
export function ShortTile({card,onPress}:{card:VideoCard;onPress:()=>void}){
 const {colors:c}=useTheme();
 return <Pressable accessibilityRole="button" accessibilityLabel={card.title} onPress={onPress} style={({pressed})=>({width:'48%',gap:space.xxs,opacity:pressed?0.7:1})}>
  <View style={{width:'100%',aspectRatio:16/9,borderRadius:radii.chip,overflow:'hidden',backgroundColor:c.border}}>
   {card.thumb?<Image source={{uri:card.thumb}} style={{width:'100%',height:'100%'}} accessibilityIgnoresInvertColors/>:null}
  </View>
  <Copy variant="caption" numberOfLines={2}>{card.title}</Copy>
 </Pressable>;
}
