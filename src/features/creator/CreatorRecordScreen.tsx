import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,PanResponder,Pressable,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {BlurView} from 'expo-blur';
import {CameraView,useCameraPermissions,useMicrophonePermissions} from 'expo-camera';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {clock,clock2,lineAt,linePieces,marksUpTo,paceLabel,positionForUnits,promptLines,readAloudMarks,readFrontier,scriptText,estimateSeconds,shouldSwitchToTime,SIZE_RANGE,SPM_RANGE,
 SHORTS_MAX_SECONDS,speechUnits,syllablesPerMinute,takeStats,timedUnits,unitsBefore,type ReadMarks,type TakeStats} from './creatorModel';
import {addTake,setPrefs,useCreator} from './creatorStore';
import {creatorSpeechModule,createFollowListener,FOLLOW_REASON,type FollowListener} from './creatorSpeech';
import {deleteCacheFile,openSettings,requestPhotoAddOnly,restorePlaybackAudio,saveVideoToPhotos,stopOtherAudio} from './creatorDevice';
import {CAMERA_COLORS as K,ON_PINK,PINK,REC_RED,type} from './creatorStyle';

type Props=NativeStackScreenProps<RootStackParamList,'CreatorRecord'>;
type Phase='ready'|'countdown'|'recording'|'saving'|'failed';
type Mode='voice'|'time'|'manual';
type Pending={uri:string;seconds:number;stats:TakeStats};
/** 녹화 시작 뒤 음성 인식을 켜기까지 기다리는 시간(카메라가 마이크를 먼저 잡게). */
export const SPEECH_DELAY_MS=300;
const TICK_MS=250,MAX_SECONDS=SHORTS_MAX_SECONDS;

/** 시안 4·5: 앞 카메라 위에 대본(프롬프터), 아래에 설정과 촬영 버튼. 세로 고정, 최대 60초. */
export function CreatorRecordScreen({navigation,route}:Props){
 const insets=useSafeAreaInsets(),{state,ready}=useCreator();
 const script=state.scripts.find(s=>s.id===route.params.scriptId);
 const [camPerm,askCam]=useCameraPermissions(),[micPerm,askMic]=useMicrophonePermissions();
 const prefs=state.prefs;
 const [phase,setPhase]=useState<Phase>('ready'),[count,setCount]=useState(3),[facing,setFacing]=useState<'front'|'back'>('front');
 const [camReady,setCamReady]=useState(false),[mode,setMode]=useState<Mode>('voice'),[note,setNote]=useState(''),[heard,setHeard]=useState('');
 const [manualLine,setManualLine]=useState(0),[paused,setPaused]=useState(false),[,setTick]=useState(0);
 const [error,setError]=useState(''),[photoDenied,setPhotoDenied]=useState(false),[pending,setPending]=useState<Pending|null>(null);
 const cam=useRef<CameraView>(null),listener=useRef<FollowListener|null>(null),discard=useRef(false),alive=useRef(true);
 const recStart=useRef(0),camPaused=useRef(0),camPausedAt=useRef<number|null>(null),promptPaused=useRef(0),promptPausedAt=useRef<number|null>(null);
 const speechReason=useRef<string>(FOLLOW_REASON.unavailable);
 const speechStart=useRef(0),base=useRef({units:0,at:0}),countdownTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),modeRef=useRef<Mode>('voice');
 useEffect(()=>{modeRef.current=mode},[mode]);

 const {source,lines}=useMemo(()=>promptLines(script?.parts??[]),[script?.parts]);
 const expected=useMemo(()=>estimateSeconds(scriptText(script??{parts:[]}),prefs.spm),[script,prefs.spm]);
 const totalUnits=useMemo(()=>speechUnits(source)||1,[source]);

 const now=Date.now();
 const pausedNow=(acc:number,at:number|null)=>acc+(at!==null?now-at:0);
 const elapsedMs=phase==='recording'?Math.max(0,now-recStart.current-pausedNow(camPaused.current,camPausedAt.current)):0;
 const promptMs=phase==='recording'?Math.max(0,now-recStart.current-pausedNow(promptPaused.current,promptPausedAt.current)):0;

 // ── 프롬프터 위치 ──
 const voiceMarks=useMemo(()=>mode==='voice'&&heard?readAloudMarks(source,heard):{read:[],slots:[],pct:0} as ReadMarks,[mode,heard,source]);
 let pos:number,marks:ReadMarks;
 if(mode==='voice'){marks=voiceMarks;pos=readFrontier(marks)}
 else if(mode==='time'){pos=positionForUnits(source,timedUnits(base.current.units,promptMs-base.current.at,prefs.spm));marks=marksUpTo(pos)}
 else{pos=lines[manualLine]?.start??0;marks=marksUpTo(pos)}
 const current=mode==='manual'?Math.min(manualLine,Math.max(0,lines.length-1)):lineAt(lines,pos);
 const progress=Math.min(1,unitsBefore(source,pos)/totalUnits);

 // ── 시간 흐름: 화면 갱신 + 목소리 → 시간 넘기기 전환 ──
 const switchToTime=useCallback((message:string)=>{
  if(modeRef.current!=='voice')return;
  const t=Date.now(),pm=t-recStart.current-(promptPaused.current+(promptPausedAt.current!==null?t-promptPausedAt.current:0));
  const h=listener.current?.text()??'';
  base.current={units:unitsBefore(source,h?readFrontier(readAloudMarks(source,h)):0),at:pm};
  modeRef.current='time';setMode('time');setNote(message);
 },[source]);
 useEffect(()=>{
  if(phase!=='recording')return;
  const id=setInterval(()=>{
   setTick(n=>n+1);
   const l=listener.current;
   if(modeRef.current==='voice'&&l&&speechStart.current&&promptPausedAt.current===null&&
    shouldSwitchToTime({startedAt:speechStart.current,lastResultAt:l.lastResultAt(),now:Date.now(),failed:l.failed(),pausedMs:promptPaused.current}))
    switchToTime(l.failed()?FOLLOW_REASON.failed:FOLLOW_REASON.silent);
  },TICK_MS);
  return()=>clearInterval(id);
 },[phase,switchToTime]);
 useEffect(()=>()=>{alive.current=false;discard.current=true;listener.current?.cancel();if(countdownTimer.current)clearTimeout(countdownTimer.current);try{cam.current?.stopRecording()}catch{};void restorePlaybackAudio()},[]);

 // ── 녹화 ──
 async function startSpeech(){
  if(!alive.current||discard.current)return;
  const module=creatorSpeechModule(),wanted:Mode=prefs.follow==='manual'?'manual':'voice';
  speechReason.current=FOLLOW_REASON.unavailable;
  if(!module){if(wanted==='voice'){base.current={units:0,at:0};setMode('time');modeRef.current='time';setNote(FOLLOW_REASON.unavailable)}return}
  const l=createFollowListener(module,{onText:t=>{if(alive.current)setHeard(t)},onFail:r=>{if(alive.current)switchToTime(r==='silent'?FOLLOW_REASON.silent:FOLLOW_REASON.failed)}},recStart.current);
  listener.current=l;speechStart.current=Date.now();
  const r=await l.start();
  if(!alive.current||discard.current){l.cancel();return}
  if(!r.ok){listener.current=null;speechReason.current=r.message;if(wanted==='voice')switchToTime(r.message);return}
  speechStart.current=Date.now();
 }
 async function finish(uri:string|undefined){
  const l=listener.current;listener.current=null;
  if(discard.current){l?.cancel();await deleteCacheFile(uri);return}
  setPhase('saving');
  const seconds=Math.min(MAX_SECONDS,Math.round((Date.now()-recStart.current-camPaused.current-(camPausedAt.current!==null?Date.now()-camPausedAt.current:0))/1000));
  const got=l?await l.stop():{text:'',segments:[]};
  await restorePlaybackAudio();
  const followMode:TakeStats['followMode']=modeRef.current;
  const stats=takeStats({source,heard:got.text,segments:got.segments,seconds,recognized:!!l,reason:l?undefined:speechReason.current,followMode});
  if(!uri){if(alive.current){setPhase('failed');setError('영상 파일을 받지 못했어요. 다시 찍어 주세요.')}return}
  await save({uri,seconds,stats});
 }
 async function save(p:Pending){
  setPhase('saving');setError('');setPhotoDenied(false);
  const r=await saveVideoToPhotos(p.uri);
  if(!alive.current)return;
  if(!r.ok){setPending(p);setPhase('failed');setError(r.message);setPhotoDenied(r.reason==='denied');return}
  try{
   const take=await addTake({scriptId:script!.id,scriptTitle:script!.title,kind:script!.kind,at:new Date().toISOString(),seconds:p.seconds,saved:true,stats:p.stats,...(r.sizeBytes?{sizeBytes:r.sizeBytes}:{})});
   setPending(null);navigation.replace('CreatorReview',{takeId:take.id});
  }catch(e){setPending(null);setPhase('failed');setError((e instanceof Error?e.message:'기록을 남기지 못했어요.')+' 영상은 사진 앱에 저장됐어요.')}
 }
 function record(){
  const c=cam.current;if(!c)return;
  discard.current=false;recStart.current=Date.now();camPaused.current=0;camPausedAt.current=null;promptPaused.current=0;promptPausedAt.current=null;
  speechStart.current=0;base.current={units:0,at:0};setHeard('');setNote('');setManualLine(0);setPaused(false);
  const first:Mode=prefs.follow==='manual'?'manual':'voice';modeRef.current=first;setMode(first);
  setPhase('recording');
  let promise:Promise<{uri:string}|undefined>;
  try{promise=c.recordAsync({maxDuration:MAX_SECONDS})}catch{setPhase('failed');setError('녹화를 시작하지 못했어요. 닫았다가 다시 열어 주세요.');return}
  setTimeout(()=>{void startSpeech()},SPEECH_DELAY_MS);
  promise.then(res=>finish(res?.uri)).catch(()=>{listener.current?.cancel();listener.current=null;if(alive.current&&!discard.current){setPhase('failed');setError('녹화가 멈췄어요. 다시 찍어 주세요.')}});
 }
 async function begin(){
  if(!camReady||phase!=='ready'||!script)return;
  setError('');
  await stopOtherAudio();
  const photo=await requestPhotoAddOnly();
  if(!photo.granted){setPhotoDenied(true);setError('찍은 영상을 사진 앱에 저장하려면 사진 추가 권한이 필요해요. 설정에서 허용해 주세요.');return}
  if(!prefs.countdown){record();return}
  setPhase('countdown');setCount(3);
  const step=(n:number)=>{countdownTimer.current=setTimeout(()=>{if(!alive.current)return;if(n<=1){record();return}setCount(n-1);step(n-1)},1000)};
  step(3);
 }
 function stop(){try{cam.current?.stopRecording()}catch{}}
 function restart(){
  discard.current=true;listener.current?.cancel();listener.current=null;stop();
  setPhase('ready');setHeard('');setNote('');setPaused(false);
 }
 async function togglePause(){
  const t=Date.now(),c=cam.current;
  let camToggled=false;
  try{if(c?.getSupportedFeatures?.().toggleRecordingAsyncAvailable){await c.toggleRecordingAsync();camToggled=true}}catch{}
  if(!paused){promptPausedAt.current=t;if(camToggled)camPausedAt.current=t;setPaused(true);if(!camToggled)setNote('녹화는 계속돼요. 대본만 멈췄어요.')}
  else{
   if(promptPausedAt.current!==null){promptPaused.current+=t-promptPausedAt.current;promptPausedAt.current=null}
   if(camPausedAt.current!==null){camPaused.current+=t-camPausedAt.current;camPausedAt.current=null}
   setPaused(false);
  }
 }
 function nudge(step:number){
  if(!lines.length)return;
  if(mode==='manual'){setManualLine(i=>Math.max(0,Math.min(lines.length-1,i+step)));return}
  if(mode==='time'){
   const target=Math.max(0,Math.min(lines.length-1,current+step));
   base.current={units:unitsBefore(source,lines[target].start),at:promptMs};setTick(n=>n+1);
  }
 }
 const pan=useMemo(()=>PanResponder.create({
  onMoveShouldSetPanResponder:(_e,g)=>Math.abs(g.dy)>12,
  onPanResponderRelease:(_e,g)=>{if(g.dy<-30)nudgeRef.current(1);else if(g.dy>30)nudgeRef.current(-1)},
 }),[]);
 const nudgeRef=useRef(nudge);nudgeRef.current=nudge;

 // ── 권한 ──
 if(!ready||!camPerm||!micPerm)return <View style={[styles.fill,styles.center]}><ActivityIndicator color={K.text}/></View>;
 if(!script)return <Blocked insets={insets} icon="document-text-outline" text="이 대본을 찾지 못했어요." onClose={()=>navigation.goBack()}/>;
 if(!camPerm.granted||!micPerm.granted){
  const need=!camPerm.granted&&!micPerm.granted?'카메라와 마이크':!camPerm.granted?'카메라':'마이크';
  const canAsk=(!camPerm.granted&&camPerm.canAskAgain)||(!micPerm.granted&&micPerm.canAskAgain);
  return <Blocked insets={insets} icon="videocam-outline" text={`영상을 찍으려면 ${need} 권한이 필요해요. 영상은 사진 앱에만 저장되고 서버로 보내지 않아요.`}
   action={canAsk?'권한 허용하기':'설정에서 허용하기'} onAction={async()=>{if(!canAsk){openSettings();return}if(!camPerm.granted)await askCam();if(!micPerm.granted)await askMic()}} onClose={()=>navigation.goBack()}/>;
 }

 const recording=phase==='recording',live=recording&&!!heard&&mode==='voice'?syllablesPerMinute(heard,elapsedMs/1000):null;
 const visible=lines.slice(Math.max(0,current-(recording?1:0)),current+3);
 const fs=prefs.size;
 const prompter=<View {...(recording&&mode!=='voice'?pan.panHandlers:{})}>
  <Pressable accessibilityRole="button" accessibilityLabel={recording&&mode!=='voice'?'다음 줄로 넘기기':'대본'} disabled={!recording||mode==='voice'} onPress={()=>nudge(1)}>
   <Glass style={{borderRadius:20,padding:16,gap:6}}>
    {lines.length?visible.map((l,k)=>{
     const i=lines.indexOf(l),isCur=i===current,past=i<current;
     if(isCur&&recording)return <Text key={i} testID="prompt-current" style={{fontSize:fs,lineHeight:fs*1.35,fontWeight:'700'}}>
      {linePieces(l,marks).map((p,j)=><Text key={j} style={{color:p.kind==='read'?K.text:'rgba(245,245,242,0.55)'}}>{p.text}</Text>)}
     </Text>;
     return <Text key={i} style={{fontSize:fs,lineHeight:fs*1.35,fontWeight:isCur?'700':'600',color:isCur?K.text:past?'rgba(245,245,242,0.3)':'rgba(245,245,242,0.55)'}}>{l.text}</Text>;
    }):<Text style={[type.text,{color:K.text2}]}>대본이 비어 있어요. 대본 화면에서 줄을 써 주세요.</Text>}
    {recording?<View accessibilityRole="progressbar" accessibilityLabel={`대본 ${Math.round(progress*100)}% 읽음`} style={{height:4,borderRadius:2,backgroundColor:'rgba(255,255,255,0.15)',marginTop:10,overflow:'hidden'}}>
     <View style={{width:`${Math.round(progress*100)}%`,height:4,backgroundColor:PINK}}/>
    </View>:null}
   </Glass>
  </Pressable>
 </View>;

 return <View style={styles.fill}>
  <CameraView ref={cam} style={StyleSheet.absoluteFill} facing={facing} mode="video" mute={false} onCameraReady={()=>setCamReady(true)}
   onMountError={()=>{setError('카메라를 열지 못했어요. 닫았다가 다시 열어 주세요.')}}/>
  <View style={{position:'absolute',left:16,right:16,top:insets.top+8,gap:10}}>
   {prompter}
   {phase==='ready'||phase==='countdown'?<>
    <View style={{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:4}}><Ionicons name="arrow-up" size={14} color={K.text2}/><Text style={[type.caption,{color:K.text2}]}>카메라 바로 아래예요. 눈이 렌즈 가까이 가요.</Text></View>
    <View style={{flexDirection:'row',justifyContent:'flex-end'}}><MiniGlass icon={prefs.follow==='auto'?'mic-outline':'hand-left-outline'} text={prefs.follow==='auto'?'목소리를 듣고 넘겨요':'화면을 눌러 넘겨요'}/></View>
   </>:null}
   {recording?<View style={{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:8}}>
    <Glass style={styles.mini}><View accessibilityLabel="녹화 중" style={{width:8,height:8,borderRadius:4,backgroundColor:REC_RED}}/><Text style={[type.caption,{color:K.text,fontWeight:'700',fontVariant:['tabular-nums']}]}>{clock2(elapsedMs/1000)}</Text><Text style={[type.caption,{color:K.text2}]}>/ 약 {clock(expected)}</Text></Glass>
    {live?<MiniGlass icon="speedometer-outline" text={`말하는 속도 ${paceLabel(live)}`}/>:mode==='manual'?<MiniGlass icon="hand-left-outline" text="눌러서 다음 줄"/>:null}
   </View>:null}
   {recording&&note?<Glass style={{borderRadius:14,padding:10,gap:8}}>
    <Text style={[type.caption,{color:K.text}]}>{note}</Text>
    {mode==='time'?<View style={{flexDirection:'row',alignItems:'center',gap:8}}>
     <Stepper label="느리게" icon="remove" onPress={()=>void setPrefs({spm:Math.max(SPM_RANGE.min,prefs.spm-SPM_RANGE.step)})}/>
     <Text style={[type.caption,{color:K.text,fontVariant:['tabular-nums']}]}>{`분당 ${prefs.spm}자`}</Text>
     <Stepper label="빠르게" icon="add" onPress={()=>void setPrefs({spm:Math.min(SPM_RANGE.max,prefs.spm+SPM_RANGE.step)})}/>
     <Text style={[type.caption,{color:K.text2,flex:1}]}>대본을 눌러 넘기거나 위아래로 밀어요</Text>
    </View>:null}
   </Glass>:null}
  </View>
  {phase==='countdown'?<View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.center]}><Text accessibilityLabel={`${count}초 뒤 시작`} style={{fontSize:96,fontWeight:'800',color:K.text}}>{count}</Text></View>:null}
  <View style={{position:'absolute',left:16,right:16,bottom:insets.bottom+16,gap:14}}>
   {error?<Glass style={{borderRadius:14,padding:12,gap:10}}>
    <Text accessibilityRole="alert" style={[type.caption,{color:K.text}]}>{error}</Text>
    <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>
     {photoDenied?<SmallButton label="설정 열기" onPress={openSettings}/>:null}
     {pending?<SmallButton label="다시 저장" primary onPress={()=>void save(pending)}/>:null}
     {pending?<SmallButton label="버리기" onPress={()=>{void deleteCacheFile(pending.uri);setPending(null);setError('');setPhase('ready')}}/>:null}
     {!pending&&phase==='failed'?<SmallButton label="다시 찍기" primary onPress={()=>{setError('');setPhase('ready')}}/>:null}
    </View>
   </Glass>:null}
   {phase==='ready'?<Glass style={{borderRadius:20,paddingHorizontal:16,paddingVertical:4}}>
    <PanelRow title="대본 크기"><Stepper label="작게" icon="remove" onPress={()=>void setPrefs({size:Math.max(SIZE_RANGE.min,fs-SIZE_RANGE.step)})}/><Text style={[type.body,{color:K.text,minWidth:28,textAlign:'center',fontVariant:['tabular-nums']}]}>{fs}</Text><Stepper label="크게" icon="add" onPress={()=>void setPrefs({size:Math.min(SIZE_RANGE.max,fs+SIZE_RANGE.step)})}/></PanelRow>
    <PanelRow title="넘기는 방법"><MiniSeg value={prefs.follow} onChange={v=>void setPrefs({follow:v})}/></PanelRow>
    <PanelRow title="3초 세고 시작"><Switch label="3초 세고 시작" on={prefs.countdown} onChange={v=>void setPrefs({countdown:v})}/></PanelRow>
    <PanelRow title="화면 방향" last><Ionicons name="phone-portrait-outline" size={16} color={K.text2}/><Text style={[type.caption,{color:K.text2}]}>세로 고정</Text></PanelRow>
   </Glass>:null}
   {phase==='saving'?<View style={[styles.center,{gap:8}]}><ActivityIndicator color={K.text}/><Text style={[type.caption,{color:K.text}]}>사진 앱에 저장하는 중이에요</Text></View>
   :<View style={{flexDirection:'row',justifyContent:'space-around',alignItems:'flex-start'}}>
    {recording?<>
     <Control label="처음부터"><CircleButton label="처음부터" icon="refresh-outline" onPress={restart}/></Control>
     <Control label="끝내기"><Pressable accessibilityRole="button" accessibilityLabel="끝내기" onPress={stop} style={styles.recOuter}><View style={{width:28,height:28,borderRadius:6,backgroundColor:REC_RED}}/></Pressable></Control>
     <Control label={paused?'이어서':'멈추기'}><CircleButton label={paused?'이어서':'잠깐 멈추기'} icon={paused?'play':'pause'} primary onPress={()=>void togglePause()}/></Control>
    </>:<>
     <Control label="닫기"><CircleButton label="닫기" icon="close" onPress={()=>navigation.goBack()} disabled={phase==='countdown'}/></Control>
     <Control label={phase==='countdown'?'곧 시작해요':prefs.countdown?'누르면 3초 뒤 시작해요':'누르면 바로 시작해요'}>
      <Pressable accessibilityRole="button" accessibilityLabel="촬영 시작" accessibilityState={{disabled:!camReady||phase!=='ready'}} disabled={!camReady||phase!=='ready'} onPress={()=>void begin()} style={[styles.recOuter,{opacity:camReady?1:0.5}]}>
       <View style={{width:56,height:56,borderRadius:28,backgroundColor:REC_RED}}/>
      </Pressable>
     </Control>
     <Control label="바꾸기"><CircleButton label="카메라 바꾸기" icon="camera-reverse-outline" onPress={()=>setFacing(f=>f==='front'?'back':'front')} disabled={phase!=='ready'}/></Control>
    </>}
   </View>}
  </View>
 </View>;
}

// ── 작은 조각들(촬영 화면은 늘 어두운 글래스) ──
function Glass({style,children}:{style?:object;children:React.ReactNode}){
 return <View style={[{overflow:'hidden',backgroundColor:'rgba(20,20,22,0.55)',borderWidth:StyleSheet.hairlineWidth,borderColor:'rgba(255,255,255,0.14)'},style]}>
  <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill}/>{children}
 </View>;
}
function MiniGlass({icon,text}:{icon:React.ComponentProps<typeof Ionicons>['name'];text:string}){
 return <Glass style={styles.mini}><Ionicons name={icon} size={14} color={K.text}/><Text style={[type.caption,{color:K.text}]}>{text}</Text></Glass>;
}
function PanelRow({title,children,last}:{title:string;children:React.ReactNode;last?:boolean}){
 return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:48,borderBottomWidth:last?0:StyleSheet.hairlineWidth,borderBottomColor:'rgba(255,255,255,0.14)'}}>
  <Text style={[type.text,{color:K.text}]}>{title}</Text><View style={{flexDirection:'row',alignItems:'center',gap:8}}>{children}</View>
 </View>;
}
function Stepper({label,icon,onPress}:{label:string;icon:'add'|'remove';onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={{width:32,height:32,borderRadius:16,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.12)'}}><Ionicons name={icon} size={18} color={K.text}/></Pressable>;
}
function MiniSeg({value,onChange}:{value:'auto'|'manual';onChange:(v:'auto'|'manual')=>void}){
 return <View style={{flexDirection:'row',padding:2,borderRadius:10,backgroundColor:'rgba(255,255,255,0.1)'}}>
  {(['auto','manual'] as const).map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:value===v}} onPress={()=>onChange(v)} style={{height:30,paddingHorizontal:14,borderRadius:8,justifyContent:'center',backgroundColor:value===v?PINK:'transparent'}}>
   <Text style={{fontSize:13,fontWeight:'600',color:value===v?ON_PINK:K.text}}>{v==='auto'?'자동':'수동'}</Text>
  </Pressable>)}
 </View>;
}
function Switch({label,on,onChange}:{label:string;on:boolean;onChange:(v:boolean)=>void}){
 return <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{checked:on}} onPress={()=>onChange(!on)} style={{width:51,height:31,borderRadius:16,padding:2,backgroundColor:on?PINK:'rgba(255,255,255,0.2)',alignItems:on?'flex-end':'flex-start'}}>
  <View style={{width:27,height:27,borderRadius:14,backgroundColor:on?ON_PINK:'#fff'}}/>
 </Pressable>;
}
function Control({label,children}:{label:string;children:React.ReactNode}){
 return <View style={{alignItems:'center',gap:6,width:110}}>{children}<Text style={[type.caption,{color:K.text,textAlign:'center'}]}>{label}</Text></View>;
}
function CircleButton({label,icon,onPress,primary,disabled}:{label:string;icon:React.ComponentProps<typeof Ionicons>['name'];onPress:()=>void;primary?:boolean;disabled?:boolean}){
 const body=<Ionicons name={icon} size={22} color={primary?ON_PINK:K.text}/>;
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} style={{opacity:disabled?0.4:1}}>
  {primary?<View style={[styles.circle,{backgroundColor:PINK}]}>{body}</View>:<Glass style={styles.circle}>{body}</Glass>}
 </Pressable>;
}
function SmallButton({label,onPress,primary}:{label:string;onPress:()=>void;primary?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{height:40,paddingHorizontal:14,borderRadius:14,justifyContent:'center',backgroundColor:primary?PINK:'rgba(255,255,255,0.14)'}}>
  <Text style={{fontSize:14,fontWeight:'600',color:primary?ON_PINK:K.text}}>{label}</Text>
 </Pressable>;
}
function Blocked({insets,icon,text,action,onAction,onClose}:{insets:{top:number};icon:React.ComponentProps<typeof Ionicons>['name'];text:string;action?:string;onAction?:()=>void;onClose:()=>void}){
 return <View style={[styles.fill,{paddingTop:insets.top+60,paddingHorizontal:24,alignItems:'center',gap:16}]}>
  <Ionicons name={icon} size={40} color={K.text}/>
  <Text style={[type.text,{color:K.text,textAlign:'center'}]}>{text}</Text>
  {action&&onAction?<SmallButton label={action} primary onPress={onAction}/>:null}
  <SmallButton label="닫기" onPress={onClose}/>
 </View>;
}
const styles=StyleSheet.create({
 fill:{flex:1,backgroundColor:'#050506'},
 center:{alignItems:'center',justifyContent:'center'},
 mini:{flexDirection:'row',alignItems:'center',gap:6,height:32,paddingHorizontal:12,borderRadius:16},
 circle:{width:56,height:56,borderRadius:28,alignItems:'center',justifyContent:'center'},
 recOuter:{width:76,height:76,borderRadius:38,borderWidth:4,borderColor:'#fff',alignItems:'center',justifyContent:'center'},
});
