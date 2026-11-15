import React,{ReactNode,useEffect,useRef} from 'react';
import {Animated,Text,View,type ViewProps} from 'react-native';
import {useTheme} from '../../theme/ThemeContext';
import {colorRoles} from '../../theme/roles';
import {Icon} from './ui';
import {useReducedMotion} from './motion';

// 11/14 대표님이 고른 B안 '입장 체크 · 입장권': 입장 체크 화면과 받은 창을 표(티켓) 모양으로 그린다. 동작은 그대로다.
const NOTCH=26;

/** The tear line of a ticket: dashes across, with a round bite out of each edge. `inset` is the parent's side padding. */
export function TicketTear({inset,color}:{inset:number;color?:string}){
 const {colors:c}=useTheme(),line=color??c.border;
 return <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{height:NOTCH,marginHorizontal:-inset,justifyContent:'center'}}>
  <View style={{flexDirection:'row',gap:5,paddingHorizontal:NOTCH/2+8}}>{Array.from({length:22},(_,i)=><View key={i} style={{flex:1,height:2,borderRadius:1,backgroundColor:line}}/>)}</View>
  <View style={{position:'absolute',left:-NOTCH/2,top:0,width:NOTCH,height:NOTCH,borderRadius:NOTCH/2,backgroundColor:c.background}}/>
  <View style={{position:'absolute',right:-NOTCH/2,top:0,width:NOTCH,height:NOTCH,borderRadius:NOTCH/2,backgroundColor:c.background}}/>
 </View>;
}

/** A card-coloured ticket. Touch handlers and accessibility props pass through to the outer view. */
export function TicketCard({children,highlight=false,padding=22,style,...rest}:ViewProps&{children:ReactNode;highlight?:boolean;padding?:number}){
 const {colors:c}=useTheme();
 return <View {...rest} style={[{borderRadius:24,backgroundColor:c.card,borderWidth:highlight?2:1,borderColor:highlight?c.primary:c.border,padding},style]}>{children}</View>;
}

/** The ten seconds of the two-finger hold, one slot per second. */
export function HoldSlots({filled,total}:{filled:number;total:number}){
 const {colors:c}=useTheme();
 return <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{flexDirection:'row',gap:4}}>
  {Array.from({length:total},(_,i)=><View key={i} style={{flex:1,height:8,borderRadius:4,backgroundColor:i<filled?c.primary:c.border}}/>)}
 </View>;
}

const BARS=[2,1,3,1,2,3,1,1,2,1,3,2,1,2,1,3];
/** The received pass: a green front with the minutes and an issued stamp, then the rules under the tear line. */
export function PassTicket({minutes,rules}:{minutes:number;rules:[string,string]}){
 const theme=useTheme(),{colors:c}=theme,role=colorRoles(theme),on=role.primary.on,reduced=useReducedMotion();
 const rise=useRef(new Animated.Value(reduced?1:0)).current;
 useEffect(()=>{if(reduced){rise.setValue(1);return;}const a=Animated.timing(rise,{toValue:1,duration:520,useNativeDriver:true});a.start();return()=>a.stop();},[rise,reduced]);
 return <Animated.View testID="pass-ticket" accessible accessibilityLabel={`${minutes}분 입장권. ${rules.join(' ')}`}
  style={{opacity:rise,transform:[{translateY:rise.interpolate({inputRange:[0,1],outputRange:[16,0]})}],shadowColor:'#000',shadowOpacity:0.12,shadowRadius:18,shadowOffset:{width:0,height:10}}}>
  <View style={{backgroundColor:c.primary,borderTopLeftRadius:26,borderTopRightRadius:26,paddingHorizontal:22,paddingTop:22,paddingBottom:26,overflow:'hidden'}}>
   <View style={{flexDirection:'row',justifyContent:'space-between'}}>
    <Text style={{color:on,opacity:.85,fontSize:12,fontWeight:'800',letterSpacing:1.5}}>입장권</Text>
    <Text style={{color:on,opacity:.85,fontSize:12,fontWeight:'800',letterSpacing:1.5}}>제한 앱</Text>
   </View>
   <View style={{position:'absolute',right:20,top:50,width:74,height:74,borderRadius:37,borderWidth:2,borderColor:on,opacity:.55,alignItems:'center',justifyContent:'center',transform:[{rotate:'-14deg'}]}}>
    <View style={{position:'absolute',top:5,left:5,right:5,bottom:5,borderRadius:32,borderWidth:1,borderStyle:'dashed',borderColor:on}}/>
    <Text style={{color:on,fontSize:15,fontWeight:'900',letterSpacing:1}}>발급</Text>
   </View>
   <View style={{flexDirection:'row',alignItems:'baseline',gap:4,marginTop:34}}>
    <Text style={{color:on,fontSize:96,lineHeight:100,fontWeight:'800',letterSpacing:-4,fontVariant:['tabular-nums']}}>{minutes}</Text>
    <Text style={{color:on,fontSize:30,fontWeight:'800'}}>분</Text>
   </View>
   <Text style={{color:on,opacity:.85,fontSize:15,fontWeight:'700',marginTop:6}}>최대 사용 시간</Text>
  </View>
  <View style={{backgroundColor:c.card,paddingHorizontal:22}}><TicketTear inset={22}/></View>
  <View style={{backgroundColor:c.card,borderBottomLeftRadius:26,borderBottomRightRadius:26,paddingHorizontal:22,paddingTop:6,paddingBottom:20,flexDirection:'row',alignItems:'flex-end',gap:14}}>
   <View style={{flex:1,gap:8}}>
    {rules.map((rule,i)=><View key={rule} style={{flexDirection:'row',gap:6,alignItems:'flex-start'}}><Icon name={i===0?'time-outline':'lock-closed-outline'} size={17} color={role.primary.ink}/><Text style={{flex:1,color:c.text,fontSize:13,lineHeight:20,fontWeight:'500'}}>{rule}</Text></View>)}
   </View>
   <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{flexDirection:'row',gap:2,height:44,opacity:.7}}>
    {BARS.map((w,i)=><View key={i} style={{width:w,backgroundColor:c.text}}/>)}
   </View>
  </View>
 </Animated.View>;
}
