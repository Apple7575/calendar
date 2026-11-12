import React,{useContext,useState} from 'react';
import {View} from 'react-native';
import {CharacterPeek} from './ui';
import {HomeBookmarkPresentation} from './HomeBookmarkPresentation';
import {HOME_CAT} from '../../lib/homeNowCard';

/** Fit to the measured card column, while retaining the approved per-animal transforms. */
/** HOME_CAT marks the home friend's place on the home cards: it shows the 홈 friend chosen in settings. */
export function HomeBookmarkFriend(given:React.ComponentProps<typeof CharacterPeek>){
 const props=given.character===HOME_CAT&&!given.scene?{...given,character:undefined,scene:'home' as const}:given;
 const {compact}=useContext(HomeBookmarkPresentation),[width,setWidth]=useState(120);
 if(!compact)return <CharacterPeek {...props}/>;
 return <View onLayout={event=>setWidth(event.nativeEvent.layout.width)} style={{alignSelf:'stretch'}}><CharacterPeek {...props} fixedSize={Math.min(260,Math.max(1,width))} topCrop={0}/></View>;
}
