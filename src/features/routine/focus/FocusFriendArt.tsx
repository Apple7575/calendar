import React from 'react';
import {Image,StyleSheet,View} from 'react-native';
import {displayPoster} from '../animalPosters';
import {resolveFriend} from '../animalCast';
import {useFriendCast} from '../../../lib/animalPreference';

/** 집중 장면 친구(기본 검은 고양이, 설정 › 장면별 친구)의 정지 그림을 작은 네모 안에. 움직이는 친구는 타이머에만 있다. */
export function FocusFriendArt({size=64,radius}:{size?:number;radius?:number}){
 const cast=useFriendCast(),friend=resolveFriend({scene:'focus'},'A31',cast);
 return <View accessible accessibilityRole="image" accessibilityLabel="집중 친구" style={[s.art,{width:size,height:size,borderRadius:radius??Math.round(size*.19)}]}>
  <Image source={displayPoster(friend)} accessible={false} resizeMode="cover" style={{width:'100%',height:'100%',transform:[{scale:1.7},{translateY:-size*.04}]}}/>
 </View>;
}

const s=StyleSheet.create({art:{overflow:'hidden',backgroundColor:'#22301A',alignItems:'center',justifyContent:'center'}});
