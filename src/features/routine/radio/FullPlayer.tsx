import React,{createContext,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {Animated,Dimensions,PanResponder,Pressable,StyleSheet,Switch,Text,View,type GestureResponderEvent,type GestureResponderHandlers,type LayoutChangeEvent} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {LongProgram} from '../../../lib/longRadio';
import {longRadioClipFraction} from '../../../lib/longRadioPlayer';
import {ThemeOverride} from '../../../theme/ThemeContext';
import {getTheme} from '../../../theme/themes';
import {podcastTheme} from '../podcastTheme';
import {RadioCover,coverTint} from '../RadioCovers';
import {coverOf,episodeBadge} from '../radioPodcast';
import {Icon} from '../ui';
import {GlassButton} from './GlassButton';
import {GlassPopover,measureAnchor,usePopoverAnchor,type Anchor} from './GlassPopover';
import {SpeedBubble} from './SpeedBubble';
import {SLEEP_MINUTES,sleepAfter,sleepAtEnd,sleepLabel,SLEEP_OFF,type SleepTimer} from './SleepTimer';
import {playerClock,segmentBounds,shouldMinimize} from './radioPodcastModel';

type IconName=React.ComponentProps<typeof Icon>['name'];
const FG='#FFFFFF',SOFT='rgba(255,255,255,0.85)',MUTED='rgba(235,235,245,0.6)',DIM='rgba(235,235,245,0.3)';
const DARK=podcastTheme(getTheme('dark'));

/** 전체 플레이어·대본 공통 바탕: 늘 어두운 테마, 표지 대표색 → 어두운 그라데이션, 위·아래 안전 영역. */
export function PlayerShell({program,tint,theme=DARK,children}:{program?:LongProgram;/** 표지 대표색을 바로 줄 때(말하기) */tint?:string;/** 기본은 라디오 보라 어두운 테마 */theme?:typeof DARK;children:React.ReactNode}){
 return <ThemeOverride theme={theme}><View testID="player-shell" style={s.shell}>
  <LinearGradient colors={[tint??(program?coverTint(coverOf(program)):'#2B2B30'),'#1D232B','#121418']} locations={[0,.7,1]} style={StyleSheet.absoluteFill}/>
  <View style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(0,0,0,0.22)'}]}/>
  <SafeAreaView edges={['top','bottom']} style={s.safe}>{children}</SafeAreaView>
 </View></ThemeOverride>;
}

/** 문장 경계마다 끊긴 진행 막대(애플 챕터 막대). 누르거나 끌어서 그 문장으로. 지금 문장 칸은 들은 만큼(within 0..1) 찬다. */
export function SegmentBar({index,total,unit,disabled,onSeek,within=0}:{index:number;total:number;unit:string;disabled:boolean;onSeek:(i:number)=>void;/** 지금 문장에서 들은 비율(#LJ2AU) */within?:number}){
 const width=useRef(0),[preview,setPreview]=useState<number|null>(null),bounds=useMemo(()=>segmentBounds(total),[total]);
 const at=(e:GestureResponderEvent)=>{const w=width.current;if(!w||!total)return index;const r=Math.min(Math.max(e.nativeEvent.locationX/w,0),.9999);return Math.min(Math.floor(r*total),total-1)};
 const shown=preview??index;
 return <View accessible accessibilityRole="adjustable" accessibilityLabel="재생 구간 진행" accessibilityValue={{min:0,max:total,now:index+1,text:`${index+1} / ${total}${unit}`}}
  accessibilityActions={[{name:'increment'},{name:'decrement'}]} onAccessibilityAction={e=>{if(disabled)return;if(e.nativeEvent.actionName==='increment'&&index<total-1)onSeek(index+1);if(e.nativeEvent.actionName==='decrement'&&index>0)onSeek(index-1)}}
  onLayout={(e:LayoutChangeEvent)=>{width.current=e.nativeEvent.layout.width}}
  onStartShouldSetResponder={()=>!disabled} onResponderTerminationRequest={()=>false}
  onResponderGrant={e=>setPreview(at(e))} onResponderMove={e=>setPreview(at(e))}
  onResponderRelease={e=>{const to=at(e);setPreview(null);if(to!==index)onSeek(to)}} onResponderTerminate={()=>setPreview(null)}
  style={s.segTouch}>
  <View pointerEvents="none" style={s.seg}>
   {bounds.slice(1).map((end,i)=>{const start=bounds[i];return <View key={i} style={[s.segPart,{flex:end-start}]}>
    {i<shown?<View style={[StyleSheet.absoluteFill,s.segOn]}/>:i===shown?<View testID="segment-now" style={[s.segOn,{position:'absolute',left:0,top:0,bottom:0,width:`${preview===null?Math.round(Math.min(Math.max(within,0),1)*100):0}%`}]}/>:null}
   </View>})}
  </View>
 </View>;
}

function SleepButton({sleep,onSleep}:{sleep:SleepTimer;onSleep:(t:SleepTimer)=>void}){
 const {ref,open,anchor,show,close}=usePopoverAnchor(),on=sleep.kind!=='off';
 const choose=(t:SleepTimer)=>{onSleep(t);close()};
 const option=(label:string,a11y:string,checked:boolean,t:SleepTimer)=><Pressable key={label} accessibilityRole="radio" accessibilityLabel={a11y} accessibilityState={{checked}} onPress={()=>choose(t)} style={s.option}><Text style={s.optionText}>{label}</Text>{checked?<Icon name="checkmark" size={18} color={FG}/>:null}</Pressable>;
 return <>
  <View ref={ref} collapsable={false}><Pressable accessibilityRole="button" accessibilityLabel="잠자기 타이머" accessibilityValue={{text:sleepLabel(sleep)}} onPress={show} style={s.side}>
   <Icon name={on?'moon':'moon-outline'} size={22} color={on?DARK.colors.primary:SOFT}/>
   {sleep.kind==='time'?<Text style={s.sleepNote}>{sleepLabel(sleep).replace(' 남음','')}</Text>:null}
  </Pressable></View>
  <GlassPopover open={open} onClose={close} anchor={anchor} place="above" align="right" width={220} height={320} label="잠자기 타이머">
   <View style={s.popBody}>
    <Text accessibilityRole="header" style={s.popTitle}>잠자기 타이머</Text>
    {SLEEP_MINUTES.map(m=>option(`${m}분`,`${m}분 뒤 멈춤`,sleep.kind==='time'&&sleep.minutes===m,sleepAfter(m)))}
    {option('회차 끝','회차 끝에 멈춤',sleep.kind==='end',sleepAtEnd())}
    {on?option('끄기','잠자기 끄기',false,SLEEP_OFF):null}
   </View>
  </GlassPopover>
 </>;
}

/** 7. 보기 설정: 글래스 작은 창 "대본 보기 설정", 스위치 한글 뜻 보기 · 읽기(후리가나). */
function ViewSettingsButton({showKo,onKo,showReading,onReading}:{showKo:boolean;onKo:(v:boolean)=>void;showReading:boolean;onReading?:(v:boolean)=>void}){
 const {ref,open,anchor,show,close}=usePopoverAnchor();
 const row=(label:string,value:boolean,change:(v:boolean)=>void)=><View key={label} style={s.option}><Text style={s.optionText}>{label}</Text><Switch accessibilityLabel={label} value={value} onValueChange={change} trackColor={{true:DARK.colors.primary,false:'rgba(255,255,255,0.2)'}}/></View>;
 return <>
  <View ref={ref} collapsable={false}><BottomIcon label="보기 설정" icon="options-outline" on={open} onPress={show}/></View>
  <GlassPopover open={open} onClose={close} anchor={anchor} place="above" align="right" width={240} height={150} label="보기 설정">
   <View style={s.popBody}>
    <Text accessibilityRole="header" style={s.popTitle}>대본 보기 설정</Text>
    {row('한글 뜻 보기',showKo,onKo)}
    {onReading?row('읽기(후리가나)',showReading,onReading):null}
   </View>
  </GlassPopover>
 </>;
}
function BottomIcon({label,icon,on,onPress}:{label:string;icon:IconName;on:boolean;onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:on}} onPress={onPress} style={[s.bottomIcon,on?{backgroundColor:'rgba(255,255,255,0.22)'}:null]}><Icon name={icon} size={21} color={SOFT}/></Pressable>;
}

/** 재생 중 지금 문장에서 들은 비율을 짧은 간격으로 읽는다(#LJ2AU). 문장이 바뀌면 0부터. 멈춤이면 멈춘 자리 한 번. */
export const CLIP_TICK_MS=250;
export function useClipFraction(index:number,playing:boolean){
 const [within,setWithin]=useState(()=>longRadioClipFraction());
 useEffect(()=>{
  const read=()=>setWithin(longRadioClipFraction());
  read();
  if(!playing)return;
  const timer=setInterval(read,CLIP_TICK_MS);
  return()=>clearInterval(timer);
 },[index,playing]);
 return within;
}

export type DockView='listen'|'queue'|'transcript';
export type PlayerDockProps={program:LongProgram;index:number;playing:boolean;rate:number;busy:boolean;canStart:boolean;view:DockView;sleep:SleepTimer;
 showKo:boolean;showReading:boolean;/** 없으면(한국어 라디오) 보기 설정 버튼을 숨긴다 */onKo?:(v:boolean)=>void;onReading?:(v:boolean)=>void;
 onSleep:(t:SleepTimer)=>void;onToggle:()=>void;onSeek:(i:number)=>void;/** ⏮: 지금 문장 처음부터 또는 이전 문장(들은 시간으로 플레이어가 고른다) */onPrevious:()=>void;onRate:(r:number)=>void;onTranscript:()=>void;/** 없으면(한국어 라디오) 따라 말하기 버튼을 숨긴다 */onShadow?:()=>void;onQueue:()=>void};

/** 진행 막대 · 시간 · 버튼 줄(1× · 이전 · ▶❚❚ · 다음 · 잠자기) · 맨 아래 줄(대본 · 따라 말하기 · 보기 설정 · 대기열). */
export function PlayerDock(p:PlayerDockProps){
 const within=useClipFraction(p.index,p.playing);
 const unit=p.program.unit??'문장',total=p.program.sentences.length,clock=playerClock(p.program,p.index,within),canMove=p.canStart&&!p.busy;
 return <View style={s.dock}>
  <SegmentBar index={p.index} total={total} unit={unit} disabled={!canMove} onSeek={p.onSeek} within={within}/>
  <View style={s.times}><Text style={s.time}>{clock.elapsed}</Text><Text style={s.time}>{clock.remaining}</Text></View>
  <View style={s.ctrls}>
   <View style={s.sideL}><SpeedBubble rate={p.rate} disabled={p.busy} onChange={p.onRate}/></View>
   {/* ⏮은 첫 문장에서도 눌린다(그 문장 처음부터). 2초 기준은 radioPrevious.ts. */}
   <Pressable accessibilityRole="button" accessibilityLabel={`이전 ${unit}`} accessibilityHint={`2초 넘게 들었으면 지금 ${unit} 처음부터 들어요`} accessibilityState={{disabled:!canMove}} disabled={!canMove} onPress={p.onPrevious} style={[s.skip,{opacity:!canMove?.35:1}]}><Icon name="play-skip-back" size={30} color={FG}/></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={p.playing?'일시정지':'이어 듣기'} accessibilityState={{disabled:p.busy||!p.playing&&!p.canStart}} disabled={p.busy||!p.playing&&!p.canStart} onPress={p.onToggle} style={[s.big,{opacity:p.busy||!p.playing&&!p.canStart?.4:1}]}><Icon name={p.playing?'pause':'play'} size={54} color={FG}/></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={`다음 ${unit}`} accessibilityState={{disabled:!canMove||p.index>=total-1}} disabled={!canMove||p.index>=total-1} onPress={()=>p.onSeek(p.index+1)} style={[s.skip,{opacity:!canMove||p.index>=total-1?.35:1}]}><Icon name="play-skip-forward" size={30} color={FG}/></Pressable>
   <View style={s.sideR}><SleepButton sleep={p.sleep} onSleep={p.onSleep}/></View>
  </View>
  <View style={s.bottom}>
   <BottomIcon label={p.view==='transcript'?'대본 닫기':'대본 열기'} icon="chatbubble-ellipses-outline" on={p.view==='transcript'} onPress={p.onTranscript}/>
   {p.onShadow?<BottomIcon label="따라 말하기 열기" icon="mic-outline" on={false} onPress={p.onShadow}/>:null}
   {p.onKo?<ViewSettingsButton showKo={p.showKo} onKo={p.onKo} showReading={p.showReading} onReading={p.onReading}/>:null}
   <BottomIcon label={p.view==='queue'?'대기열 닫기':'대기열 열기'} icon="list" on={p.view==='queue'} onPress={p.onQueue}/>
  </View>
 </View>;
}

/** 손잡이 영역: 아래로 80px 넘게 또는 빠르게 쓸면 미니 플레이어로. 누르면(VoiceOver 포함) 바로 접힌다.
 * onStart: 끌기 시작(뒤 화면을 그릴 때). onRest: 제자리로 돌아왔거나 다 내려가 닫힌 뒤. 닫을 때는 화면 아래까지 미끄러져 내려간 다음 onCollapse를 부른다. */
export function useMinimizeGesture(onCollapse:()=>void,opts:{onStart?:()=>void;onRest?:()=>void}={}){
 const y=useRef(new Animated.Value(0)).current,latest=useRef({onCollapse,...opts});latest.current={onCollapse,...opts};
 const pan=useMemo(()=>{
  const settle=()=>Animated.spring(y,{toValue:0,useNativeDriver:true}).start(({finished})=>{if(finished)latest.current.onRest?.()});
  return PanResponder.create({
   onMoveShouldSetPanResponder:(_e,g)=>g.dy>8&&Math.abs(g.dy)>Math.abs(g.dx),
   onPanResponderGrant:()=>latest.current.onStart?.(),
   onPanResponderMove:(_e,g)=>y.setValue(Math.max(0,g.dy)),
   onPanResponderRelease:(_e,g)=>{
    if(!shouldMinimize(g.dy,g.vy)){settle();return}
    Animated.timing(y,{toValue:Dimensions.get('window').height,duration:SLIDE_OUT_MS,useNativeDriver:true}).start(()=>{latest.current.onCollapse();y.setValue(0);latest.current.onRest?.()});
   },
   onPanResponderTerminate:settle,
  });
 },[y]);
 return {y,handlers:pan.panHandlers};
}
/** 닫힐 때 화면 아래로 미끄러지는 시간. */
export const SLIDE_OUT_MS=180;
/**
 * 화면 전체를 덮는 플레이어(바탕 그라데이션까지)를 통째로 움직이는 쪽이 끌기 손잡이를 내려 준다(#PRVVZ).
 * 이 값이 있으면 안쪽 MinimizeSheet는 스스로 움직이지 않고 손잡이만 넘겨받는다 — 내용만 내려가고 같은 배경이 남는 일이 없게.
 */
export const SheetDragContext=createContext<GestureResponderHandlers|null>(null);
/**
 * 시트 전체(위 카드·목록·아래 컨트롤)를 손잡이 끌기에 맞춰 같이 내린다(#DAWRU). 끌기 손잡이는 children에 받은 handlers를 붙인 영역만.
 * 80px 넘게 또는 빠르게 쓸면 접기, 아니면 제자리로.
 */
export function MinimizeSheet({onCollapse,children}:{onCollapse:()=>void;children:(drag:GestureResponderHandlers)=>React.ReactNode}){
 const outer=useContext(SheetDragContext),{y,handlers}=useMinimizeGesture(onCollapse);
 if(outer)return <View testID="player-sheet" style={{flex:1}}>{children(outer)}</View>;
 return <Animated.View testID="player-sheet" style={{flex:1,transform:[{translateY:y}]}}>{children(handlers)}</Animated.View>;
}
export function Handle({onCollapse}:{onCollapse:()=>void}){
 return <Pressable testID="player-handle" accessibilityRole="button" accessibilityLabel="플레이어 접기" accessibilityHint="아래로 쓸어 내려도 접혀요" onPress={onCollapse} hitSlop={{top:10,bottom:10,left:40,right:40}} style={s.handleBox}><View style={s.handle}/></Pressable>;
}

/** 5. 전체 플레이어 (재생 화면). 대기열(8)일 때는 아트 대신 children(QueueView)을 보인다. */
export function FullPlayer({program,programName,onCollapse,onMenu,notices,queue,dock}:{program:LongProgram;programName:string;onCollapse:()=>void;onMenu:(a:Anchor)=>void;notices?:React.ReactNode;/** 대기열 보기 */queue?:React.ReactNode;dock:React.ReactNode}){
 const menuRef=useRef<View>(null);
 const tag=episodeBadge(program);
 // 손잡이를 끌면 아트·컨트롤까지 화면 전체가 같이 내려온다(대본과 같은 시트, #DAWRU).
 return <PlayerShell program={program}><MinimizeSheet onCollapse={onCollapse}>{drag=><>
  <View style={s.top}>
   <View testID="player-drag" {...drag}>
    <Handle onCollapse={onCollapse}/>
    {notices}
    {queue?null:<>
     <RadioCover id={coverOf(program)} label={program.title} size="player" badge={tag}/>
     <View style={s.info}>
      <RadioCover id={coverOf(program)} label={`${program.title} 작은`} size="small"/>
      <View style={s.infoText}>
       <Text style={s.small}>{tag}</Text>
       <Text numberOfLines={1} style={s.title}>{program.title}</Text>
       <Text numberOfLines={1} style={s.sub}>{programName}</Text>
      </View>
      <View ref={menuRef} collapsable={false}><GlassButton dark icon="ellipsis-horizontal" label="플레이어 메뉴" onPress={()=>measureAnchor(menuRef,onMenu)}/></View>
     </View>
    </>}
   </View>
   {queue}
  </View>
  {dock}
 </>}</MinimizeSheet></PlayerShell>;
}
const s=StyleSheet.create({
 shell:{flex:1,backgroundColor:'#121418'},safe:{flex:1,paddingHorizontal:20},
 top:{flexShrink:1},handleBox:{alignSelf:'center',paddingVertical:8,marginBottom:8,minHeight:24,minWidth:80,alignItems:'center'},handle:{width:38,height:5,borderRadius:3,backgroundColor:'rgba(255,255,255,0.4)'},
 info:{flexDirection:'row',alignItems:'center',gap:10,marginTop:18},infoText:{flex:1,minWidth:0},
 small:{color:MUTED,fontSize:11,fontWeight:'600'},title:{color:FG,fontSize:16,fontWeight:'700',marginVertical:1},sub:{color:MUTED,fontSize:13},
 dock:{marginTop:'auto',paddingBottom:6},
 segTouch:{paddingVertical:12,marginTop:4},seg:{flexDirection:'row',gap:2,height:5},segPart:{height:5,borderRadius:2,backgroundColor:'rgba(255,255,255,0.22)',overflow:'hidden'},segOn:{backgroundColor:'rgba(255,255,255,0.85)',borderRadius:2},
 times:{flexDirection:'row',justifyContent:'space-between',marginTop:-4},time:{color:DIM,fontSize:11,fontVariant:['tabular-nums']},
 ctrls:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:12,paddingHorizontal:4},
 sideL:{width:56,alignItems:'flex-start'},sideR:{width:56,alignItems:'flex-end'},
 side:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},sleepNote:{color:MUTED,fontSize:10,marginTop:1},
 skip:{width:56,height:56,alignItems:'center',justifyContent:'center'},big:{width:76,height:76,alignItems:'center',justifyContent:'center'},
 bottom:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:18,marginTop:16,paddingBottom:4},
 bottomIcon:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center'},
 popBody:{paddingVertical:8},popTitle:{color:FG,fontSize:15,fontWeight:'700',paddingHorizontal:16,paddingVertical:8},
 option:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:46,paddingHorizontal:16},optionText:{color:FG,fontSize:15},
});
