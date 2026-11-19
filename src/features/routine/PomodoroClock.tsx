import React,{useCallback,useEffect,useState} from 'react';
import {AppState,Pressable,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {focusTheme,overtimeTheme} from '../../theme/themes';
import {focusClockInverted} from '../../lib/focusFlow';
import {clockLabel,journeyGoal,type FocusJourney} from '../../lib/focusJourney';
import {tapLight} from '../../lib/haptics';
import {ActionPanel,PanelButton} from './ActionPanel';
import {useNudgeToast} from './NudgeToast';
import {useOptionalRoutine} from './RoutineProvider';
import {useQuitConfirm} from './useQuitConfirm';
import {ThreeMoreRow,type ThreeMoreState} from './ThreeMoreRow';
import {QuitSheet} from './focus/QuitSheet';
import {FocusMenu,FocusMenuButton,useFocusNoiseChoice} from './FocusMenu';
import {FeatureBoundary} from './FeatureBoundary';
import {ParkingRestSheet,useParkingNotes} from './FocusParking';
import {openParking} from '../../lib/focusParking';
import {TimerFace} from './TimerFace';
import {Icon} from './ui';
import {InfoTip} from './InfoTip';
import {CloseControl} from './CloseControl';
import {control,gutter,space,type} from '../../theme/tokens';
export type ClockDesign='A'|'B'|'C';
/** 수달 그림에서 머리 꼭대기와 턱의 위치(그림 크기 대비). 머리는 안내 문구 아래, 턱은 버튼 묶음 위에 둔다. */
const CROWN=.34,CHIN=.64,NOTE_HEIGHT=20,PANEL_CLEARANCE=172;
const palettes={A:{bg:focusTheme.colors.background,text:focusTheme.colors.text,muted:focusTheme.colors.textMuted,accent:focusTheme.colors.primary,onAccent:'#17251C',track:'#ffffff16',control:'#ffffff0D',line:'#81909B66',panel:'rgba(22,22,22,0.9)',cell:focusTheme.colors.border},B:{bg:'#FFF6E6',text:'#303E32',muted:'#687B68',accent:'#65914C',onAccent:'#FFFFFF',track:'#DBE5CF',control:'#ffffff0D',line:'#81909B66',panel:'rgba(255,246,230,0.9)',cell:'#DBE5CF'},C:{bg:'#192754',text:'#F7F9FF',muted:'#B9C8E6',accent:'#A8C4FF',onAccent:'#17251C',track:'#ffffff16',control:'#ffffff0D',line:'#81909B66',panel:'rgba(25,39,84,0.9)',cell:'#2A3B75'}};
/** 시간 초과: 검은 시계를 연두 바탕에 뒤집는다. */
const overtimePalette={bg:overtimeTheme.colors.background,text:overtimeTheme.colors.text,muted:overtimeTheme.colors.textMuted,accent:overtimeTheme.colors.primary,onAccent:overtimeTheme.colors.background,track:'#00000022',control:'#00000012',line:overtimeTheme.colors.border,panel:'rgba(214,242,168,0.9)',cell:overtimeTheme.colors.primarySoft};
type Props={design:ClockDesign;left:number;total?:number;running:boolean;phase:string;subject:string;onPause:()=>void;onClose:()=>void;onPhoto?:()=>void;onBreak?:()=>void;onSkipBreak?:()=>void;onLeaveNote?:()=>void;onFinish?:()=>void;onAdjust?:(seconds:number)=>void;restOvertime?:number|null;ready?:boolean;requiredMinutes?:number;needsPlan?:boolean;onRotate?:()=>void;carried?:number;breakMinutes?:number;dueMinutes?:number;nextMinutes?:number;onDeclare?:()=>void;declareLabel?:string;quitPenalty?:string;awaitingChoice?:boolean;overtimeFlashDone?:boolean;character?:(size:number)=>React.ReactNode;/** Controls drawn just left of 화면 돌리기 (S2-13: the rest-end bell, and the noise button in landscape). */topControls?:React.ReactNode;rewardUse?:{label:string;onPress:()=>void};journey?:FocusJourney|null;askQuit?:()=>string|null;breakWait?:number;alarmOn?:boolean;threeMore?:ThreeMoreState;/** 쌓인 시간으로 본 이번 단계 끝(분). 시계 여정이 없을 때(휴식 끝 대기 등) 안내 숫자에 쓴다(#34). */untilMinutes?:number;/** 휴식 끝 알람 종. 주면 ⋯ 메뉴 안에 스위치로 들어간다. */alarm?:{on:boolean;onChange:(on:boolean)=>void};alarmRinging?:boolean;onStopAlarm?:()=>void;/** 이번 공부에서 공부한 초. 마치기 확인 시트에 보여 주기만 한다. */studiedSeconds?:number};
/** S2-11: '알람 끄기' sits inside the ring, so it is kept clear of the ring stroke: at most 200 wide, 72 narrower than the ring. */
export const alarmStopWidth=(size:number)=>Math.max(120,Math.min(200,size-72));
export function FocusClock({design,left:rawLeft,total:rawTotal=1500,running,phase,subject,onPause,onClose,onPhoto,onBreak,onSkipBreak,onLeaveNote,onFinish,onAdjust,restOvertime=null,ready=false,requiredMinutes=25,needsPlan=false,onRotate,carried=0,breakMinutes=5,dueMinutes=0,nextMinutes=0,onDeclare,declareLabel,quitPenalty='',awaitingChoice=false,overtimeFlashDone=false,character,rewardUse,journey=null,askQuit,topControls,breakWait=0,alarmOn,alarmRinging=false,onStopAlarm,threeMore,alarm,untilMinutes,studiedSeconds}:Props){
 const idle=phase==='idle',resting=phase==='break',restOver=idle&&restOvertime!==null,left=restOver?-restOvertime!:idle?Math.max(0,requiredMinutes*60-(awaitingChoice?carried:0)):rawLeft,total=idle?requiredMinutes*60:rawTotal;
 // 대표님 #34: 시계가 쌓인 시간이라 단계 안내도 쌓인 시간 '○분까지'로 맞춘다(계산은 그대로).
 const until=journey?.next?Math.round(journey.next/60):untilMinutes??requiredMinutes;
 const pauseLabel=idle?(needsPlan?'계획부터 시작':awaitingChoice?'계속 공부':until+'분까지 집중 시작'):resting?(running?'휴식 일시정지':'휴식 이어가기'):running?'일시정지':needsPlan?'계획부터 시작':'이어서 공부';
 const [area,setArea]=useState({width:844,height:390}),[revealed,setRevealed]=useState(false),[adjusting,setAdjusting]=useState(false),[menuOpen,setMenuOpen]=useState(false),[parkingOpen,setParkingOpen]=useState(false),parkedLeft=openParking(useParkingNotes()).length,noise=useFocusNoiseChoice(),confirm=useQuitConfirm(quitPenalty,askQuit),inverted=focusClockInverted(phase,left,restOver?restOvertime:null,overtimeFlashDone),p=inverted?overtimePalette:palettes[design],landscape=area.width>area.height;
 const closeParking=useCallback(()=>setParkingOpen(false),[]);
 useEffect(()=>{if(!revealed)return;const id=setTimeout(()=>setRevealed(false),5000);return()=>clearTimeout(id)},[revealed]);
 useEffect(()=>{const subscription=AppState.addEventListener('change',()=>setRevealed(false));return()=>subscription.remove()},[]);
 const half=area.width/2,size=Math.max(132,landscape?Math.min(290,area.height-80):Math.min(290,area.width-48)),progress=journey?journey.progress:Math.max(0,Math.min(1,left/Math.max(total,1)));
 const playIcon=!idle&&!(needsPlan&&!resting&&!running);
 const seconds=Math.abs(left),overtime=!journey&&phase==='focus'&&left<=0,time=journey?clockLabel(journey.studied):(left<0||restOver?'+':'')+clockLabel(seconds);
 /** A penalty needs a second press, so a stray tap cannot cost money. */
 const quit=()=>confirm.press(()=>onFinish?.());
 useNudgeToast({day:useOptionalRoutine()?.dayKey??'',text:confirm.question});
 const stay=()=>{confirm.stay();if((phase==='focus'&&!running)||restOver)onPause()};
 const chooseThreeMore=()=>{stay();threeMore?.offer?.()};
 // 11/16 시안 5: 한 번 누른 뒤의 확인은 아래 시트(QuitSheet)가 맡는다. 두 번 눌러야 마치는 규칙·저절로 닫힘·하루 질문은 useQuitConfirm 그대로.
 const quitLabel=awaitingChoice?'마치기':(restOver?'이 과목 공부 마치기':'공부 마치기')+(quitPenalty?'\n'+quitPenalty:'');
 const characterSize=landscape?Math.round(area.height*1.6):Math.round(area.width*1.69),characterLeft=landscape?half+(half-characterSize)/2:(area.width-characterSize)/2,characterTop=Math.round(landscape?area.height-PANEL_CLEARANCE-characterSize*CHIN:control.touch+space.xs+size+space.xxs+NOTE_HEIGHT+space.xs-characterSize*CROWN);
 const panelWidth=landscape?Math.min(358,half-gutter):Math.min(358,area.width-gutter*2),panelLeft=landscape?half+(half-panelWidth)/2:(area.width-panelWidth)/2;
 /** 규칙 설명은 ⓘ로 빼고, 지금 상태(잠김·알람 켬/끔)만 글로 남긴다(11/12 툴팁 정리). */
 const noteTip=needsPlan?null:awaitingChoice?'고를 때까지 공부 시간은 멈춰요.':ready?null:resting?(alarmOn===undefined?'쉬는 시간은 공부 시간에 포함되지 않아요.':alarmOn?['잘 땐 이 화면을 켜 두세요.','앱을 닫고 무음이면 진동만 와요.']:'끝나면 소리 없는 알림만 와요.'):null;
 const adjustButton=(label:string,amount:number)=><PanelButton tight key={label} label={label} colors={p} onPress={()=>onAdjust?.(amount)}/>;
 return <View testID="focus-clock" onLayout={e=>setArea(e.nativeEvent.layout)} style={{flex:1,backgroundColor:p.bg}}>
  {character?<View pointerEvents="none" style={{position:'absolute',left:characterLeft,top:characterTop,width:characterSize,height:characterSize}}>{character(characterSize)}</View>:null}
  <View style={{position:'absolute',left:landscape?0:gutter,width:landscape?half:area.width-gutter*2,top:landscape?space.xxl+space.xs:control.touch+space.xs,alignItems:'center',gap:space.xxs}}>
   <TimerFace size={size} progress={progress} time={time} weight={design==='A'?'300':'800'} ticks={journey?.ticks} tickFill={p.bg} fontRatio={journey?(journey.studied>=6000?.22:.262):left<0||restOver?.24:.262} colors={overtime&&!inverted?{...p,text:p.accent}:p} accessibilityLabel={journey?'공부한 시간 '+Math.floor(journey.studied/60)+'분 '+journey.studied%60+'초':(restOver?'휴식 후 지난 시간 ':overtime?'추가 공부 시간 ':'남은 시간 ')+Math.floor(seconds/60)+'분 '+seconds%60+'초'} caption={journey?(phase==='focus'&&!running?'일시정지 중':journeyGoal(journey)):restOver?undefined:awaitingChoice?'다음 단계':idle?undefined:!running?(resting?'휴식 일시정지':'일시정지 중'):resting?'편하게 쉬어도 좋아요':overtime?'목표 달성 · 공부 시간은 계속 쌓여요':'내가 선택한 공부'}>
    {alarmRinging&&onStopAlarm?<View style={{paddingTop:space.xs,width:alarmStopWidth(size)}}><Pressable testID="rest-alarm-stop" accessibilityRole="button" accessibilityLabel="휴식 끝 알람 끄기" onPress={()=>{tapLight();onStopAlarm()}} style={({pressed})=>({minHeight:56,borderRadius:28,alignItems:'center',justifyContent:'center',backgroundColor:p.text,transform:[{scale:pressed?.97:1}]})}><Text style={{...type.label,fontSize:18,fontWeight:'800',color:p.bg}}>알람 끄기</Text></Pressable></View>:playIcon&&!(resting&&needsPlan&&onSkipBreak)?<View style={{paddingTop:space.xs}}><Pressable accessibilityRole="button" accessibilityLabel={pauseLabel} onPress={()=>{tapLight();onPause()}} style={({pressed})=>({width:control.compact,height:control.compact,borderRadius:control.compact/2,alignItems:'center',justifyContent:'center',backgroundColor:p.accent,transform:[{scale:pressed?.95:1}]})}><Ionicons name={running?'pause':'play'} size={22} color={p.onAccent}/></Pressable></View>:null}
   </TimerFace>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:space.xxs}}><Text style={{...type.caption,color:p.muted,textAlign:'center',flexShrink:1}}>{needsPlan?'계획 한 줄부터 시작해요':awaitingChoice?'지금은 앱이 잠겨 있어요':ready?'이번 단계 충족 · 사진 확인하면 +'+dueMinutes+'분':resting?(alarmOn===undefined?'':alarmOn?'알람 켬':'알람 끔'):phase==='focus'&&onBreak&&dueMinutes>0?'이번 단계 충족 · 휴식을 누르면 +'+dueMinutes+'분':(phase==='focus'&&carried>0?'지난 공부 '+Math.floor(carried/60)+'분 '+carried%60+'초 이어짐 · ':'실제 집중 ')+(requiredMinutes>=25?requiredMinutes+'분 후 필기 사진':until+'분까지 채우면 휴식')+' · +'+nextMinutes+'분'}</Text>{noteTip?<InfoTip text={noteTip} label="집중 시계 도움말" color={p.muted} style={{marginVertical:-6}}/>:null}</View>
  </View>
  <View style={{position:'absolute',left:panelLeft,width:panelWidth,bottom:landscape?space.xs:gutter,gap:space.sm}}>
   <ActionPanel background={p.panel}>
    {design==='C'&&revealed?<Text style={{...type.label,fontWeight:'800',color:p.accent,flexBasis:'100%'}}>{subject}</Text>:null}
    {resting&&onSkipBreak?<PanelButton wide primary colors={p} label={needsPlan?'계획 쓰고 다시 공부하기':'쉬는 시간 건너뛰고 공부하기'} onPress={onSkipBreak}/>:null}
    {!playIcon&&!(resting&&needsPlan&&onSkipBreak)?<PanelButton wide primary={!resting&&!ready&&(idle||!running)} colors={p} label={pauseLabel} onPress={onPause}/>:null}
    {(resting||restOver)&&rewardUse?<PanelButton wide colors={p} label={rewardUse.label} onPress={rewardUse.onPress}/>:null}
    {/* BL-80, decision #64: the parked lines are seen only when this is pressed, never opened by themselves. */}
    {(resting||restOver)&&parkedLeft>0?<PanelButton wide={resting} colors={p} label={`적어 둔 것 ${parkedLeft}개`} onPress={()=>setParkingOpen(true)}/>:null}
    {ready&&!resting&&onPhoto?<PanelButton wide primary colors={p} label="사진 찍고 마치기" onPress={onPhoto}/>:null}
    {ready&&resting&&onPhoto?<PanelButton wide colors={p} label="사진 찍고 마치기" onPress={onPhoto}/>:null}
    {phase==='focus'&&onDeclare?<PanelButton wide colors={p} label={declareLabel??"사진 찍고 마치기"} onPress={onDeclare}/>:null}
    {phase==='focus'&&onBreak?<PanelButton colors={p} label={dueMinutes>0?`휴식 · +${dueMinutes}분`:`휴식 ${breakMinutes}분`} onPress={onBreak}/>:null}
    {phase==='focus'&&breakWait>0?<Text style={{...type.caption,color:p.muted,textAlign:'center',flexBasis:'100%'}}>쉬고 돌아왔어요 · {clockLabel(breakWait)} 더 공부하면 휴식할 수 있어요</Text>:null}
    {phase==='focus'?<ThreeMoreRow state={threeMore} asking={false} colors={p} muted={p.muted} onChoose={chooseThreeMore}/>:null}
    {/* 공부 중 마치기는 ⋯ 메뉴 안에 접어 둔다(대표님 #33). 밖에는 확인을 기다릴 때와 고르는 때(단계 끝·휴식 끝)만 보인다. */}
    {(restOver||awaitingChoice)&&onFinish&&!confirm.open?<PanelButton colors={p} label={quitLabel} onPress={quit}/>:null}
    {onAdjust&&!idle&&!journey&&adjusting?<View style={{flexDirection:'row',gap:space.xs,flexBasis:'100%'}}>{adjustButton('−1분',-60)}{adjustButton('+1분',60)}{adjustButton('−5분',-300)}{adjustButton('+5분',300)}<CloseControl color={p.muted} accessibilityLabel="시간 조정 닫기" onPress={()=>setAdjusting(false)}/></View>:null}
   </ActionPanel>
  </View>
  {/* 맨 위 줄은 마지막에 그린다. 가로에서 버튼 묶음이 길어져도 소리·알람 아이콘의 터치를 덮지 않게(Paul 11/8 고장). */}
  <View style={{position:'absolute',left:landscape?0:gutter,right:landscape?0:gutter,top:landscape?space.xs:space.xxs,flexDirection:'row',alignItems:'center',justifyContent:'space-between',zIndex:2,elevation:2}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:space.xs,flexShrink:1}}>
    <Text numberOfLines={1} style={{...type.label,fontWeight:'800',color:p.accent,flexShrink:1}}>{resting?'휴식 중':restOver?'휴식 끝':awaitingChoice?'이번 단계 끝':idle?'다음 공부 준비':overtime?'추가 공부 중':'집중 시간'}</Text>
   </View>
   <View testID="focus-top-controls" style={{flexDirection:'row',alignItems:'center',gap:space.xs}}>{topControls}<FeatureBoundary name="focusMenu" fallback={<>{onRotate?<Pressable accessibilityRole="button" accessibilityLabel={landscape?'세로로 돌리기':'가로로 돌리기'} onPress={onRotate} style={({pressed})=>({width:control.touch,height:control.touch,alignItems:'center',justifyContent:'center',borderRadius:control.touch/2,backgroundColor:p.cell,transform:[{scale:pressed?.97:1}]})}><Icon name="reload-outline" size={22} color={p.text}/></Pressable>:null}{onFinish&&(!idle||restOver||awaitingChoice)?<Pressable accessibilityRole="button" onPress={quit} style={{minHeight:control.touch,justifyContent:'center',paddingHorizontal:space.xxs}}><Text style={{...type.label,color:p.muted}}>마치기</Text></Pressable>:null}</>}><FocusMenuButton colors={p} noise={noise} alarmOn={alarm?.on} onPress={()=>{confirm.stay();setMenuOpen(true)}}/><FocusMenu open={menuOpen} close={()=>setMenuOpen(false)} colors={p} inverted={inverted} alarm={alarm} onRotate={onRotate} landscape={landscape} subject={subject} onLeaveNote={(phase==='focus'||awaitingChoice)?onLeaveNote:undefined} onAdjust={onAdjust&&!idle&&!journey?()=>setAdjusting(true):undefined} onFinish={(!idle||restOver||awaitingChoice)&&onFinish?quit:undefined} canPark={phase==='focus'}/></FeatureBoundary><FeatureBoundary name="focusParking" fallback={null}><ParkingRestSheet open={parkingOpen} close={closeParking} colors={p} inverted={inverted} landscape={landscape}/></FeatureBoundary><CloseControl color={p.muted} accessibilityLabel="집중 시계 닫기" onPress={onClose}/></View>
  </View>
  {onFinish?<FeatureBoundary name="quitSheet" fallback={null}><QuitSheet open={confirm.open} penalty={quitPenalty} studied={studiedSeconds??journey?.studied} offerThreeMore={phase==='focus'&&threeMore?.left===null&&!!threeMore.offer} onThreeMore={chooseThreeMore} onStay={stay} onClose={confirm.stay} onQuit={quit}/></FeatureBoundary>:null}
 </View>;
}
