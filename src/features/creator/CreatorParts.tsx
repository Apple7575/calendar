import React from 'react';
import {ActivityIndicator,Pressable,ScrollView,Text,View,type StyleProp,type ViewStyle} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {OK,ON_PINK,PINK,PINK_SOFT,WARN,radius,size,type,useCreatorColors,type CreatorColors} from './creatorStyle';
import type {ScriptKind} from './creatorModel';

type IconName=React.ComponentProps<typeof Ionicons>['name'];

export function NavBar({title,icon='chevron-back',label='뒤로',onBack,right}:{title?:string;icon?:IconName;label?:string;onBack:()=>void;right?:React.ReactNode}){
 const c=useCreatorColors();
 return <View style={{height:48,flexDirection:'row',alignItems:'center',paddingHorizontal:8}}>
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onBack} hitSlop={8} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}>
   <Ionicons name={icon} size={24} color={c.text}/>
  </Pressable>
  <Text accessibilityRole="header" numberOfLines={1} style={[type.body,{flex:1,textAlign:'center',color:c.text}]}>{title??''}</Text>
  <View style={{width:44,alignItems:'center'}}>{right}</View>
 </View>;
}

/** 위 막대 + 스크롤 + 아래에 떠 있는 버튼 줄. */
export function CreatorScreen({nav,children,floating,scrollRef}:{nav:React.ReactNode;children:React.ReactNode;floating?:React.ReactNode;scrollRef?:React.Ref<ScrollView>}){
 const c=useCreatorColors(),insets=useSafeAreaInsets();
 return <View style={{flex:1,backgroundColor:c.bg,paddingTop:insets.top}}>
  {nav}
  <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:size.gutter,paddingBottom:(floating?120:32)+insets.bottom}}>{children}</ScrollView>
  {floating?<View style={{position:'absolute',left:0,right:0,bottom:0,paddingHorizontal:size.gutter,paddingTop:12,paddingBottom:Math.max(insets.bottom,12),backgroundColor:c.bg,borderTopWidth:1,borderTopColor:c.line}}>{floating}</View>:null}
 </View>;
}

export function Button({label,icon,onPress,kind='pri',small,disabled,busy,style,accessibilityLabel}:{label:string;icon?:IconName;onPress:()=>void;kind?:'pri'|'sec'|'txt';small?:boolean;disabled?:boolean;busy?:boolean;style?:StyleProp<ViewStyle>;accessibilityLabel?:string}){
 const c=useCreatorColors(),ink=kind==='pri'?ON_PINK:c.text;
 return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel??label} accessibilityState={{disabled:!!disabled||!!busy,busy:!!busy}} disabled={disabled||busy} onPress={onPress}
  style={({pressed})=>[{height:small?size.buttonS:size.buttonL,borderRadius:radius.button,paddingHorizontal:small?14:20,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,
   backgroundColor:kind==='pri'?PINK:kind==='sec'?(pressed?c.line:c.pressed):'transparent',opacity:disabled?0.45:pressed&&kind!=='sec'?0.85:1},style]}>
  {busy?<ActivityIndicator color={ink}/>:icon?<Ionicons name={icon} size={small?16:19} color={ink}/>:null}
  <Text numberOfLines={1} style={[small?{fontSize:14,fontWeight:'600'}:{fontSize:17,fontWeight:'700'},{color:ink}]}>{label}</Text>
 </Pressable>;
}

export function Tile({icon,tone}:{icon:IconName;tone?:'pink'}){
 const c=useCreatorColors();
 return <View style={{width:size.tile,height:size.tile,borderRadius:radius.tile,alignItems:'center',justifyContent:'center',backgroundColor:tone==='pink'?PINK_SOFT:c.pressed}}>
  <Ionicons name={icon} size={19} color={tone==='pink'?PINK:c.text2}/>
 </View>;
}

/** 목록 한 줄(카드 대신 줄 + 가는 선). */
export function Row({icon,title,subtitle,value,right,onPress,first,accessibilityLabel,children}:{icon?:IconName;title:string;subtitle?:React.ReactNode;value?:string;right?:React.ReactNode;onPress?:()=>void;first?:boolean;accessibilityLabel?:string;children?:React.ReactNode}){
 const c=useCreatorColors();
 const body=<>
  {icon?<Tile icon={icon}/>:null}
  <View style={{flex:1,minWidth:0}}>
   <Text style={[type.body,{color:c.text}]}>{title}</Text>
   {typeof subtitle==='string'?<Text style={[type.caption,{color:c.text2}]}>{subtitle}</Text>:subtitle??null}
   {children}
  </View>
  {value?<Text style={[type.body,{color:c.text,fontVariant:['tabular-nums']}]}>{value}</Text>:null}
  {right!==undefined?right:onPress?<Ionicons name="chevron-forward" size={18} color={c.text3}/>:null}
 </>;
 const style={flexDirection:'row' as const,alignItems:'center' as const,gap:12,minHeight:size.row,paddingVertical:10,borderTopWidth:first?0:1,borderTopColor:c.line};
 return onPress?<Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel??title} onPress={onPress} style={({pressed})=>[style,pressed?{backgroundColor:c.pressed}:null]}>{body}</Pressable>:<View style={style}>{body}</View>;
}

export function SectionTitle({title,detail}:{title:string;detail?:string}){
 const c=useCreatorColors();
 return <View style={{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',marginTop:24,marginBottom:4}}>
  <Text accessibilityRole="header" style={[type.heading,{color:c.text}]}>{title}</Text>
  {detail?<Text style={[type.caption,{color:c.text2}]}>{detail}</Text>:null}
 </View>;
}

export function KindBadge({kind}:{kind:ScriptKind}){
 const c=useCreatorColors(),follow=kind==='follow';
 return <View style={{flexDirection:'row',alignItems:'center',gap:4,alignSelf:'flex-start',paddingHorizontal:8,height:22,borderRadius:999,backgroundColor:c.pressed}}>
  <Ionicons name={follow?'lock-closed-outline':'create-outline'} size={12} color={c.text2}/>
  <Text style={[type.label,{color:c.text2}]}>{follow?'따라 하기 · 비공개':'내 대본'}</Text>
 </View>;
}

export function Notice({tone='info',children,icon}:{tone?:'info'|'warn'|'ok'|'error';children:React.ReactNode;icon?:IconName}){
 const c=useCreatorColors(),ink=tone==='warn'?WARN:tone==='ok'?OK:tone==='error'?'#ff5c5c':c.text2;
 return <View accessibilityRole={tone==='error'?'alert':undefined} style={{flexDirection:'row',gap:8,alignItems:'flex-start',padding:12,borderRadius:radius.field,backgroundColor:c.surface,borderWidth:1,borderColor:c.line}}>
  <Ionicons name={icon??(tone==='ok'?'checkmark-circle':tone==='info'?'information-circle-outline':'alert-circle-outline')} size={18} color={ink}/>
  <View style={{flex:1}}>{typeof children==='string'?<Text style={[type.caption,{color:c.text}]}>{children}</Text>:children}</View>
 </View>;
}

export function Chip({label,icon,on,onPress}:{label:string;icon?:IconName;on:boolean;onPress:()=>void}){
 const c=useCreatorColors();
 return <Pressable accessibilityRole="button" accessibilityState={{selected:on}} onPress={onPress} style={{height:34,paddingHorizontal:14,borderRadius:radius.chip,flexDirection:'row',alignItems:'center',gap:5,backgroundColor:on?PINK:c.pressed}}>
  {icon?<Ionicons name={icon} size={15} color={on?ON_PINK:c.text2}/>:null}
  <Text style={{fontSize:14,fontWeight:'600',color:on?ON_PINK:c.text2}}>{label}</Text>
 </Pressable>;
}

export const Label=({children}:{children:string})=>{const c=useCreatorColors();return <Text style={[type.caption,{color:c.text2,marginBottom:6}]}>{children}</Text>};
export type {CreatorColors};
