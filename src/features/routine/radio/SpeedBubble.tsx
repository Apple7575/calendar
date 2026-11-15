import React,{useRef,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {RADIO_PODCAST_RATES} from '../radioPodcast';
import {GlassPopover,measureAnchor,type Anchor} from './GlassPopover';

const rateText=(v:number)=>`${v}×`;

/** 6. 재생 속도: 1× 버튼, 누르면 바로 위 글래스 말풍선에 속도 동그라미 한 줄(고른 것은 밝은 원). 바깥을 누르면 닫힘. */
export function SpeedBubble({rate,onChange,disabled=false}:{rate:number;onChange:(rate:number)=>void;disabled?:boolean}){
 const [open,setOpen]=useState(false),[anchor,setAnchor]=useState<Anchor>(null),ref=useRef<View>(null);
 const show=()=>measureAnchor(ref,a=>{setAnchor(a);setOpen(true)});
 return <>
  <View ref={ref} collapsable={false}>
   <Pressable accessibilityRole="button" accessibilityLabel="재생 배속" accessibilityHint="배속을 고르는 말풍선을 열어요" accessibilityValue={{text:`${rate}배`}} accessibilityState={{expanded:open,disabled}} disabled={disabled} onPress={show} hitSlop={6} style={({pressed})=>[s.trigger,{opacity:disabled?.4:pressed?.6:1}]}>
    <Text style={s.triggerText}>{rateText(rate)}</Text>
   </Pressable>
  </View>
  <GlassPopover open={open} onClose={()=>setOpen(false)} anchor={anchor} place="above" align="left" width={256} label="배속">
   <View style={s.body}>
    <View style={s.row}>{RADIO_PODCAST_RATES.map(value=>{const on=value===rate;return <Pressable key={value} accessibilityRole="radio" accessibilityLabel={`${value}배`} accessibilityState={{checked:on}} onPress={()=>{onChange(value);setOpen(false)}} style={[s.dot,on?s.on:null]}>
     <Text style={[s.dotText,on?{color:'#111'}:null]}>{on?rateText(value):String(value)}</Text>
    </Pressable>})}</View>
    <Text style={s.hint}>바깥을 누르면 닫혀요</Text>
   </View>
  </GlassPopover>
 </>;
}
const s=StyleSheet.create({
 trigger:{minWidth:44,minHeight:44,justifyContent:'center'},triggerText:{color:'rgba(255,255,255,0.85)',fontSize:17,fontWeight:'600'},
 body:{padding:12},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
 dot:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.1)'},
 on:{width:46,height:46,borderRadius:23,backgroundColor:'rgba(255,255,255,0.85)'},
 dotText:{color:'#FFFFFF',fontSize:13,fontWeight:'600'},hint:{marginTop:8,textAlign:'center',fontSize:11,color:'rgba(235,235,245,0.6)'},
});
