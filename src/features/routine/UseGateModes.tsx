import React from 'react';
import {Pressable,View} from 'react-native';
import {useTheme} from '../../theme/ThemeContext';
import {control,radii,space} from '../../theme/tokens';
import {Copy} from './ui';

/** Gate-only segments: 48pt targets that grow with the labels. No shared component changes. */
export function UseGateModes<T extends string>({items,value,onChange,disabled=false}:{items:{id:T;label:string}[];value:T;onChange:(id:T)=>void;disabled?:boolean}){
 const {colors:c}=useTheme();
 return <View accessibilityRole="tablist" style={{flexDirection:'row',padding:space.xxs,gap:space.xxs,borderRadius:radii.control,backgroundColor:c.inputBg}}>
  {items.map(item=><Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{selected:value===item.id,disabled}} disabled={disabled} onPress={()=>{if(value!==item.id)onChange(item.id)}} style={{flex:1,minHeight:control.compact,padding:space.xs,borderRadius:radii.chip,justifyContent:'center',alignItems:'center',backgroundColor:value===item.id?c.card:'transparent',borderWidth:1,borderColor:value===item.id?c.border:'transparent'}}>
   <Copy variant="label" muted={value!==item.id} style={{textAlign:'center'}}>{item.label}</Copy>
  </Pressable>)}
 </View>;
}
