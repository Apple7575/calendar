import {useTheme} from '../../theme/ThemeContext';
import {celebrationMascotSize,fitCelebrationMascot} from '../../lib/celebrationSize';
import {AnimalSharedLayer} from './AnimalSharedScene';
import type {AnimalActionId,AnimalCharacterId,SharedClipId} from './animalAssets';
import {useReducedMotion} from './motion';
import {koreanTitle} from '../../theme/tokens';
import React,{ReactNode,useState} from 'react';
import {Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {StatusBar} from 'expo-status-bar';
import {Icon,Mascot} from './ui';

/** Full-bleed celebration. Closing never changes the saved achievement or reward. */
export function CelebrationSurface({hero,effect,title,subtitle,onClose,children,footer,testID='fullscreen-celebration',milestone=false,detailedResult=false,action,character}:{title:string;subtitle?:string;onClose:()=>void;children?:ReactNode;footer:ReactNode;testID?:string;milestone?:boolean;detailedResult?:boolean;action?:AnimalActionId;character?:AnimalCharacterId;effect?:SharedClipId;hero?:ReactNode}){
 const reduced=useReducedMotion(),{width,height}=useWindowDimensions(),small=height<740,theme=useTheme(),{colors:c,isDark}=theme;
 // 다크는 앱과 같은 검은 바탕에 주요 색 제목, 라이트는 밝은 축하 바탕을 쓴다.
 const tone=isDark?{ground:c.background,title:c.primary,subtitle:c.textMuted,icon:c.text,close:c.inputBg,closePressed:c.card}:{ground:'#FFEBA0',title:'#18264E',subtitle:'#5D553C',icon:'#18264E',close:'rgba(255,255,255,0.55)',closePressed:'rgba(255,255,255,0.85)'};
 // BL-54 (Diana): with a result card the friend takes the height left after the title block and the card (min 120, max as before).
 const fitted=!!children&&!milestone&&!detailedResult&&!hero;
 const [viewport,setViewport]=useState(0),[titleH,setTitleH]=useState(0),[cardH,setCardH]=useState(0),gap=small?5:8,overlap=small?-10:-5;
 const size=fitted&&viewport>0&&cardH>0
  ?fitCelebrationMascot({viewport,used:titleH+cardH+gap*2+overlap*2+20,max:celebrationMascotSize({width,height})})
  :celebrationMascotSize({width,height,milestone,detailedResult,withCard:!!children});
 return <View testID={testID} style={{flex:1,backgroundColor:tone.ground}}>
  <AnimalSharedLayer id="celebration_effects" animated/>
  {effect&&!reduced?<AnimalSharedLayer id={effect} animated/>:null}
  <StatusBar style={isDark?'light':'dark'}/>
  <SafeAreaView style={{flex:1}} edges={['top','bottom']}>
   <View style={{height:52,paddingHorizontal:14,justifyContent:'center'}}><Pressable accessibilityRole="button" accessibilityLabel="축하 화면 닫기" accessibilityHint="완료 기록과 받은 시간은 그대로 유지돼요" onPress={onClose} hitSlop={6} style={({pressed})=>({width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:pressed?tone.closePressed:tone.close})}><Icon name="close" size={27} color={tone.icon}/></Pressable></View>
   <ScrollView style={{flex:1}} onLayout={e=>setViewport(e.nativeEvent.layout.height)} contentContainerStyle={{flexGrow:1,justifyContent:'center',alignItems:'center',paddingHorizontal:20,paddingBottom:20}} showsVerticalScrollIndicator={false}>
    <View style={{width:'100%',maxWidth:520,alignItems:'center',gap}}>
     <View onLayout={e=>setTitleH(e.nativeEvent.layout.height)} style={{alignSelf:'stretch',alignItems:'center',gap}}>
     <Text accessibilityRole="header" {...koreanTitle.props} style={{...koreanTitle.style,color:tone.title,fontSize:small?29:36,lineHeight:small?37:45,fontWeight:'900',textAlign:'center',letterSpacing:-1.1}}>{title}</Text>
     {subtitle?<Text style={{color:tone.subtitle,fontSize:14,lineHeight:21,textAlign:'center',fontWeight:'600'}}>{subtitle}</Text>:null}
     </View>
     <View style={{alignItems:'center',marginVertical:overlap}}>{hero??<Mascot character={character} scene={character?undefined:'reward'} size={size} action={action??(milestone?'A35':'A25')}/>}</View>
     {children?<View onLayout={e=>setCardH(e.nativeEvent.layout.height)} style={{alignSelf:'stretch',alignItems:'center'}}>{children}</View>:null}
    </View>
   </ScrollView>
   <View style={{width:'100%',maxWidth:520,alignSelf:'center',paddingHorizontal:20,paddingTop:8,paddingBottom:10,gap:4}}>{footer}</View>
  </SafeAreaView>
 </View>;
}
export function CelebrationLink({label,onPress}:{label:string;onPress:()=>void}){const {colors:c,isDark}=useTheme();return <Pressable accessibilityRole="button" onPress={onPress} style={{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:8}}><Text style={{color:isDark?c.text:'#243552',fontSize:15,fontWeight:'700',textAlign:'center'}}>{label}</Text></Pressable>}
