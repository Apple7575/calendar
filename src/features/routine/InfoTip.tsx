import {Ionicons} from '@expo/vector-icons';
import React,{useRef,useState} from 'react';
import {Pressable,StyleProp,Text,useWindowDimensions,View,ViewStyle} from 'react-native';
import {useTheme} from '../../theme/ThemeContext';
import {gutter,radii,space,type} from '../../theme/tokens';
import {ExperienceModal as Modal} from './ExperienceModal';
import {useReducedMotion} from './motion';

const ICON=18,BOX=32,SLOP=(44-BOX)/2,MAX_WIDTH=300,GAP=4;
type Anchor={x:number;y:number;width:number;height:number};

/** 말풍선 자리. 아이콘 아래에 두고, 화면 아래쪽이면 위로 올린다. 좌우는 16px 여백 안에 둔다. 측정을 못 하면 가운데. */
export function infoTipPlacement(anchor:Anchor|null,screen:{width:number;height:number}){
 const width=Math.min(MAX_WIDTH,screen.width-gutter*2);
 if(!anchor)return {width,left:(screen.width-width)/2,top:screen.height/3};
 const center=anchor.x+anchor.width/2;
 const left=Math.max(gutter,Math.min(center-width/2,screen.width-gutter-width));
 const below=anchor.y+anchor.height/2>screen.height*0.6;
 return below?{width,left,bottom:screen.height-anchor.y+GAP}:{width,left,top:anchor.y+anchor.height+GAP};
}

/** 사용법·규칙 설명을 숨겨 두는 작은 ⓘ 버튼. 누르면 아이콘 옆에 짧은 말풍선이 뜨고, 아무 데나 누르면 닫힌다.
 *  벌점·개인정보·지금 막힌 이유·오류처럼 꼭 봐야 하는 글에는 쓰지 않는다. */
export function InfoTip({text,label='도움말',hint,color,style}:{text:string|string[];label?:string;hint?:string;/** 집중 시계처럼 자기 색을 쓰는 화면에서 아이콘 색 */color?:string;style?:StyleProp<ViewStyle>}){
 const {colors:c}=useTheme(),screen=useWindowDimensions(),reduced=useReducedMotion();
 const ref=useRef<View>(null);
 const [anchor,setAnchor]=useState<Anchor|null>(null),[open,setOpen]=useState(false);
 const lines=Array.isArray(text)?text:[text];
 const show=()=>{
  const node=ref.current as unknown as {measureInWindow?:(fn:(x:number,y:number,width:number,height:number)=>void)=>void}|null;
  if(node?.measureInWindow){
   let done=false;
   node.measureInWindow((x,y,width,height)=>{done=true;setAnchor(Number.isFinite(x)&&Number.isFinite(y)&&(width>0||height>0)?{x,y,width,height}:null);setOpen(true);});
   if(!done)setOpen(true);
  }else{setAnchor(null);setOpen(true);}
 };
 const close=()=>setOpen(false);
 const place=infoTipPlacement(anchor,screen);
 return <>
  <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{expanded:open}} hitSlop={SLOP} onPress={show}
   style={({pressed})=>[{width:BOX,height:BOX,alignItems:'center',justifyContent:'center',opacity:pressed?0.55:1},style]}>
   <Ionicons name="information-circle-outline" size={ICON} color={color??c.textMuted}/>
  </Pressable>
  <Modal visible={open} transparent animationType={reduced?'none':'fade'} onRequestClose={close} supportedOrientations={['portrait','landscape']}>
   <Pressable testID="info-tip-backdrop" accessibilityRole="button" accessibilityLabel="도움말 닫기" onPress={close} style={{flex:1}}>
    <View accessibilityLiveRegion="polite" style={{position:'absolute',...place,padding:space.sm,gap:space.xxs,borderRadius:radii.card,borderWidth:1,borderColor:c.border,backgroundColor:c.card,shadowColor:'#000',shadowOpacity:0.12,shadowRadius:12,shadowOffset:{width:0,height:4},elevation:4}}>
     {lines.map((line,i)=><Text key={i} style={[type.body,{color:c.text}]}>{line}</Text>)}
    </View>
   </Pressable>
  </Modal>
 </>;
}
