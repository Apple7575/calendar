import React,{useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {LongProgram} from '../../lib/longRadio';
import {RADIO_PODCAST_RATES} from './radioPodcast';
import {useTheme} from '../../theme/ThemeContext';
import {ExperienceModal} from './ExperienceModal';
import {CloseControl} from './CloseControl';
import {Icon} from './ui';

export function RadioIconButton({label,icon,onPress,disabled=false,primary=false,size=48}:{label:string;icon:React.ComponentProps<typeof Icon>['name'];onPress:()=>void;disabled?:boolean;primary?:boolean;size?:number}){
 const {colors:c,isDark}=useTheme();
 // Same round, filled footprint as the neighbouring radio buttons; the shared CloseControl keeps its own touch/a11y.
 if(icon==='close')return <View style={[s.icon,{width:size,height:size,borderRadius:size/2,backgroundColor:c.primarySoft,opacity:disabled?0.4:1}]}><CloseControl onPress={onPress} accessibilityLabel={label} disabled={disabled} color={c.text}/></View>;
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[s.icon,{width:size,minHeight:size,borderRadius:size/2,backgroundColor:primary?c.primary:c.primarySoft,opacity:disabled?0.4:1}]}>
  <Icon name={icon} size={primary?30:23} color={primary?(isDark?c.background:c.white):c.text}/>
 </Pressable>;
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
 const {colors:c}=useTheme();return <Text lineBreakStrategyIOS="hangul-word" style={{color:c.textMuted,fontSize:13,lineHeight:21}}>{program.sentences.length}{program.unit??'문장'}{program.durationSeconds?` · 약 ${Math.round(program.durationSeconds/60)}분`:''}</Text>;
}
const s=StyleSheet.create({
 icon:{alignItems:'center',justifyContent:'center',flexShrink:0},rate:{minHeight:48,minWidth:65,borderRadius:12,borderWidth:1,paddingHorizontal:8,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},scrim:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(0,0,0,.45)'},rateSheet:{padding:24,paddingBottom:34,borderTopLeftRadius:20,borderTopRightRadius:20,maxHeight:'85%',gap:12},option:{minHeight:50,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth},
});
