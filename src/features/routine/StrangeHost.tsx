import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {ExperienceModal as Modal} from './ExperienceModal';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {grabScreen} from '../../lib/strangeCapture';
import {onStrangeOpen,openStrange} from '../../lib/strangeHub';
import {hintSeen,loadCorner,markHintSeen,subscribeCorner} from '../../lib/strangeInbox';
import {currentTrailPlace,currentTrailScreen} from '../../lib/trail';
import {createTwoFingerHold,pointsOf} from '../../lib/twoFingerHold';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {BoriAnimation} from './BoriAnimation';
import {useHoldButtonNudge,useReducedMotion} from './motion';
import {StrangeSheet,type StrangeDone} from './StrangeSheet';
import {Action,Copy} from './ui';

/**
 * BL-41: 앱 맨 바깥에서 "이상해요"를 여는 곳(결정 #40).
 * ① 두 손가락으로 0.8초 길게 누르기 — 터치를 보기만 하고 가져가지 않는다(Sophie 낮음3).
 * ① 화면 제목 길게 누르기 — ui.tsx Page가 openStrange('title')을 부른다.
 * ① 구석 🐞 버튼 — 설정에서 켤 때만(기본 꺼짐). 화면을 찍는 순간에는 숨긴다.
 * 시트를 띄우기 전에 화면을 먼저 찍어(메모리) 시트가 캡처에 들어가지 않게 한다.
 * navigate: 목록 화면으로 가는 길(이 컴포넌트는 내비게이터 바깥이라 navigationRef를 받는다).
 * screen: 지금 route 이름(App의 onStateChange). 처음 안내는 오늘 탭에서 한 번만 띄운다.
 */
const HINT_ART=require('../../../assets/strange/two-finger-hint.json');
/** Screens where holding two fingers is the screen's own content (BL-55 use gate): the hold is not watched there. */
export const NO_TWO_FINGER=new Set(['UseGate']);

export function StrangeHost({children,navigate,screen}:{children:React.ReactNode;navigate:(route:'StrangeList')=>void;screen:string|null}){
 const {colors:c}=useTheme(),insets=useSafeAreaInsets(),reduced=useReducedMotion();
 const [open,setOpen]=useState<{where:string;screen:string|null;place:string|null;shot:string|null}|null>(null);
 const [corner,setCorner]=useState(false),[hiding,setHiding]=useState(false),[toast,setToast]=useState<StrangeDone|null>(null),[hint,setHint]=useState(false);
 useHoldButtonNudge(hint||!!open);
 const busy=useRef(false);
 const show=useCallback(async(where:string)=>{
  if(busy.current)return;busy.current=true;
  try{
   setHiding(true);
   await new Promise(r=>setTimeout(r,0)); // 구석 버튼이 사라진 뒤 찍는다
   const shot=await grabScreen();
   setOpen({where,screen:currentTrailScreen(),place:currentTrailPlace(),shot});
  }finally{setHiding(false);busy.current=false;}
 },[]);
 useEffect(()=>onStrangeOpen(where=>{void show(where);}),[show]);
 useEffect(()=>{let live=true;void loadCorner().then(on=>{if(live)setCorner(on);});const off=subscribeCorner(setCorner);return()=>{live=false;off();};},[]);
 useEffect(()=>{if(screen!=='Today')return;let live=true;void hintSeen().then(seen=>{if(live&&!seen)setHint(true);});return()=>{live=false;};},[screen]);
 useEffect(()=>{if(!toast)return;const id=setTimeout(()=>setToast(null),3500);return()=>clearTimeout(id);},[toast]);
 const hold=useMemo(()=>createTwoFingerHold(()=>openStrange('twofinger')),[]);
 // BL-55 (Diana·June review, by felix): on a screen that uses two fingers itself, touches are ignored and a hold in progress
 // is cancelled. Title long-press and the corner button still work there.
 const quiet=!!screen&&NO_TWO_FINGER.has(screen);
 useEffect(()=>{if(quiet)hold.cancel();},[quiet,hold]);
 const close=()=>setOpen(null);
 const done=(d:StrangeDone)=>{setOpen(null);setToast(d);};
 const toList=()=>{setOpen(null);setToast(null);try{navigate('StrangeList');}catch{/* 로그인 전이면 길이 없다 */}};
 const seen=()=>{setHint(false);void markHintSeen();};
 return <View style={{flex:1}} testID="strange-host"
  onTouchStart={e=>{if(!quiet)hold.touches(pointsOf(e));}} onTouchMove={e=>{if(!quiet)hold.move(pointsOf(e));}}
  onTouchEnd={e=>{if(!quiet)hold.touches(pointsOf(e));}} onTouchCancel={()=>hold.cancel()}>
  {children}
  {corner&&!hiding&&!open?<Pressable testID="strange-corner" accessibilityRole="button" accessibilityLabel="이상해요 남기기" onPress={()=>openStrange('corner')}
   style={({pressed})=>({position:'absolute',right:space.sm,bottom:insets.bottom+72,width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:c.card,borderWidth:1,borderColor:c.border,opacity:pressed?0.9:0.55})}>
   <Text style={{fontSize:18}}>🐞</Text>
  </Pressable>:null}
  {toast?<View pointerEvents="box-none" style={{position:'absolute',left:space.md,right:space.md,bottom:insets.bottom+72}}>
   <Pressable accessibilityRole="button" accessibilityLiveRegion="polite" onPress={toast.kind==='saved'?toList:()=>setToast(null)} style={{padding:space.sm,borderRadius:14,backgroundColor:c.text}}>
    <Text style={{color:c.background,fontWeight:'600'}}>{toast.text}{toast.kind==='saved'?'  목록 보기 ›':''}</Text>
   </Pressable>
  </View>:null}
  <StrangeSheet visible={!!open} where={open?.where??''} screen={open?.screen??null} place={open?.place??null} shot={open?.shot??null} onClose={close} onDone={done} onList={toList}/>
  <Modal supportedOrientations={['portrait','landscape']} visible={hint} transparent animationType="fade" onRequestClose={seen}>
   <View style={{flex:1,justifyContent:'center',padding:space.lg,backgroundColor:'rgba(20,30,25,0.35)'}}>
    <View testID="strange-hint" style={{padding:space.lg,borderRadius:24,backgroundColor:c.background,gap:space.sm}}>
     {/* Rey 그림(June 확인): 꾸밈이라 읽지 않는다. 움직임 줄이기면 두 손가락이 닿은 순간(30f)에 멈춘다. */}
     <View testID="strange-hint-art" accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{width:128,height:128,alignSelf:'center'}}>
      <BoriAnimation source={HINT_ART} loop active={hint} stillFrame={reduced?30:undefined} onFinish={()=>{}} onFailure={()=>{}}/>
     </View>
     <Copy variant="section">이상한 게 보이면 바로 남겨요</Copy>
     <Copy muted>화면 아무 곳이나 두 손가락으로 길게 누르면 "이상해요"를 남길 수 있어요. 어느 화면이었는지는 자동으로 붙어요.</Copy>
     <Action label="알겠어요" onPress={seen}/>
     <Copy variant="caption" muted>설정 › 이상해요 목록에도 적혀 있어요</Copy>
    </View>
   </View>
  </Modal>
 </View>;
}
