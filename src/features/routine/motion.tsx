import React, { createContext, ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, Platform, StyleProp, Text, TextStyle, View, ViewStyle } from "react-native";
import {LinearGradient} from 'expo-linear-gradient';
import {useExperiencePreferences} from '../../lib/experiencePreferences';
import {useIsFocused} from '@react-navigation/native';
import {blockButtonNudge,holdButtonNudge,NUDGE,nudgeDepth,nudgeWait,pressReleaseDelay,SHEEN_LOCATIONS,sheenColors,subscribeNudgeHold} from '../../lib/raisedButton';

export const motion = { quick: 140, step: 240, reveal: 180, reward: 420, ease: Easing.bezier(0.22, 1, 0.36, 1) };
const ReducedMotion = createContext(true);
export function MotionProvider({ children }: { children: ReactNode }) {
  const preferences=useExperiencePreferences();
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let active = true;
    const query = Platform.OS === "web" && typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)") : undefined;
    if (query) setReduced(query.matches);
    else AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); }).catch(() => {});
    const onChange = (value: boolean) => { if (active) setReduced(value); };
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", onChange);
    const webChange = () => onChange(query?.matches ?? true);
    query?.addEventListener("change", webChange);
    return () => { active = false; subscription.remove(); query?.removeEventListener("change", webChange); };
  }, []);
  return <ReducedMotion.Provider value={reduced||!preferences.motion}><View style={{flex:1}} onTouchStart={touched} onTouchMove={touched} onTouchEnd={touched}>{children}</View></ReducedMotion.Provider>;
}
const touched=()=>holdButtonNudge();
export const useReducedMotion = () => useContext(ReducedMotion);
/** 시트가 열려 있는 동안 버튼의 저절로 눌림을 멈춘다(BL-129). */
export function useHoldButtonNudge(open:boolean){useEffect(()=>open?blockButtonNudge():undefined,[open]);}

/** A presentation-only cross-slide: incoming content is the single interactive layer. */
export function MotionSwap({ transitionKey, children, style, direction = 1 }: {
  transitionKey: string | number; children: ReactNode; style?: StyleProp<ViewStyle>; direction?: 1 | -1;
}) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(1)).current;
  const previous = useRef({ key: transitionKey, children });
  const [outgoing, setOutgoing] = useState<ReactNode>(null);
  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = { key: transitionKey, children };
    if (last.key === transitionKey) return;
    progress.stopAnimation();
    if (reduced) { progress.setValue(1); setOutgoing(null); return; }
    setOutgoing(last.children);
    progress.setValue(0);
    const animation = Animated.timing(progress, { toValue: 1, duration: motion.step, easing: motion.ease, useNativeDriver: true });
    animation.start(({ finished }) => { if (finished) setOutgoing(null); });
    // A later transition stops the preceding animation before installing a new layer.
  });
  useEffect(() => () => progress.stopAnimation(), [progress]);
  useEffect(() => { if (reduced) { progress.stopAnimation(); progress.setValue(1); setOutgoing(null); } }, [reduced, progress]);
  return <View style={[{ overflow: "hidden" }, style]}>
    {outgoing ? <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", top: 0, left: 0, right: 0, opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
        transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -28 * direction] }) }] }}>{outgoing}</Animated.View> : null}
    <Animated.View testID="motion-incoming" style={{ opacity: progress, transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [28 * direction, 0] }) }] }}>{children}</Animated.View>
  </View>;
}

export function MotionEnter({ children, delay = 0, style, celebration = false }: {
  children: ReactNode; delay?: number; style?: StyleProp<ViewStyle>; celebration?: boolean;
}) {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { value.setValue(1); return; }
    value.setValue(0);
    const animation = Animated.timing(value, { toValue: 1, delay, duration: celebration ? motion.reward : motion.reveal, easing: motion.ease, useNativeDriver: true });
    animation.start(); return () => animation.stop();
  }, [reduced, value, delay, celebration]);
  return <Animated.View style={[style, { opacity: value, transform: [
    { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [celebration ? 18 : 8, 0] }) },
    { scale: value.interpolate({ inputRange: [0, 1], outputRange: [celebration ? 0.88 : 1, 1] }) },
  ] }]}>{children}</Animated.View>;
}

export function CountUp({ value, prefix = "", suffix = "", style, animateInitial = false, delay = 0 }: {
  value: number; prefix?: string; suffix?: string; style?: StyleProp<TextStyle>; animateInitial?: boolean; delay?: number;
}) {
  const reduced = useReducedMotion();
  const animated = useRef(new Animated.Value(animateInitial && !reduced ? 0 : value)).current;
  const [display, setDisplay] = useState(animateInitial && !reduced ? 0 : value);
  useEffect(() => {
    const listener = animated.addListener(({ value: next }) => setDisplay(Math.round(next)));
    if (reduced) { animated.setValue(value); setDisplay(value); }
    else {
      const animation = Animated.timing(animated, { toValue: value, duration: motion.reward, delay, easing: motion.ease, useNativeDriver: false });
      animation.start();
    }
    return () => { animated.stopAnimation(); animated.removeListener(listener); };
  }, [value, reduced, animated, delay]);
  return <Text accessible accessibilityLabel={`${prefix}${value}${suffix}`} style={style}>{prefix}{display}{suffix}</Text>;
}

const PRESS_SETTLE=Easing.bezier(.3,1.45,.6,1);
/** 입체 버튼의 윗면 이동. 동작 줄이기면 움직이지 않는다. */
export function useRaisedPress(depth:number){
  const reduced=useReducedMotion();
  const offset=useRef(new Animated.Value(0)).current,downAt=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null),unblock=useRef<(()=>void)|null>(null);
  const release=()=>{unblock.current?.();unblock.current=null;};
  const clear=()=>{if(timer.current){clearTimeout(timer.current);timer.current=null;}};
  useEffect(()=>{if(!depth||reduced){clear();offset.stopAnimation();offset.setValue(0);}},[depth,reduced,offset]);
  useEffect(()=>()=>{clear();release();offset.stopAnimation();},[offset]);
  const pressIn=()=>{
    if(!depth||reduced)return;
    release();unblock.current=blockButtonNudge();
    clear();downAt.current=Date.now();
    Animated.timing(offset,{toValue:depth,duration:60,easing:Easing.out(Easing.quad),useNativeDriver:true}).start();
  };
  const pressOut=()=>{
    if(!depth||reduced)return;
    release();holdButtonNudge();
    clear();
    timer.current=setTimeout(()=>{timer.current=null;Animated.timing(offset,{toValue:0,duration:170,easing:PRESS_SETTLE,useNativeDriver:true}).start();},pressReleaseDelay(Date.now()-downAt.current));
  };
  return {offset,pressIn,pressOut};
}

/** 화면의 다음 행동 버튼 하나를 3초마다 두 번 눌렀다가 빛 띠를 한 번 보낸다(BL-129). 윗면(offset)은 실제 누를 때와 같은 값을 쓴다. */
export function ActionNudge({offset,depth,colors}:{offset:Animated.Value;depth:number;colors:ReturnType<typeof sheenColors>}){
  const reduced=useReducedMotion(),focused=useIsFocused(),[foreground,setForeground]=useState(AppState.currentState==='active'),[width,setWidth]=useState(0);
  const progress=useRef(new Animated.Value(0)).current,on=!reduced&&focused&&foreground&&width>0&&depth>0;
  useEffect(()=>{const listener=AppState.addEventListener('change',next=>setForeground(next==='active'));return()=>listener.remove();},[]);
  useEffect(()=>{
    if(!on)return;
    let running:Animated.CompositeAnimation|null=null,timer:ReturnType<typeof setTimeout>;
    const halt=()=>{if(!running)return;running.stop();running=null;offset.setValue(0);progress.setValue(0);};
    const press=()=>[
      Animated.timing(offset,{toValue:nudgeDepth(depth),duration:NUDGE.downMs,easing:Easing.out(Easing.quad),useNativeDriver:true}),
      Animated.timing(offset,{toValue:0,duration:NUDGE.upMs,easing:PRESS_SETTLE,useNativeDriver:true}),
    ];
    const tick=()=>{
      const wait=nudgeWait();
      if(wait>0){timer=setTimeout(tick,Math.min(wait,NUDGE.recheckMs));return;}
      progress.setValue(0);
      const run=Animated.sequence([...press(),Animated.delay(NUDGE.gapMs),...press(),Animated.timing(progress,{toValue:1,duration:NUDGE.sheenMs,easing:Easing.bezier(.45,0,.3,1),useNativeDriver:true})]);
      running=run;run.start(()=>{if(running===run)running=null;});
      timer=setTimeout(tick,NUDGE.cycleMs);
    };
    timer=setTimeout(tick,NUDGE.firstMs);
    const unsubscribe=subscribeNudgeHold(halt);
    return()=>{clearTimeout(timer);unsubscribe();halt();};
  },[on,depth,offset,progress]);
  if(reduced)return null;
  const band=width*.46;
  return <View testID="action-sheen" pointerEvents="none" onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{position:"absolute",top:0,bottom:0,left:0,right:0}}>
    {width?<Animated.View style={{position:"absolute",top:"-30%",bottom:"-30%",left:0,width:band,transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[-1.4*band,2.7*band]})},{skewX:"-18deg"}]}}>
      <LinearGradient start={{x:0,y:.5}} end={{x:1,y:.5}} colors={colors} locations={SHEEN_LOCATIONS} style={{flex:1}}/>
    </Animated.View>:null}
  </View>;
}
