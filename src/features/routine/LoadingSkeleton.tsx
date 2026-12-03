import React from 'react';
import {Text,View} from 'react-native';
import {useTheme} from '../../theme/ThemeContext';

type Shape='study'|'list'|'video';

export function LoadingSkeleton({label,title,shape='list'}:{label:string;title?:string;shape?:Shape}){
 const {colors:c}=useTheme();
 return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityLiveRegion="polite" testID="loading-skeleton" style={{gap:14}}>
  {title?<Text style={{color:c.text,fontSize:26,fontWeight:'800'}}>{title}</Text>:null}
  <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{gap:12}}>
   {shape==='study'?<>
    <View style={{height:38,borderRadius:12,backgroundColor:c.inputBg}}/>
    <View style={{height:120,borderRadius:16,backgroundColor:c.card,padding:16,gap:12}}>
     <View style={{height:17,width:'38%',borderRadius:5,backgroundColor:c.inputBg}}/>
     <View style={{height:8,borderRadius:4,backgroundColor:c.inputBg}}/>
     <View style={{height:34,borderRadius:8,backgroundColor:c.inputBg}}/>
    </View>
   </>:null}
   {[0,1,2].map(i=><View key={i} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:64,padding:8,borderRadius:12,backgroundColor:c.card}}>
    <View style={{width:shape==='video'?86:48,height:46,borderRadius:8,backgroundColor:c.inputBg}}/>
    <View style={{flex:1,gap:8}}>
     <View style={{width:i===1?'68%':'80%',height:12,borderRadius:4,backgroundColor:c.inputBg}}/>
     <View style={{width:'44%',height:8,borderRadius:4,backgroundColor:c.inputBg}}/>
    </View>
   </View>)}
  </View>
 </View>;
}
