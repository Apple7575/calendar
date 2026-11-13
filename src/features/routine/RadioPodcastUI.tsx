import React,{useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Switch,Text,View} from 'react-native';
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
  {open?<ExperienceModal trailName="배속" transparent animationType="slide" supportedOrientations={['portrait','landscape']} onRequestClose={()=>setOpen(false)}>
   <View style={s.scrim}><SafeAreaView edges={['bottom','left','right']} accessibilityViewIsModal style={[s.rateSheet,{backgroundColor:c.surface}]}>
    <Text accessibilityRole="header" style={{color:c.text,fontSize:21,fontWeight:'700'}}>재생 배속</Text>
    <ScrollView>{RADIO_PODCAST_RATES.map(value=><Pressable key={value} accessibilityRole="radio" accessibilityLabel={`${value}배`} accessibilityState={{checked:value===rate}} onPress={()=>{onChange(value);setOpen(false)}} style={[s.option,{borderColor:c.border}]}><Text style={{color:c.text,fontSize:18}}>{value}×</Text>{rate===value?<Icon name="checkmark" size={22} color={c.primary}/>:null}</Pressable>)}</ScrollView>
    <Pressable accessibilityRole="button" accessibilityLabel="배속 선택 취소" onPress={()=>setOpen(false)} style={s.option}><Text style={{color:c.text,fontSize:17}}>취소</Text></Pressable>
   </SafeAreaView></View>
  </ExperienceModal>:null}
 </>;
}
/** 대본 보기 설정(한글 뜻·읽기·큰 글자). 재생바의 설정 버튼으로 연다. 토글 색은 앱 기본(켜짐 = primary). */
export function RadioViewSettings({showKo,onKo,showReading,onReading,large,onLarge}:{showKo:boolean;onKo:(v:boolean)=>void;showReading?:boolean;onReading?:(v:boolean)=>void;large:boolean;onLarge:(v:boolean)=>void}){
 const {colors:c}=useTheme(),[open,setOpen]=useState(false);
 const row=(label:string,value:boolean,onChange:(v:boolean)=>void)=><View key={label} style={[s.option,{borderColor:c.border}]}><Text style={{color:c.text,fontSize:18}}>{label}</Text><Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{true:c.primary,false:c.border}}/></View>;
 return <>
  <RadioIconButton label="보기 설정" icon="options-outline" onPress={()=>setOpen(true)}/>
  {open?<ExperienceModal trailName="보기 설정" transparent animationType="slide" supportedOrientations={['portrait','landscape']} onRequestClose={()=>setOpen(false)}>
   <View style={s.scrim}><Pressable accessibilityLabel="보기 설정 닫기" style={StyleSheet.absoluteFill} onPress={()=>setOpen(false)}/><SafeAreaView edges={['bottom','left','right']} accessibilityViewIsModal style={[s.rateSheet,{backgroundColor:c.surface}]}>
    <Text accessibilityRole="header" style={{color:c.text,fontSize:21,fontWeight:'700'}}>보기 설정</Text>
    {row('한글 뜻 보기',showKo,onKo)}
    {onReading?row('읽기 보기',!!showReading,onReading):null}
    {row('큰 글자',large,v=>{onLarge(v);setOpen(false)})}
    <Pressable accessibilityRole="button" accessibilityLabel="보기 설정 닫기" onPress={()=>setOpen(false)} style={s.option}><Text style={{color:c.text,fontSize:17}}>닫기</Text></Pressable>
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
