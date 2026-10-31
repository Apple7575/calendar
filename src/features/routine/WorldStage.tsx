import React,{ReactNode} from 'react';
import {ImageBackground,View} from 'react-native';
import {BoriActor} from './BoriActor';
import {ActingId} from './actingAssets';
export const worldImages={garden:require('../../../assets/bori/world-v3/garden.png'),roomDay:require('../../../assets/bori/world-v3/room-day.png'),roomNight:require('../../../assets/bori/world-v3/room-night.png'),bedDay:require('../../../assets/bori/world-v3/bedroom-day.png'),bedNight:require('../../../assets/bori/world-v3/bedroom-night.png'),deskDay:require('../../../assets/bori/world-v3/desk-day.png'),deskNight:require('../../../assets/bori/world-v3/desk-night.png'),studyWin:require('../../../assets/bori/world-v3/celebrate-study.png'),smallWin:require('../../../assets/bori/world-v3/celebrate-small.png')};
export function WorldStage({place,scene,height=300,size=230,children,onPress}:{place:keyof typeof worldImages;scene:ActingId;height?:number;size?:number;children?:ReactNode;onPress?:()=>void}){
 return <ImageBackground imageStyle={{width:'100%',height:'100%'}} testID={`world-${place}`} source={worldImages[place]} resizeMode="cover" style={{height,overflow:'hidden',borderRadius:16,justifyContent:'flex-end',alignItems:'center'}}><View style={{position:'absolute',bottom:place.startsWith('room')?height*.08:place.startsWith('desk')?height*.03:0}}><BoriActor scene={scene} size={size} onPress={onPress}/></View>{children}</ImageBackground>;
}
export function routineAct(title:string):ActingId{
 if(/이불|침대/.test(title))return 'B11';if(/양치|치아/.test(title))return 'B12';if(/씻|세수|샤워/.test(title))return 'B13';if(/약|영양제/.test(title))return 'B14';if(/명상|호흡/.test(title))return 'B16';if(/책|독서|읽기/.test(title))return 'B17';if(/일기|글|기록/.test(title))return 'B18';if(/정리|청소/.test(title))return 'B19';if(/준비|가방/.test(title))return 'B20';if(/운동|스트레칭/.test(title))return 'B15';if(/공부|학습/.test(title))return 'B36';if(/휴식|잠|쉬기/.test(title))return 'B45';return 'B60';
}
