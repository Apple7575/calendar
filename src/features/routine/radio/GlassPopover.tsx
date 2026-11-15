import React from 'react';
import {Dimensions,Platform,Pressable,StyleSheet,View,type StyleProp,type ViewStyle} from 'react-native';
import {BlurView} from 'expo-blur';
import {ExperienceModal} from '../ExperienceModal';

/** 누른 버튼의 화면 위치(measureInWindow). 잴 수 없으면 null(기본 자리). */
export type Anchor={x:number;y:number;w:number;h:number}|null;
/**
 * 버튼(View ref)을 재서 cb에 넘긴다. 새 구조(Fabric)에서는 바로 답이 와서 한 번만 불린다.
 * 답이 바로 오지 않으면(옛 구조·테스트) 먼저 null(기본 자리)로 열고, 나중에 온 자리로 한 번 더 부른다.
 */
export function measureAnchor(ref:React.RefObject<View|null>,cb:(a:Anchor)=>void){
 const node=ref.current as unknown as {measureInWindow?:(fn:(x:number,y:number,w:number,h:number)=>void)=>void}|null;
 let answered=false;
 if(node&&typeof node.measureInWindow==='function'){try{node.measureInWindow((x,y,w,h)=>{answered=true;cb(Number.isFinite(x)&&Number.isFinite(y)?{x,y,w,h}:null)})}catch{/* 기본 자리 */}}
 if(!answered)cb(null);
}

/** 어두운 유리 바탕(흐림 + 반투명 + 얇은 테두리). 웹은 흐림 없이 반투명. */
export function GlassFill({radius=18}:{radius?:number}){
 return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{borderRadius:radius,overflow:'hidden'}]}>
  {Platform.OS==='web'?null:<BlurView intensity={50} tint="dark" style={StyleSheet.absoluteFill}/>}
  <View style={[StyleSheet.absoluteFill,{backgroundColor:Platform.OS==='web'?'rgba(44,44,50,0.92)':'rgba(44,44,50,0.55)'}]}/>
 </View>;
}

const GAP=10,EDGE=12;
/** 버튼 옆 위치: above = 버튼 위, below = 버튼 아래. align = 버튼 왼쪽/오른쪽 끝에 맞춤. 화면 밖으로 나가지 않게 자른다. */
export function popoverPosition(anchor:Anchor,place:'above'|'below',align:'left'|'right',width:number,screen={w:Dimensions.get('window').width,h:Dimensions.get('window').height}):ViewStyle{
 const v:ViewStyle=anchor?place==='above'?{bottom:Math.max(screen.h-anchor.y+GAP,EDGE)}:{top:anchor.y+anchor.h+GAP}:place==='above'?{bottom:230}:{top:110};
 const max=Math.max(screen.w-width-EDGE,EDGE);
 const h:ViewStyle=align==='left'?{left:Math.min(Math.max((anchor?.x??EDGE)-6,EDGE),max)}:{right:Math.min(Math.max(anchor?screen.w-(anchor.x+anchor.w)-6:EDGE+2,EDGE),max)};
 return {...v,...h};
}

/** 글래스 작은 창. 바깥(어두운 막)을 누르면 닫힌다. 막의 이름은 `${label} 닫기`. */
export function GlassPopover({open,onClose,anchor,place,align,width,label,children,style}:{open:boolean;onClose:()=>void;anchor:Anchor;place:'above'|'below';align:'left'|'right';width:number;label:string;children:React.ReactNode;style?:StyleProp<ViewStyle>}){
 if(!open)return null;
 return <ExperienceModal trailName={label} transparent animationType="fade" supportedOrientations={['portrait']} onRequestClose={onClose}>
  <View style={s.fill}>
   <Pressable accessibilityRole="button" accessibilityLabel={`${label} 닫기`} onPress={onClose} style={[StyleSheet.absoluteFill,s.dim]}/>
   <View accessibilityViewIsModal style={[s.box,{width},popoverPosition(anchor,place,align,width),style]}>
    <GlassFill/>
    {children}
   </View>
  </View>
 </ExperienceModal>;
}
const s=StyleSheet.create({
 fill:{flex:1},dim:{backgroundColor:'rgba(0,0,0,0.25)'},
 box:{position:'absolute',borderRadius:18,borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.14)',shadowColor:'#000',shadowOpacity:.5,shadowRadius:20,shadowOffset:{width:0,height:10}},
});
