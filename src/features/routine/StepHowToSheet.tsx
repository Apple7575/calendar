import React from 'react';
import {PixelRatio,ScrollView,Text,View} from 'react-native';
import {ExperienceModal as Modal} from './ExperienceModal';
import {SvgXml} from 'react-native-svg';
import {howToPictureSize} from '../../lib/stepHowTo';
import type {HowToCut} from '../../lib/stepHowToArt';
import {Copy,Link} from './ui';

type Colors={card:string;text:string;textMuted:string;border:string;primary:string};
/** BL-98: three pictures in one sheet. Opens only when the lead taps [방법 보기]; closing leaves the timer and progress as they were. */
export function StepHowToSheet({visible,title,cuts,colors:c,onClose}:{visible:boolean;title:string;cuts:HowToCut[];colors:Colors;onClose:()=>void}){
 const size=howToPictureSize(PixelRatio.getFontScale());
 return <Modal supportedOrientations={['portrait','landscape']} visible={visible} transparent animationType="fade" onRequestClose={onClose}>
  <View style={{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(20,30,30,0.4)'}}>
   <View testID="how-to-sheet" style={{backgroundColor:c.card,borderTopLeftRadius:30,borderTopRightRadius:30,padding:24,maxHeight:'80%',gap:14}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text accessibilityRole="header" style={{color:c.text,fontSize:21,fontWeight:'800',flex:1}}>{title}</Text><Link label="닫기" onPress={onClose}/></View>
    <ScrollView contentContainerStyle={{gap:14}}>
     {cuts.map((cut,n)=><View key={cut.id} style={{flexDirection:'row',alignItems:'center',gap:14}}>
      <SvgXml xml={cut.svg} width={size} height={size} color={c.text} accessibilityLabel={cut.label}/>
      <View style={{width:28,height:28,borderRadius:14,borderWidth:1.5,borderColor:c.primary,alignItems:'center',justifyContent:'center'}}><Text style={{color:c.text,fontWeight:'800'}}>{n+1}</Text></View>
      <Text style={{color:c.text,fontSize:17,fontWeight:'700',flex:1}}>{cut.label}</Text>
     </View>)}
     <Copy variant="caption" muted>보기만 하는 그림이에요. 완료나 보상과는 상관없어요.</Copy>
    </ScrollView>
   </View>
  </View>
 </Modal>;
}
