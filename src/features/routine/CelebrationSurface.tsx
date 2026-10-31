import React,{ReactNode} from 'react';
import {Animated,ImageBackground,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {StatusBar} from 'expo-status-bar';
import {Icon,Mascot} from './ui';
import {BoriActor} from './BoriActor';
import {ActingId} from './actingAssets';
import {worldImages} from './WorldStage';
import {useReducedMotion} from './motion';
import {tapLight} from '../../lib/haptics';
export type CelebrationVariant='morning'|'study'|'small'|'upgrade'|'workout'|'evening';

/** Full-bleed celebration. Closing never changes the saved achievement or reward. */
export function CelebrationSurface({title,subtitle,onClose,children,footer,testID='fullscreen-celebration',milestone=false,variant='morning'}:{title:string;subtitle?:string;onClose:()=>void;children?:ReactNode;footer:ReactNode;testID?:string;milestone?:boolean;variant?:CelebrationVariant}){
 const {width,height}=useWindowDimensions(),small=height<740;
 const size=Math.min(360,width-32,Math.max(175,height*(milestone ? .43 : .34)));
 const blue=variant==='study',green=variant==='small',ink=blue||green?'#FFFFFF':'#18264E',scene:ActingId=milestone?'B35':({morning:'B25',study:'B26',small:'B24',upgrade:'B28',workout:'B29',evening:'B30'}as const)[variant];
 return <ImageBackground imageStyle={{width:'100%',height:'100%'}} testID={testID} source={blue?worldImages.studyWin:green?worldImages.smallWin:variant==='evening'?worldImages.bedNight:require('../../../assets/bori/celebration-sunburst-v1.png')} resizeMode="cover" style={{flex:1,backgroundColor:'#FFEBA0'}}>
  <CelebrationParticles/>
  <StatusBar style="dark"/>
  <SafeAreaView style={{flex:1}} edges={['top','bottom']}>
   <View style={{height:52,paddingHorizontal:14,justifyContent:'center'}}><Pressable accessibilityRole="button" accessibilityLabel="축하 화면 닫기" accessibilityHint="완료 기록과 받은 시간은 그대로 유지돼요" onPress={onClose} hitSlop={6} style={({pressed})=>({width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:pressed?'rgba(255,255,255,0.85)':'rgba(255,255,255,0.55)'})}><Icon name="close" size={27} color="#18264E"/></Pressable></View>
   <ScrollView style={{flex:1}} contentContainerStyle={{flexGrow:1,justifyContent:'center',alignItems:'center',paddingHorizontal:20,paddingBottom:12}} showsVerticalScrollIndicator={false}>
    <View style={{width:'100%',maxWidth:520,alignItems:'center',gap:small?5:8}}>
     <Text accessibilityRole="header" style={{color:variant==='evening'?'#FFFFFF':ink,fontSize:small?29:36,lineHeight:small?37:45,fontWeight:'900',textAlign:'center',letterSpacing:-1.1}}>{title}</Text>
     {subtitle?<Text style={{color:variant==='evening'?'#D4E8FF':blue||green?'#FFFFFF':'#5D553C',fontSize:14,lineHeight:21,textAlign:'center',fontWeight:'600'}}>{subtitle}</Text>:null}
     <View style={{alignItems:'center',marginVertical:small?-10:-5}}><BoriActor size={size} scene={scene}/></View>
     {children}
    </View>
   </ScrollView>
   <View style={{width:'100%',maxWidth:520,alignSelf:'center',paddingHorizontal:20,paddingTop:8,paddingBottom:10,gap:4}}>{footer}</View>
  </SafeAreaView>
 </ImageBackground>;
}
function CelebrationParticles(){
 const reduced=useReducedMotion(),value=React.useRef(new Animated.Value(0)).current,{width,height}=useWindowDimensions();
 React.useEffect(()=>{if(reduced)return;const a=Animated.timing(value,{toValue:1,duration:1600,useNativeDriver:true});a.start();return()=>a.stop()},[value,reduced]);
 if(reduced)return null;
 return <View pointerEvents="none" style={{position:'absolute',inset:0,overflow:'hidden'}}>{Array.from({length:16},(_,i)=><Animated.View key={i} style={{position:'absolute',left:width*(.08+(i%8)*.12),top:height*.38,width:i%2?8:13,height:i%2?20:12,borderRadius:i%3?3:9,backgroundColor:['#FFE431','#FFFFFF','#68D9FF','#FFB9BE'][i%4],opacity:value.interpolate({inputRange:[0,.1,.75,1],outputRange:[0,1,1,0]}),transform:[{translateY:value.interpolate({inputRange:[0,.45,1],outputRange:[0,-120-(i%4)*28,height*.45]})},{translateX:value.interpolate({inputRange:[0,1],outputRange:[0,(i%2?1:-1)*(24+i*5)]})},{rotate:value.interpolate({inputRange:[0,1],outputRange:['0deg',`${i%2?270:-270}deg`]})}]}}/>)}</View>;
}
export function CelebrationButton({label,onPress,disabled=false}:{label:string;onPress:()=>void;disabled?:boolean}){return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={()=>{tapLight();onPress()}} style={({pressed})=>({backgroundColor:'#FFFFFF',minHeight:58,justifyContent:'center',padding:13,borderRadius:17,borderBottomWidth:pressed?1:5,borderColor:'#C7D8E7',transform:[{translateY:pressed?4:0}],opacity:disabled?.5:1})}><Text style={{color:'#132445',fontSize:17,fontWeight:'800',textAlign:'center'}}>{label}</Text></Pressable>}
export function CelebrationLink({label,onPress}:{label:string;onPress:()=>void}){return <Pressable accessibilityRole="button" onPress={onPress} style={{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:8}}><Text style={{color:'#243552',fontSize:15,fontWeight:'700',textAlign:'center'}}>{label}</Text></Pressable>}
