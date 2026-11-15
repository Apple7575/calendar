import React,{useCallback,useRef,useState} from 'react';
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
/** iPhone 13 Pro(유일한 대상 기기) 안전 영역: 위 상태 막대·노치 47, 아래 홈 표시 34. */
export const SAFE_INSETS={top:47,bottom:34};
export type Screen={w:number;h:number};
export type PopoverPlace={top:number;left?:number;right?:number;flipped:boolean};
/**
 * 작은 창 자리(순수 계산). 세로는 top으로만 정한다.
 * - fixedTop이 있으면 그 높이(안전 영역 위 기준)에 둔다(전체 플레이어 ⋯ 메뉴: 아트 위 오른쪽, 시안 top 96).
 * - below: 버튼 아래. 아래 공간(홈 표시 위까지)이 모자라면 위로 뒤집는다. above는 반대.
 * - 어느 쪽도 모자라면 안전 영역 안으로 잘라 넣는다. 가로도 화면 가장자리 12 안쪽.
 */
export function placePopover({anchor,place,align,width,height,screen,insets=SAFE_INSETS,fixedTop}:{anchor:Anchor;place:'above'|'below';align:'left'|'right';width:number;height:number;screen:Screen;insets?:{top:number;bottom:number};fixedTop?:number}):PopoverPlace{
 const minTop=insets.top+EDGE,maxTop=Math.max(minTop,screen.h-insets.bottom-EDGE-height);
 const clamp=(t:number)=>Math.min(Math.max(t,minTop),maxTop);
 let top:number,flipped=false;
 if(fixedTop!==undefined)top=clamp(insets.top+fixedTop);
 else if(!anchor)top=clamp(place==='above'?screen.h-insets.bottom-230-height:insets.top+64);
 else{
  const below=anchor.y+anchor.h+GAP,above=anchor.y-GAP-height;
  const fitsBelow=below+height<=screen.h-insets.bottom-EDGE,fitsAbove=above>=minTop;
  if(place==='below'){if(fitsBelow||!fitsAbove)top=below;else{top=above;flipped=true}}
  else{if(fitsAbove||!fitsBelow)top=above;else{top=below;flipped=true}}
  top=clamp(top);
 }
 const maxSide=Math.max(screen.w-width-EDGE,EDGE);
 if(align==='left')return {top,left:Math.min(Math.max((anchor?.x??EDGE)-6,EDGE),maxSide),flipped};
 return {top,right:Math.min(Math.max(anchor?screen.w-(anchor.x+anchor.w)-6:EDGE+2,EDGE),maxSide),flipped};
}

/** 혼자 여닫는 작은 창용: 버튼을 감쌀 ref, 잰 자리, 열림 상태. */
export function usePopoverAnchor(){
 const ref=useRef<View>(null),[open,setOpen]=useState(false),[anchor,setAnchor]=useState<Anchor>(null);
 const show=useCallback(()=>measureAnchor(ref,a=>{setAnchor(a);setOpen(true)}),[]);
 const close=useCallback(()=>setOpen(false),[]);
 return {ref,open,anchor,show,close};
}

/** 글래스 작은 창. 바깥(어두운 막)을 누르면 닫힌다. 막의 이름은 `${label} 닫기`. 높이는 그려진 뒤 재서 자리를 다시 잡는다. */
export function GlassPopover({open,onClose,anchor,place,align,width,height=220,fixedTop,label,children,style}:{open:boolean;onClose:()=>void;anchor:Anchor;place:'above'|'below';align:'left'|'right';width:number;/** 처음 자리 잡을 때 쓰는 예상 높이 */height?:number;fixedTop?:number;label:string;children:React.ReactNode;style?:StyleProp<ViewStyle>}){
 const [measured,setMeasured]=useState<number|null>(null);
 if(!open)return null;
 const {width:w,height:h}=Dimensions.get('window');
 const at=placePopover({anchor,place,align,width,height:measured??height,screen:{w,h},fixedTop}),pos={top:at.top,left:at.left,right:at.right};
 return <ExperienceModal trailName={label} transparent animationType="fade" supportedOrientations={['portrait']} onRequestClose={onClose}>
  <View style={s.fill}>
   <Pressable accessibilityRole="button" accessibilityLabel={`${label} 닫기`} onPress={onClose} style={[StyleSheet.absoluteFill,s.dim]}/>
   <View accessibilityViewIsModal onLayout={e=>{const v=e.nativeEvent.layout.height;if(v>0&&v!==measured)setMeasured(v)}} style={[s.box,{width},pos,style]}>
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
