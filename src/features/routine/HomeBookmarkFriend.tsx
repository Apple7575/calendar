import React,{useContext,useState} from 'react';
import {View} from 'react-native';
import {CharacterPeek} from './ui';
import {HomeBookmarkPresentation} from './HomeBookmarkPresentation';

/** Fit to the measured card column, while retaining the approved per-animal transforms. */
export function HomeBookmarkFriend(props:React.ComponentProps<typeof CharacterPeek>){
 const {compact}=useContext(HomeBookmarkPresentation),[width,setWidth]=useState(120);
 if(!compact)return <CharacterPeek {...props}/>;
 return <View onLayout={event=>setWidth(event.nativeEvent.layout.width)} style={{alignSelf:'stretch'}}><CharacterPeek {...props} fixedSize={Math.min(260,Math.max(1,width))} topCrop={0}/></View>;
}
