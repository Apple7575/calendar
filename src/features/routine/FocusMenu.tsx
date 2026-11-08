import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Modal,Pressable,ScrollView,Switch,Text,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {FOCUS_NOISES,FOCUS_NOISE_LABEL,type FocusNoise} from '../../lib/focusNoise';
import {focusNoiseChoice,loadFocusNoise,saveFocusNoise,subscribeFocusNoise} from '../../lib/focusNoisePrefs';
import {tapLight} from '../../lib/haptics';
import {copyStrangeReport,STRANGE_COPIED,STRANGE_FAILED} from '../../lib/strangeCopy';
import {noteTap,tapName} from '../../lib/trail';
import {control,radii,space,type} from '../../theme/tokens';
import {focusTheme,overtimeTheme} from '../../theme/themes';

/**
 * 집중 타이머 ⋯ 메뉴 (Paul 11/8, 대표님 결정 #33 B안, 시안 team-reports/design/focus-menu/).
 * 끝내고 싶은 마음이 들지 않게 마치기를 두 번 접어 둔다: ⋯ → "공부를 끝내야 하나요?" → "그래도 공부 마치기".
 * 마치기는 부르는 쪽의 그만두기 확인(useQuitConfirm·QuitAsk·3분만 더)을 그대로 거친다. 타이머·보상 계산은 하지 않는다.
 */
export type FocusMenuColors={text:string;muted:string;accent:string;onAccent:string;panel:string;cell:string;line:string};
type Props={colors:FocusMenuColors;inverted:boolean;alarm?:{on:boolean;onChange:(on:boolean)=>void};onRotate?:()=>void;landscape:boolean;subject:string;onLeaveNote?:()=>void;onAdjust?:()=>void;onFinish?:()=>void};

/** 고른 집중 소리. FocusNoise.tsx의 같은 훅과 값이 같지만, 그 파일은 소리 재생기(expo-av)를 불러서 타이머 화면·테스트가 무거워지므로 설정 값만 보는 이 훅을 따로 둔다. */
export function useFocusNoiseChoice():FocusNoise{const [value,setValue]=useState(focusNoiseChoice());useEffect(()=>{const off=subscribeFocusNoise(setValue);void loadFocusNoise().then(setValue);return off;},[]);return value;}

const NOISE_ICON:Record<FocusNoise,keyof typeof Ionicons.glyphMap>={off:'volume-mute-outline',rain:'rainy-outline',white:'radio-outline',cafe:'cafe-outline'};
const KINDS=FOCUS_NOISES.filter(k=>k!=='off');

/** ⋯ 버튼. 메뉴를 열지 않아도 소리·알람 켜짐을 작은 아이콘 둘로 보여 준다. */
export function FocusMenuButton({colors:p,noise,alarmOn,onPress}:{colors:FocusMenuColors;noise:FocusNoise;alarmOn?:boolean;onPress:()=>void}){
 return <Pressable testID="focus-menu-button" accessibilityRole="button" accessibilityLabel={`메뉴 · 집중 소리 ${noise==='off'?'꺼짐':FOCUS_NOISE_LABEL[noise]}${alarmOn===undefined?'':' · 휴식 알람 '+(alarmOn?'켜짐':'꺼짐')}`} onPress={()=>{tapLight();noteTap('FocusMenu·open');onPress()}} style={({pressed})=>({width:control.touch,height:control.touch,borderRadius:control.touch/2,alignItems:'center',justifyContent:'center',backgroundColor:p.cell,transform:[{scale:pressed?.97:1}]})}>
  <Ionicons name="ellipsis-horizontal" size={22} color={p.text}/>
  {/* S2-11: a small round backing so the sound and bell marks stay readable over the otter and the ring. */}
  <View testID="focus-menu-badge" pointerEvents="none" style={{position:'absolute',right:-4,bottom:-4,flexDirection:'row',gap:1,paddingHorizontal:3,paddingVertical:1,borderRadius:9,backgroundColor:p.panel}}>
   <Ionicons name={NOISE_ICON[noise]} size={11} color={noise==='off'?p.muted:p.accent}/>
   {alarmOn===undefined?null:<Ionicons name={alarmOn?'notifications':'notifications-off-outline'} size={11} color={alarmOn?p.accent:p.muted}/>}
  </View>
 </Pressable>;
}

/** 메뉴 한 줄(아이콘 20 · type.label · 최소 높이 48). 다른 기능이 메뉴에 줄을 더할 때 쓴다(BL-31). */
export function FocusMenuRow({icon,label,colors:p,right,onPress,testID}:{icon:keyof typeof Ionicons.glyphMap;label:string;colors:FocusMenuColors;right?:React.ReactNode;onPress?:()=>void;testID?:string}){
 const body=<><Ionicons name={icon} size={20} color={p.text}/><Text style={{...type.label,color:p.text,flex:1}}>{label}</Text>{right}</>;
 const style={minHeight:48,flexDirection:'row' as const,alignItems:'center' as const,gap:space.sm,paddingHorizontal:space.sm};
 return onPress?<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={()=>{noteTap(tapName('FocusMenu',icon));onPress();}} style={({pressed})=>({...style,borderRadius:radii.control,backgroundColor:pressed?p.cell:'transparent'})}>{body}</Pressable>:<View testID={testID} style={style}>{body}</View>;
}

export function FocusMenu({open,close,colors:p,inverted,alarm,onRotate,landscape,subject,onLeaveNote,onAdjust,onFinish}:Props&{open:boolean;close:()=>void}){
 const insets=useSafeAreaInsets(),{width,height}=useWindowDimensions(),noise=useFocusNoiseChoice(),lastKind=useRef<FocusNoise>('rain'),[ending,setEnding]=useState(false),[error,setError]=useState(''),[strange,setStrange]=useState('');
 if(noise!=='off')lastKind.current=noise;
 const pickNoise=(value:FocusNoise)=>{setError('');void saveFocusNoise(value).catch(()=>setError('소리 설정을 저장하지 못했어요. 다시 눌러 주세요.'))};
 const done=(fn?:()=>void)=>()=>{setEnding(false);setStrange('');close();fn?.()};
 // BL-31: 메뉴를 닫지 않고 복사해서, 결과 한 줄을 바로 아래에 보여 준다. 기록 상태는 이 메뉴가 모르므로 넘기지 않는다(그 줄은 빠진다).
 const copyStrange=()=>{void copyStrangeReport('focus.menu',null).then(ok=>setStrange(ok?STRANGE_COPIED:STRANGE_FAILED));};
 const switchColors={trackColor:{true:inverted?p.text:p.accent,false:p.line},thumbColor:inverted?p.panel:'#FFFFFF'};
 const cardWidth=Math.min(340,width-space.md*2);
 return <Modal supportedOrientations={['portrait','landscape']} visible={open} transparent animationType="fade" onRequestClose={done()}>
  <View style={{flex:1,backgroundColor:inverted?'rgba(40,60,20,0.25)':'rgba(0,0,0,0.45)'}}>
   <Pressable accessibilityRole="button" accessibilityLabel="메뉴 닫기" onPress={done()} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
   <View testID="focus-menu" style={{position:'absolute',top:insets.top+(landscape?space.xs:space.xxs)+control.touch+space.xs,right:insets.right+space.md,width:cardWidth,maxHeight:height-insets.top-insets.bottom-control.touch-space.xl,borderRadius:radii.card,backgroundColor:inverted?overtimeTheme.colors.card:focusTheme.colors.card,borderWidth:1,borderColor:p.line}}>
    <ScrollView contentContainerStyle={{padding:space.xs}}>
     <FocusMenuRow testID="focus-menu-noise" icon={NOISE_ICON[noise]} label="집중 소리" colors={p} right={<><Text style={{...type.caption,color:p.muted}}>{noise==='off'?'꺼짐':FOCUS_NOISE_LABEL[noise]}</Text><Switch accessibilityRole="switch" accessibilityLabel="집중 소리" accessibilityState={{checked:noise!=='off'}} {...({'aria-checked':noise!=='off'} as object)} value={noise!=='off'} onValueChange={on=>pickNoise(on?lastKind.current:'off')} {...switchColors}/></>}/>
     {noise!=='off'?<View accessibilityRole="radiogroup" style={{flexDirection:'row',gap:space.xs,paddingHorizontal:space.sm,paddingBottom:space.xs,flexWrap:'wrap'}}>{KINDS.map(k=><Pressable key={k} accessibilityRole="radio" accessibilityState={{checked:noise===k}} accessibilityLabel={FOCUS_NOISE_LABEL[k]} onPress={()=>pickNoise(k)} style={{minHeight:36,paddingHorizontal:space.sm,justifyContent:'center',borderRadius:radii.chip,borderWidth:1,borderColor:noise===k?(inverted?p.text:p.accent):p.line,backgroundColor:noise===k?(inverted?p.text:p.accent):'transparent'}}><Text style={{...type.caption,fontWeight:'700',color:noise===k?(inverted?p.panel:p.onAccent):p.text}}>{FOCUS_NOISE_LABEL[k]}</Text></Pressable>)}</View>:null}
     {alarm?<FocusMenuRow testID="focus-menu-alarm" icon={alarm.on?'notifications':'notifications-off-outline'} label="휴식 알람" colors={p} right={<><Text style={{...type.caption,color:p.muted}}>{alarm.on?'켜짐':'꺼짐'}</Text><Switch accessibilityRole="switch" accessibilityLabel="휴식 끝 알람" accessibilityState={{checked:alarm.on}} {...({'aria-checked':alarm.on} as object)} value={alarm.on} onValueChange={on=>{tapLight();alarm.onChange(on);AccessibilityInfo.announceForAccessibility?.(on?'알람 켬':'알람 끔')}} {...switchColors}/></>}/>:null}
     {onRotate?<FocusMenuRow testID="focus-menu-rotate" icon="sync-outline" label={landscape?'세로로 돌리기':'가로로 돌리기'} colors={p} onPress={done(onRotate)}/>:null}
     <FocusMenuRow testID="focus-menu-subject" icon="book-outline" label="과목" colors={p} right={<Text numberOfLines={2} style={{...type.caption,color:p.muted,maxWidth:cardWidth*.5,textAlign:'right'}}>{subject}</Text>}/>
     {onLeaveNote?<FocusMenuRow icon="create-outline" label="멈추고 메모" colors={p} onPress={done(onLeaveNote)}/>:null}
     {onAdjust?<FocusMenuRow icon="time-outline" label="시간 조정" colors={p} onPress={done(onAdjust)}/>:null}
     <FocusMenuRow testID="focus-menu-strange" icon="bug-outline" label="이상해요 · 상황 복사" colors={p} onPress={copyStrange}/>
     {strange?<Text accessibilityLiveRegion="polite" style={{...type.caption,color:p.muted,paddingHorizontal:space.sm}}>{strange}</Text>:null}
     {error?<Text style={{...type.caption,color:p.text,paddingHorizontal:space.sm}}>{error}</Text>:null}
     {onFinish?<View style={{borderTopWidth:1,borderColor:p.line,marginTop:space.xs,paddingTop:space.xxs}}>
      <Pressable testID="focus-menu-ending" accessibilityRole="button" accessibilityState={{expanded:ending}} accessibilityLabel="공부를 끝내야 하나요?" onPress={()=>setEnding(v=>!v)} style={{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:space.sm}}><Text style={{...type.caption,color:p.muted}}>공부를 끝내야 하나요?</Text><Ionicons name={ending?'chevron-up':'chevron-down'} size={16} color={p.muted}/></Pressable>
      {ending?<View style={{gap:space.xs,padding:space.sm,borderRadius:radii.control,backgroundColor:p.cell}}><Text style={{...type.caption,color:p.text}}>지금 마치면 이번 공부는 여기까지예요.</Text><Pressable accessibilityRole="button" accessibilityLabel="그래도 공부 마치기" onPress={done(onFinish)} style={({pressed})=>({minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:radii.control,borderWidth:1,borderColor:p.text,opacity:pressed?.7:1})}><Text style={{...type.label,color:p.text}}>그래도 공부 마치기</Text></Pressable></View>:null}
     </View>:null}
    </ScrollView>
   </View>
  </View>
 </Modal>;
}
