import React from 'react';
import {View} from 'react-native';
import Svg,{Path} from 'react-native-svg';

/** Paint only inside the selected tab's existing hit box; neighbouring tab colours stay untouched. */
export function HomeBookmarkSelectedSurface({color,width,topFlush}:{color:string;width:number;topFlush:boolean}){
 const height=76,join=12,outer=22,k=.55228475,top=topFlush?0:join,bottom=height-join;
 const start=topFlush?`M 0 0 H ${width-outer}`:`M 0 0 C 0 ${join*k} ${join*(1-k)} ${join} ${join} ${join} H ${width-outer}`;
 const path=`${start} C ${width-outer+outer*k} ${top} ${width} ${top+outer*(1-k)} ${width} ${top+outer} V ${bottom-outer} C ${width} ${bottom-outer+outer*k} ${width-outer+outer*k} ${bottom} ${width-outer} ${bottom} H ${join} C ${join*(1-k)} ${bottom} 0 ${height-join*k} 0 ${height} Z`;
 return <View testID="home-bookmark-selected-surface" pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{position:'absolute',top:0,right:0,bottom:0,left:0}}>
  <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" accessible={false}><Path d={path} fill={color}/></Svg>
 </View>;
}
