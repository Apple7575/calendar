import React,{useState} from 'react';
import {Image,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {LongProgram} from '../../lib/longRadio';
import {RADIO_PODCAST_RATES} from './radioPodcast';
import {useTheme} from '../../theme/ThemeContext';
import {ExperienceModal} from './ExperienceModal';
import {CloseControl} from './CloseControl';
import {Icon} from './ui';

export function RadioIconButton({label,icon,onPress,disabled=false,primary=false,size=48}:{label:string;icon:React.ComponentProps<typeof Icon>['name'];onPress:()=>void;disabled?:boolean;primary?:boolean;size?:number}){
 const {colors:c,isDark}=useTheme();
 if(icon==='close')return <CloseControl onPress={onPress} accessibilityLabel={label} disabled={disabled}/>;
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[s.icon,{width:size,minHeight:size,borderRadius:size/2,backgroundColor:primary?c.primary:c.primarySoft,opacity:disabled?0.4:1}]}>
  <Icon name={icon} size={primary?30:23} color={primary?(isDark?c.background:c.white):c.text}/>
 </Pressable>;
}
export function PodcastCover({large=false,mini=false}:{large?:boolean;mini?:boolean}){
 const {colors:c}=useTheme();
 return <View accessible accessibilityLabel="루틴 친구들 긴 라디오 표지" style={[s.cover,{backgroundColor:c.primarySoft},large?s.large:mini?s.mini:s.art]}>
  {large?<><Text style={[s.eyebrow,{color:c.primary}]}>ROUTINE FRIENDS / JAPANESE</Text><Text style={[s.coverTitle,{color:c.text}]}>오늘의{ '\n' }긴 라디오</Text></>:null}
  <Image source={require('../../../assets/radio/podcast-cover-cat.png')} style={large?s.heroCat:mini?s.miniCat:s.cat} resizeMode="contain" accessible={false}/>
 </View>;
}
/** Native RN popup, registered with the shared modal host; no HTML select or separate audio state. */
export function RadioRatePicker({rate,onChange,disabled=false}:{rate:number;onChange:(rate:number)=>void;disabled?:boolean}){
 const {colors:c}=useTheme(),[open,setOpen]=useState(false);
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel="재생 배속" accessibilityHint="배속 선택 목록을 열어요" accessibilityValue={{text:`${rate}배`}} accessibilityState={{expanded:open,disabled}} disabled={disabled} onPress={()=>setOpen(true)} style={[s.rate,{borderColor:c.border,backgroundColor:c.card}]}><Text style={{color:c.text,fontWeight:'700'}}>{rate}×</Text><Icon name="chevron-down" size={14} color={c.textMuted}/></Pressable>
  {open?<ExperienceModal transparent animationType="slide" supportedOrientations={['portrait','landscape']} onRequestClose={()=>setOpen(false)}>
   <View style={s.scrim}><SafeAreaView edges={['bottom','left','right']} accessibilityViewIsModal style={[s.rateSheet,{backgroundColor:c.surface}]}>
    <Text accessibilityRole="header" style={{color:c.text,fontSize:21,fontWeight:'700'}}>재생 배속</Text>
    <ScrollView>{RADIO_PODCAST_RATES.map(value=><Pressable key={value} accessibilityRole="radio" accessibilityLabel={`${value}배`} accessibilityState={{checked:value===rate}} onPress={()=>{onChange(value);setOpen(false)}} style={[s.option,{borderColor:c.border}]}><Text style={{color:c.text,fontSize:18}}>{value}×</Text>{rate===value?<Icon name="checkmark" size={22} color={c.primary}/>:null}</Pressable>)}</ScrollView>
    <Pressable accessibilityRole="button" accessibilityLabel="배속 선택 취소" onPress={()=>setOpen(false)} style={s.option}><Text style={{color:c.text,fontSize:17}}>취소</Text></Pressable>
   </SafeAreaView></View>
  </ExperienceModal>:null}
 </>;
}
export function RadioEpisodeMeta({program}:{program:LongProgram}){
 const {colors:c}=useTheme();return <Text style={{color:c.textMuted,fontSize:13,lineHeight:21}}>{program.sentences.length}{program.unit??'문장'}{program.durationSeconds?` · 약 ${Math.round(program.durationSeconds/60)}분`:''}</Text>;
}
const s=StyleSheet.create({
 icon:{alignItems:'center',justifyContent:'center',flexShrink:0},cover:{borderRadius:12,overflow:'hidden',alignSelf:'center'},large:{width:'100%',height:275,padding:22,marginBottom:20},art:{width:218,height:218,alignItems:'center',justifyContent:'center',marginVertical:16},mini:{width:46,height:46,alignItems:'center',justifyContent:'center'},cat:{height:158,width:140},miniCat:{width:40,height:40},heroCat:{position:'absolute',right:20,bottom:8,width:132,height:165},eyebrow:{fontSize:11,fontWeight:'700',letterSpacing:1.3},coverTitle:{fontSize:42,lineHeight:44,fontWeight:'800',letterSpacing:-1.5,marginTop:15},rate:{minHeight:48,minWidth:65,borderRadius:12,borderWidth:1,paddingHorizontal:8,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},scrim:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,.45)'},rateSheet:{padding:24,paddingBottom:34,borderTopLeftRadius:20,borderTopRightRadius:20,maxHeight:'85%',gap:12},option:{minHeight:50,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth},
});
