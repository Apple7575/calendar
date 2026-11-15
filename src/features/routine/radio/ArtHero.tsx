import React,{useRef} from 'react';
import {StyleSheet,View} from 'react-native';
import {RadioCover,coverTint} from '../RadioCovers';
import {ArtBackdrop} from './ArtBackdrop';
import {GlassButton} from './GlassButton';
import {measureAnchor,type Anchor} from './GlassPopover';

/** 프로그램·회차 위쪽: 큰 아트 + 표지 대표색 → 배경 그라데이션, 왼쪽 위 글래스 ‹. 아래 내용(children)도 그라데이션 위에 놓인다. */
export function ArtHero({cover,label,badge,onBack,onMore,moreLabel='메뉴',children}:{cover:string;label:string;badge?:string;onBack:()=>void;/** 오른쪽 위 글래스 ⋯ */onMore?:(a:Anchor)=>void;moreLabel?:string;children?:React.ReactNode}){
 const moreRef=useRef<View>(null);
 return <View style={s.bleed}>
  <ArtBackdrop soft tint={coverTint(cover)} style={s.backdrop}>
   <View style={s.top}><GlassButton icon="chevron-back" label="뒤로" onPress={onBack}/>{onMore?<View ref={moreRef} collapsable={false}><GlassButton icon="ellipsis-horizontal" label={moreLabel} onPress={()=>measureAnchor(moreRef,onMore)}/></View>:null}</View>
   <View style={s.art}><RadioCover id={cover} label={label} badge={badge}/></View>
   <View style={s.body}>{children}</View>
  </ArtBackdrop>
 </View>;
}
const s=StyleSheet.create({
 bleed:{marginHorizontal:-16},backdrop:{flex:0,paddingBottom:16},
 top:{flexDirection:'row',justifyContent:'space-between',paddingHorizontal:16,paddingTop:4},
 art:{alignItems:'center',paddingTop:8,paddingBottom:18},body:{paddingHorizontal:16,gap:10},
});
