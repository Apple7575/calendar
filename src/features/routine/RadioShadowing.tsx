import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AppState,Pressable,ScrollView,StyleSheet,Switch,Text,View,type GestureResponderHandlers} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Audio} from 'expo-av';
import type {LongProgram} from '../../lib/longRadio';
import {pauseLongRadio} from '../../lib/longRadioPlayer';
import {stopRadio} from '../../lib/commuteRadioPlayer';
import {playbackAudioMode} from '../../lib/focusNoise';
import {registerStudyAudio} from '../../lib/studyAudioFocus';
import {PODCAST_PURPLE} from './podcastTheme';
import {coverOf,radioTranscriptMatches,shadowLines} from './radioPodcast';
import {RadioCover} from './RadioCovers';
import {createRadioSpeechSession,radioSpeechModule,type RadioSpeechSession} from './radioShadowSpeech';
import {createRadioSentenceReader,radioSentenceClip} from './radioSentenceReader';
import {createShadowVoicePlayer,deleteShadowTake} from './radioShadowVoice';
import {LYRIC_CURRENT,LYRIC_KO_CURRENT} from './LongRadioTranscriptRow';
import {Handle,MinimizeSheet} from './radio/FullPlayer';
import {GlassButton} from './radio/GlassButton';
import {GlassFill,GlassPopover,usePopoverAnchor} from './radio/GlassPopover';
import {SpeedBubble} from './radio/SpeedBubble';
import {setRadioShadowRate,useRadioSettings} from './radio/radioSettingsStore';
import {Icon,Notice} from './ui';

type IconName=React.ComponentProps<typeof Icon>['name'];
const FG='#FFFFFF',SOFT='rgba(255,255,255,0.85)',MUTED='rgba(235,235,245,0.6)';
/** 스위치는 전체 플레이어 보기 설정과 같은 밝은 보라, 큰 말하기 원은 흰 아이콘이 잘 보이는 진한 보라. */
const TRACK=PODCAST_PURPLE.dark.primary,SPEAK=PODCAST_PURPLE.light.primary;
/** 지금 연습 문장: 가사형 대본과 같은 글자(시스템 글꼴, 줄간격 1.5)를 조금 더 크게, 굵게. */
const SHADOW_SIZE=22,SHADOW_LINE=33;

/**
 * 따라 말하기(새 디자인). 듣기와 말하기는 따로 누른다(순서 강제 없음, 듣지 않고 다시 말해도 된다).
 * 들린 말은 이 화면에만 보이고 평가·보상이 없다. 방금 말한 내 목소리는 캐시에 가장 최근 한 번만 두었다가
 * 다시 말하기·이전/다음 문장·화면 나가기·앱 백그라운드 때 지운다. 휴대폰 밖으로 보내지 않는다.
 */
export function RadioShadowing({program,programName,initialIndex,canStart,notices,onCollapse,onExit,onOriginal}:{program:LongProgram;programName?:string;initialIndex:number;canStart:boolean;notices?:React.ReactNode;onCollapse?:()=>void;onExit:()=>void;onOriginal?:(parentIndex:number)=>void}){
 const lines=useMemo(()=>shadowLines(program),[program]),hasKo=useMemo(()=>lines.some(l=>!!l.ko),[lines]);
 const [at,setAt]=useState(()=>Math.max(0,lines.findIndex(l=>l.parentIndex===initialIndex)));
 const [listened,setListened]=useState(false),[awaiting,setAwaiting]=useState(false),[confirmed,setConfirmed]=useState(false);
 const [pending,setPending]=useState(false),[listening,setListening]=useState(false),[heard,setHeard]=useState(''),[error,setError]=useState('');
 const [reading,setReading]=useState(false),[showKo,setShowKo]=useState(false),[voice,setVoice]=useState<string|null>(null),[voicePlaying,setVoicePlaying]=useState(false);
 const reader=useRef<ReturnType<typeof createRadioSentenceReader>|null>(null),commandEpoch=useRef(0);
 if(!reader.current)reader.current=createRadioSentenceReader();
 const owner=useRef(Symbol('radio-shadow-voice')).current,player=useRef<ReturnType<typeof createShadowVoicePlayer>|null>(null);
 if(!player.current)player.current=createShadowVoicePlayer(owner);
 const session=useRef<RadioSpeechSession|null>(null),alive=useRef(true),confirming=useRef<RadioSpeechSession|null>(null);
 /** take: 확인 전 이번 말하기의 녹음. kept: 확인한 가장 최근 한 번(내 목소리 버튼). */
 const take=useRef<string|null>(null),kept=useRef<string|null>(null);
 /** 녹음이 말하기를 망친 적이 있으면 이 화면에서는 녹음 없이 말한다. */
 const noRecord=useRef(false);
 const draining=useRef<Promise<boolean>>(Promise.resolve(true));
 const confirmRef=useRef<()=>Promise<void>>(async()=>{});
 const info=usePopoverAnchor(),settings=usePopoverAnchor();
 /** 듣기 속도(#QLPX7): 플레이어와 같은 1×~2× 말풍선. 저장해 두고 다음 연습에도 쓴다. */
 const {shadowRate}=useRadioSettings();
 const dropTake=useCallback(()=>{const uri=take.current;take.current=null;deleteShadowTake(uri)},[]);
 const dropVoice=useCallback(()=>{const uri=kept.current;kept.current=null;void player.current!.stop();deleteShadowTake(uri);if(alive.current){setVoice(null);setVoicePlaying(false)}},[]);
 const cancel=useCallback(()=>{
  commandEpoch.current++;const old=session.current;session.current=null;confirming.current=null;dropTake();
  const wait=Promise.all([draining.current,old?.cancel()??Promise.resolve(),reader.current?.stop()??Promise.resolve()]).then(async([previous])=>{
   if(!previous)return false;await Audio.setAudioModeAsync(playbackAudioMode());return true;
  }).catch(()=>{if(alive.current)setError('이전 음성 인식의 종료를 확인하지 못했어요. 지금은 다시 시작하지 않아요.');return false});
  draining.current=wait;return wait;
 },[dropTake]);
 /** 화면을 나가거나 앱이 뒤로 갈 때: 인식·읽기를 멈추고 녹음 파일을 모두 지운다. */
 const leave=useCallback(()=>{void cancel();dropVoice()},[cancel,dropVoice]);
 useEffect(()=>{alive.current=true;return()=>{leave();alive.current=false}},[leave]);
 useFocusEffect(useCallback(()=>()=>{leave()},[leave]));
 useEffect(()=>registerStudyAudio(owner,async()=>{await player.current!.stop();if(alive.current)setVoicePlaying(false)}),[owner]);
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state==='background'){leave();setReading(false);setListening(false);setAwaiting(false);setPending(false);setError('연습을 멈췄어요. 다시 시작해 주세요.')}});return()=>sub.remove()},[leave]);
 useEffect(()=>{if(!canStart){void cancel();void player.current!.stop();setVoicePlaying(false);setReading(false);setListening(false);setAwaiting(false);setPending(false)}},[canStart,cancel]);
 useEffect(()=>{if(!listening)return;const timer=setTimeout(()=>{void cancel();setListening(false);setAwaiting(false);setError('30초가 지나 연습을 멈췄어요. 말하기를 다시 눌러 주세요.')},30000);return()=>clearTimeout(timer)},[listening,cancel]);
 const line=lines[at];
 if(!line)return <Notice tone="info">따라 말할 원문이 없어요.</Notice>;
 const clip=radioSentenceClip(program,line),hasClip=clip!==undefined;
 const langName=program.lang==='en'?'영어':'일본어',unit=program.unit??'문장';
 const stopVoice=async()=>{await player.current!.stop();if(alive.current)setVoicePlaying(false)};
 /** [듣기]: 한 문장 듣기/다시 듣기, 읽는 중이면 멈추기. 들린 말·내 목소리는 그대로 둔다. */
 const listen=async()=>{
  if(reading){try{await reader.current!.stop();if(alive.current)setReading(false)}catch{setError(hasClip?'한 문장 듣기를 멈추지 못했어요.':'기기 읽기를 멈추지 못했어요.')}return}
  const stopping=cancel(),token=commandEpoch.current;setReading(false);setError('');if(!canStart)return;setPending(true);
  try{if(!await stopping||!alive.current||token!==commandEpoch.current)return;await stopVoice();await pauseLongRadio();await stopRadio();if(!alive.current||token!==commandEpoch.current)return;await reader.current!.read(line.text,{onStart:()=>{if(alive.current)setReading(true)},onDone:()=>{if(alive.current){setReading(false);setListened(true)}},onError:message=>{if(alive.current){setReading(false);setError(message)}}},clip,shadowRate)}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:hasClip?'한 문장 듣기를 시작하지 못했어요.':'기기 읽기를 시작하지 못했어요.')}
  finally{if(alive.current&&token===commandEpoch.current)setPending(false)}
 };
 /** [말하기]: 언제든 시작(듣기 먼저 아니어도). 지난 내 목소리는 지우고 이번 말을 새로 녹음한다. */
 const begin=async()=>{
  if(pending||awaiting||!canStart)return;
  const module=radioSpeechModule();
  if(!module){setError(`${langName} 기기 내 음성 인식은 지원하는 아이폰 빌드에서 사용할 수 있어요.`);return}
  await speak(module,!noRecord.current,false);
 };
 const speak=async(module:NonNullable<ReturnType<typeof radioSpeechModule>>,record:boolean,retried:boolean)=>{
  dropVoice();
  const stopping=cancel(),token=commandEpoch.current;setPending(true);setAwaiting(true);setHeard('');setConfirmed(false);if(!retried)setError('');
  const mine=()=>alive.current&&session.current===current;
  const current:RadioSpeechSession=createRadioSpeechSession(module,text=>{if(mine())setHeard(text)},message=>{if(mine())setError(message)},()=>{
   if(!mine()||confirming.current===current)return;
   setListening(false);
   if(current.recording()&&current.failed())noRecord.current=true;
   if(current.errored()){session.current=null;dropTake();setAwaiting(false);if(!current.text())setError(previous=>previous||'들린 말이 없어요. 말하기를 눌러 다시 시도해 주세요.');return} // 오류로 끝난 말은 확인하지 않고 들린 말만 보인다
   if(current.text())void confirmRef.current(); // 말을 멈추면 인식이 저절로 끝난다: 들린 말을 그대로 확인
   else{session.current=null;dropTake();setAwaiting(false);setError(previous=>previous||'들린 말이 없어요. 말하기를 눌러 다시 시도해 주세요.')}
  },program.lang==='en'?'en-US':'ja-JP',{record,onAudio:uri=>{if(mine()){if(take.current&&take.current!==uri)deleteShadowTake(take.current);take.current=uri}else deleteShadowTake(uri)}});
  session.current=current;
  try{
   if(!await stopping||!alive.current||token!==commandEpoch.current){if(alive.current&&session.current===current){session.current=null;setAwaiting(false)}void current.cancel();return}
   await reader.current!.stop();setReading(false);await stopVoice();await pauseLongRadio();await stopRadio();
   const active=await current.start();if(active&&mine()&&token===commandEpoch.current)setListening(true);
  }catch(e){
   if(record)noRecord.current=true;
   const retry=record&&current.failed()&&!retried&&alive.current&&token===commandEpoch.current;
   if(alive.current&&session.current===current){session.current=null;dropTake();setAwaiting(false);setListening(false);setError(e instanceof Error?e.message:'음성 인식을 시작하지 못했어요.')}
   if(!retry){void current.cancel();return}
   try{await current.cancel()}catch{/* still draining: the retry reports busy */}
   if(!alive.current||token!==commandEpoch.current)return;
   setError('이번엔 내 목소리 녹음 없이 진행해요.');
   await speak(module,false,true); // 녹음이 문제였을 수 있으니 한 번만 바로 녹음 없이 다시
  }
  finally{if(alive.current&&token===commandEpoch.current)setPending(false)}
 };
 /** [다 했어요]: 인식을 마치고 들린 말을 보인다. 녹음이 있으면 내 목소리 버튼이 생긴다. */
 const confirm=async()=>{
  const current=session.current,token=commandEpoch.current;if(!current||confirming.current===current)return;confirming.current=current;setPending(true);
  try{
   const text=await current.finish();if(!alive.current||session.current!==current||token!==commandEpoch.current)return;
   session.current=null;confirming.current=null;setListening(false);setAwaiting(false);await Audio.setAudioModeAsync(playbackAudioMode());
   if(current.recording()&&current.failed())noRecord.current=true;
   if(!text.trim()){dropTake();setError('들린 말이 없어요. 말하기를 눌러 다시 시도해 주세요.');return}
   if(current.errored()){dropTake();setHeard(text);return} // 오류로 끝난 말: 들린 말만 보이고 확인·녹음은 하지 않는다
   setHeard(text);setConfirmed(true);
   const uri=take.current;take.current=null;if(uri&&current.recording()){kept.current=uri;setVoice(uri)}else deleteShadowTake(uri);
  }catch(e){if(alive.current&&session.current===current){session.current=null;confirming.current=null;dropTake();setAwaiting(false);setListening(false);setError(e instanceof Error?e.message:'음성 인식 종료를 확인하지 못했어요.')}}
  finally{if(alive.current&&token===commandEpoch.current)setPending(false)}
 };
 confirmRef.current=confirm;
 const playVoice=async()=>{
  const uri=kept.current;if(!uri)return;
  if(voicePlaying){await stopVoice();return}
  if(!canStart)return;
  setError('');
  try{await reader.current!.stop();setReading(false);await pauseLongRadio();await stopRadio();setVoicePlaying(true);await player.current!.play(uri,()=>{if(alive.current)setVoicePlaying(false)})}
  catch{if(alive.current){setVoicePlaying(false);setError('내 목소리를 재생하지 못했어요.')}}
 };
 const move=(step:number)=>{void cancel();dropVoice();void pauseLongRadio();setListening(false);setAwaiting(false);setPending(false);setReading(false);setHeard('');setConfirmed(false);setError('');setListened(false);setAt(n=>Math.min(Math.max(n+step,0),lines.length-1))};
 const exit=()=>{leave();onExit()};
 const listenLabel=reading?(hasClip?'멈추기':'기기 읽기 멈추기'):hasClip?(listened?'한 문장 다시 듣기':'한 문장 듣기'):(listened?'일본어 한 문장 다시 기기 읽기':'일본어 한 문장 기기 읽기');
 const listenCaption=reading?'멈추기':listened?'다시 듣기':'듣기';
 const speakLabel=awaiting?'다 했어요':'말하기 시작',speakCaption=awaiting?'다 했어요':'말하기';
 const status=listening?'기기 내 음성 인식 중 · 따라 말해요':reading?(hasClip?'문장 녹음 듣는 중':'일본어 기기 읽기 중'):pending?'준비 중':confirmed?'들린 말을 확인했어요.':'듣고 따라 말해요. 바로 말해도 돼요.';
 const moveOff=pending||awaiting||reading;
 const card=<View style={s.card}>
  <GlassFill radius={16}/>
  <RadioCover id={coverOf(program)} label={`${program.title} 작은`} size="small"/>
  <View style={s.cardText}>
   <Text numberOfLines={1} style={s.cardTitle}>{program.title}</Text>
   <Text numberOfLines={1} style={s.cardSub}>{`따라 말하기 · ${at+1} / ${lines.length}`}{programName?` · ${programName}`:''}</Text>
  </View>
  <GlassButton dark icon="close" label="연습 끝내기" onPress={exit}/>
 </View>;
 // 손잡이를 끌면 화면 전체가 같이 내려온다(대본과 같은 시트, #DAWRU).
 const body=(drag?:GestureResponderHandlers)=><View style={s.root}>
  {onCollapse?<View testID="player-drag" {...drag}><Handle onCollapse={onCollapse}/>{card}</View>:card}
  {notices}
  <ScrollView style={s.scroll} contentContainerStyle={s.body}>
   <Text style={s.status}>{status}</Text>
   <Text selectable style={s.sentence}>{line.text}</Text>
   {showKo&&line.ko?<Text lineBreakStrategyIOS="hangul-word" style={s.ko}>{line.ko}</Text>:null}
   {onOriginal?<Pressable accessibilityRole="button" accessibilityLabel="원문에서 보기" accessibilityHint={`원본 ${line.parentIndex+1}${unit}로 가요`} hitSlop={6} onPress={()=>{void cancel().then(stopped=>{if(stopped&&alive.current){dropVoice();onOriginal(line.parentIndex)}})}} style={s.origin}>
    <Text style={s.originText}>{`원문에서 보기 · 원본 ${line.parentIndex+1}${unit}`}</Text><Icon name="chevron-forward" size={14} color={MUTED}/>
   </Pressable>:<Text style={s.originText}>{`원본 ${line.parentIndex+1}${unit}`}</Text>}
   {heard?<View style={s.heard}><GlassFill radius={16}/><Text style={s.heardLabel}>내가 말한 것 · 평가하지 않아요</Text><Text selectable style={s.heardText}>{heard}</Text></View>:null}
   {heard&&!radioTranscriptMatches(line.text,heard)?<Text style={s.note}>원문과 인식된 글자가 달라요. 들린 말을 확인해 주세요. 발음 정확도 점수가 아니에요.</Text>:null}
   {error?<Notice tone="warning">{error}</Notice>:null}
  </ScrollView>
  <View style={s.dock}>
   <View style={s.ctrls}>
    <SmallIcon label="이전 연습 문장" icon="play-skip-back" disabled={moveOff||at===0} onPress={()=>move(-1)}/>
    <BigButton label={listenLabel} caption={listenCaption} icon={reading?'pause':listened?'refresh':'play'} disabled={!canStart||pending||awaiting} onPress={()=>void listen()}/>
    <BigButton label={speakLabel} caption={speakCaption} icon={awaiting?'stop':'mic'} primary disabled={!canStart||pending} onPress={()=>void (awaiting?confirm():begin())}/>
    <SmallIcon label="다음 연습 문장" icon="play-skip-forward" disabled={moveOff||at>=lines.length-1} onPress={()=>move(1)}/>
   </View>
   <View style={s.bottom}>
    <View ref={info.ref} collapsable={false}><SmallIcon label="연습 안내 보기" icon="information-circle-outline" onPress={info.show}/></View>
    {awaiting?<Pressable accessibilityRole="button" accessibilityLabel="발화 취소" onPress={()=>{void cancel();setPending(false);setListening(false);setAwaiting(false);setHeard('');setError('취소했어요.')}} style={s.middle}><Text style={s.cancelText}>취소</Text></Pressable>
     :voice?<GlassButton dark pill icon={voicePlaying?'stop':'play'} text="내 목소리" label={voicePlaying?'내 목소리 멈추기':'방금 말한 내 목소리 듣기'} disabled={pending||!canStart} onPress={()=>void playVoice()}/>:<View style={s.middle}/>}
    <View style={s.right}>
     <View style={s.speed}><SpeedBubble label="듣기 속도" align="right" rate={shadowRate} disabled={reading||pending} onChange={rate=>void setRadioShadowRate(rate)}/></View>
     {hasKo?<View ref={settings.ref} collapsable={false}><SmallIcon label="보기 설정" icon="options-outline" onPress={settings.show}/></View>:null}
    </View>
   </View>
  </View>
  <GlassPopover open={info.open} onClose={info.close} anchor={info.anchor} place="above" align="left" width={300} height={280} label="연습 안내">
   <View style={s.popBody}>
    <Text accessibilityRole="header" style={s.popTitle}>따라 말하기</Text>
    <Text style={s.popText}>{hasClip?'한 문장 듣기는 이 문장만 따로 녹음한 소리예요.':'한 문장 듣기는 일본어 기기 목소리예요. 원본 분리 녹음이 아니에요.'} 원본은 {line.parentIndex+1}번째 {unit}에서 확인할 수 있어요.</Text>
    <Text style={s.popText}>듣기와 말하기는 따로 눌러요. 다시 듣지 않고 바로 다시 말해도 돼요.</Text>
    <Text style={s.popText}>방금 말한 내 목소리는 휴대폰 안에 잠깐만 두고, 다시 말하거나 문장을 옮기거나 화면을 나가면 지워요. 밖으로 보내지 않아요.</Text>
    <Text style={s.popText}>인식된 말은 이 화면에만 표시하고 정확도·발음 평가나 보상을 지급하지 않아요.</Text>
   </View>
  </GlassPopover>
  <GlassPopover open={settings.open} onClose={settings.close} anchor={settings.anchor} place="above" align="right" width={240} height={110} label="보기 설정">
   <View style={s.popBody}>
    <Text accessibilityRole="header" style={s.popTitle}>따라 말하기 보기 설정</Text>
    <View style={s.option}><Text style={s.optionText}>한글 뜻 보기</Text><Switch accessibilityLabel="한글 뜻 보기" value={showKo} onValueChange={setShowKo} trackColor={{true:TRACK,false:'rgba(255,255,255,0.2)'}}/></View>
   </View>
  </GlassPopover>
 </View>;
 return onCollapse?<MinimizeSheet onCollapse={onCollapse}>{drag=>body(drag)}</MinimizeSheet>:body();
}

/** 전체 플레이어 가운데 큰 원과 같은 크기(76). 듣기는 유리, 말하기는 보라. 아래 짧은 글자. */
function BigButton({label,caption,icon,primary=false,disabled,onPress}:{label:string;caption:string;icon:IconName;primary?:boolean;disabled:boolean;onPress:()=>void}){
 return <View style={s.bigBox}>
  <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[s.big,primary?s.bigPrimary:s.bigGlass,{opacity:disabled?.4:pressed?.75:1}]}>
   <Icon name={icon} size={34} color={FG}/>
  </Pressable>
  <Text style={s.caption}>{caption}</Text>
 </View>;
}
function SmallIcon({label,icon,disabled=false,onPress}:{label:string;icon:IconName;disabled?:boolean;onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[s.side,{opacity:disabled?.35:1}]}><Icon name={icon} size={26} color={SOFT}/></Pressable>;
}

const s=StyleSheet.create({
 root:{flex:1},
 card:{flexDirection:'row',alignItems:'center',gap:10,padding:10,borderRadius:16,overflow:'hidden',marginBottom:8},
 cardText:{flex:1,minWidth:0},cardTitle:{color:FG,fontSize:15,fontWeight:'700'},cardSub:{color:MUTED,fontSize:12,marginTop:2},
 scroll:{flex:1},body:{paddingVertical:18,gap:14},
 status:{color:MUTED,fontSize:13},
 sentence:{color:LYRIC_CURRENT,fontSize:SHADOW_SIZE,lineHeight:SHADOW_LINE,fontWeight:'700'},
 ko:{color:LYRIC_KO_CURRENT,fontSize:15,lineHeight:22},
 origin:{flexDirection:'row',alignItems:'center',gap:4,minHeight:32,alignSelf:'flex-start'},originText:{color:MUTED,fontSize:13},
 heard:{padding:14,gap:6,borderRadius:16,overflow:'hidden'},heardLabel:{color:MUTED,fontSize:12},heardText:{color:FG,fontSize:18,lineHeight:27},
 note:{color:MUTED,fontSize:13,lineHeight:19},
 dock:{paddingBottom:6},
 ctrls:{flexDirection:'row',alignItems:'flex-start',justifyContent:'space-between',paddingHorizontal:4,marginTop:8},
 bigBox:{alignItems:'center',gap:6},big:{width:76,height:76,borderRadius:38,alignItems:'center',justifyContent:'center'},
 bigGlass:{backgroundColor:'rgba(255,255,255,0.16)',borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.22)'},bigPrimary:{backgroundColor:SPEAK},
 caption:{color:SOFT,fontSize:13,fontWeight:'600'},
 side:{width:56,height:56,alignItems:'center',justifyContent:'center'},right:{flexDirection:'row',alignItems:'center',minWidth:56,justifyContent:'flex-end'},speed:{paddingHorizontal:6},
 bottom:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:12,minHeight:56},
 middle:{minHeight:44,minWidth:88,alignItems:'center',justifyContent:'center'},cancelText:{color:FG,fontSize:15,fontWeight:'600'},
 popBody:{paddingVertical:8},popTitle:{color:FG,fontSize:15,fontWeight:'700',paddingHorizontal:16,paddingVertical:8},
 popText:{color:SOFT,fontSize:14,lineHeight:20,paddingHorizontal:16,paddingBottom:8},
 option:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:46,paddingHorizontal:16},optionText:{color:FG,fontSize:15},
});
