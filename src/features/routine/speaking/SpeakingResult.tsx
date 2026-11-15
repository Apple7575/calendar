import React,{useEffect,useRef,useState} from 'react';
import {Animated,Easing,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {SafeAreaView} from 'react-native-safe-area-context';
import Svg,{Circle} from 'react-native-svg';
import type {ArchiveAttempt,AttemptScores} from '../../../lib/speakingArchive';
import type {SpeakingRecord} from '../../../lib/speaking';
import {useReducedMotion} from '../motion';
import {coverTint} from '../RadioCovers';
import {GlassButton} from '../radio/GlassButton';
import {GlassFill,GlassPopover,usePopoverAnchor} from '../radio/GlassPopover';
import {mixHex} from '../radio/ArtBackdrop';
import {Icon} from '../ui';
import {SpeakingAudioButton} from '../SpeakingAudioButton';
import {audioSeconds,mmss} from '../../../lib/speakingHistoryText';
import {FG,MUTED,PopRow} from './SpeakingShell';
import {SpeakPill} from './SpeakingRows';
import {SPEAKING_ACCENT,SPEAKING_ACCENT_SOFT,SPEAKING_ON_ACCENT} from './speakingTheme';
import {deltaLabel,scoreDeltas} from './speakingViewModel';

export type ResultTab='coach'|'improved'|'model'|'mine';
export type ReadKind='improved'|'model';
const TABS:{id:ResultTab;label:string}[]=[{id:'coach',label:'코치'},{id:'improved',label:'고친 답'},{id:'model',label:'모범답안'},{id:'mine',label:'내 말'}];
const SCORES:[keyof AttemptScores,string][]=[['content','내용'],['structure','구조'],['delivery','전달력']];
const UP='#7AD68A',DOWN='#FF8A80';

/** 0 → 1 로 0.7초 동안 차오르는 값. 끄면 바로 1. */
function useRise(run:string|null,delay=0,ms=700){
 const reduced=useReducedMotion(),[p,setP]=useState(run&&!reduced?0:1);
 useEffect(()=>{
  if(!run||reduced){setP(1);return}
  setP(0);let raf:ReturnType<typeof setTimeout>|null=null;const start=Date.now()+delay;
  const tick=()=>{const t=Math.min(1,Math.max(0,(Date.now()-start)/ms));setP(1-Math.pow(1-t,3));if(t<1)raf=setTimeout(tick,16)};
  raf=setTimeout(tick,delay?delay:16);
  return()=>{if(raf)clearTimeout(raf)};
 },[run,reduced,delay,ms]);
 return p;
}
/** 아래 카드가 차례로 살짝 떠오르며 나타남(처음 결과일 때만). */
function Rise({run,order,children}:{run:string|null;order:number;children:React.ReactNode}){
 const reduced=useReducedMotion(),v=useRef(new Animated.Value(run&&!reduced?0:1)).current;
 useEffect(()=>{
  if(!run||reduced){v.setValue(1);return}
  v.setValue(0);const a=Animated.timing(v,{toValue:1,duration:360,delay:250+order*110,easing:Easing.out(Easing.cubic),useNativeDriver:true});a.start();return()=>a.stop();
 },[run,reduced,order,v]);
 return <Animated.View style={{opacity:v,transform:[{translateY:v.interpolate({inputRange:[0,1],outputRange:[14,0]})}]}}>{children}</Animated.View>;
}

function ScoreRing({label,score,diff,run,order}:{label:string;score:number;diff:number|null;run:string|null;order:number}){
 const p=useRise(run,200+order*220,600),r=22,len=2*Math.PI*r,shown=score/5*p;
 const pop=useRise(run,200+order*220+520,220),d=deltaLabel(diff);
 return <View accessible accessibilityLabel={label+' '+score+'점'+(d?' · 지난번보다 '+(diff===0?'그대로':d):'')} style={s.ring}>
  <View style={s.ringBox}>
   <Svg width={56} height={56} viewBox="0 0 56 56">
    <Circle cx={28} cy={28} r={r} stroke="rgba(255,255,255,0.16)" strokeWidth={4} fill="none"/>
    <Circle cx={28} cy={28} r={r} stroke={SPEAKING_ACCENT} strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray={`${len*shown} ${len}`} transform="rotate(-90 28 28)"/>
   </Svg>
   <Text style={s.ringNum}>{score}</Text>
  </View>
  <Text style={s.ringLabel}>{label}</Text>
  {d?<Text style={[s.ringDelta,{color:diff!>0?UP:diff!<0?DOWN:MUTED,transform:[{scale:.6+.4*pop}],opacity:pop}]}>{d}</Text>:null}
 </View>;
}

export type ResultBarAction={label:string;onPress:()=>void;disabled?:boolean;icon?:React.ComponentProps<typeof Icon>['name']};
export type SpeakingResultProps={
 record:SpeakingRecord;attempt?:ArchiveAttempt;previousScores?:AttemptScores;cover:string;n:number;
 /** 머리 큰 글씨 · 그 아래 한 줄 */earnText:string;earnSub:string;uncounted?:string;
 tab:ResultTab;onTab:(t:ResultTab)=>void;
 /** 처음 결과가 나온 때(이 화면에서 받은 답변)만 움직인다. 기록에서 다시 열면 null. */animate:string|null;
 missedLabel:string;busy:boolean;modelBusy:boolean;model?:{text:string;ko?:string};onRetryModel?:()=>void;
 credited:{improved:boolean;model:boolean};onRead:(kind:ReadKind,text:string,ko?:string)=>void;readDisabled:boolean;
 notices:React.ReactNode;onClose:()=>void;menu:{label:string;onPress:()=>void}[];
 /** 마치기 전: 기존 동작 버튼들(왼쪽 보조, 오른쪽 주). 마친 뒤: 다시 연습 별 + 한 번 더 말하기. */
 bar:{secondary?:ResultBarAction;primary?:ResultBarAction;mark?:{on:boolean;onPress:()=>void}};
};

/** 5. AI 답변·결과: 주제 색 머리(보상·점수 동그라미·지난번과 비교) + 위에 붙는 탭 4개 + 떠 있는 글래스 바. */
export function SpeakingResult(p:SpeakingResultProps){
 const {record:r,attempt:a}=p,fb=r.feedback,menu=usePopoverAnchor(),tint=coverTint(p.cover);
 const glow=useRise(p.animate,0,900),count=useRise(p.animate,0,700);
 const earn=p.animate?p.earnText.replace(/\d[\d,]*/g,m=>Math.round(Number(m.replace(/,/g,''))*count).toLocaleString('ko-KR')):p.earnText;
 const deltas=a?.scores?scoreDeltas(a.scores,p.previousScores):null;
 const readNote=(kind:ReadKind)=>{const pct=a?.readAloud?.[kind];const ok=p.credited[kind];return pct!==undefined||ok?[pct!==undefined?'따라 읽기 '+pct+'%':'',ok?'이번 회차 글자는 인정됐어요':''].filter(Boolean).join(' · '):''};
 const readPill=(kind:ReadKind,text:string,ko?:string)=><View style={s.readRow}>
  <SpeakPill icon="mic-outline" text="소리 내어 따라 읽기" label={(kind==='improved'?'고친 버전':'모범답안')+' 소리 내어 따라 읽기'} disabled={p.readDisabled} onPress={()=>p.onRead(kind,text,ko)}/>
  {readNote(kind)?<Text style={s.meta}>{readNote(kind)}</Text>:null}
 </View>;
 const ko=(t?:string)=>t?<View testID="speaking-ko-line"><Text style={s.ko}>{t}</Text></View>:null;
 const panel=p.tab==='coach'?<>
   {fb?<>
    <View style={[s.card,s.follow]}>
     <Text style={[s.cardLabel,{color:SPEAKING_ACCENT}]}>{r.followUpAnswer?'되묻는 질문':'되묻는 질문 · 답하면 2배 인정'}</Text>
     <Text style={s.followText}>{fb.followUp}</Text>{ko(fb.followUpKo)}
     {r.followUpAnswer?<><Text style={[s.cardLabel,{marginTop:10}]}>내 대답</Text><Text style={s.body}>{r.followUpAnswer}</Text></>:null}
    </View>
    <View style={s.card}>
     <Text style={s.cardLabel}>잘한 점</Text><Text style={s.body}>{fb.good}</Text>{ko(fb.goodKo)}
     <Text style={[s.cardLabel,{marginTop:12}]}>{p.missedLabel}</Text><Text style={s.body}>{fb.missed}</Text>{ko(fb.missedKo)}
    </View>
   </>:p.busy?<Text style={s.wait}>AI 답변을 기다리고 있어요</Text>:<Text style={s.wait}>아직 AI 답변을 받지 못했어요. 말한 내용은 저장되어 있어요.</Text>}
  </>
  :p.tab==='improved'?(a?.improved?<View style={s.script}><Text style={s.scriptText}>{a.improved}</Text>{ko(a.improvedKo)}{readPill('improved',a.improved,a.improvedKo)}</View>
   :<Text style={s.wait}>{fb?'이번에는 고친 답이 오지 않았어요.':'AI 답변을 받으면 여기에 고친 답이 나와요.'}</Text>)
  :p.tab==='model'?(p.model?<View style={s.script}><Text style={s.scriptText}>{p.model.text}</Text>{ko(p.model.ko)}{readPill('model',p.model.text,p.model.ko)}</View>
   :p.modelBusy?<Text style={s.wait}>모범답안을 받고 있어요</Text>
   :p.onRetryModel?<View style={s.script}><Text style={s.wait}>모범답안을 아직 받지 못했어요.</Text><SpeakPill icon="refresh" text="모범답안 다시 받기" disabled={p.readDisabled} onPress={p.onRetryModel}/></View>
   :<Text style={s.wait}>AI 답변을 받은 뒤 모범답안이 와요.</Text>)
  :<View style={s.script}>
   <Text style={s.meta}>{'내가 말한 내용 · '+(r.answerChars??0).toLocaleString('ko-KR')+'자'+((r.answerChars??0)>r.answer.length?' · 긴 답변은 앞부분만 저장해요':'')}</Text>
   <Text style={s.mine}>{r.answer}</Text>
   {a?.audio?.length?<SpeakingAudioButton audio={a.audio} pill="soft" text={'내 목소리 '+mmss(audioSeconds(a))}/>:null}
  </View>;
 return <View style={s.fill}>
  <SafeAreaView edges={['top']} style={s.fill}>
   <ScrollView stickyHeaderIndices={[1]} contentContainerStyle={{paddingBottom:120}} showsVerticalScrollIndicator={false}>
    <LinearGradient colors={[tint,mixHex(tint,'#000000',.55),'#000000']} locations={[0,.75,1]} style={s.hero}>
     <View style={s.top}>
      <GlassButton dark icon="close" label="닫기" onPress={p.onClose}/>
      {p.menu.length?<View ref={menu.ref} collapsable={false}><GlassButton dark icon="ellipsis-horizontal" label="결과 메뉴" onPress={menu.show}/></View>:null}
     </View>
     <Text style={s.small}>{r.topicTitle+(p.n?' · '+p.n+'회차':'')}</Text>
     <View>
      {p.animate&&glow<1?<View pointerEvents="none" style={[s.glow,{opacity:(1-glow)*.55,transform:[{scale:.6+glow*.9}]}]}/>:null}
      <Text accessibilityRole="header" style={s.earn}>{earn}</Text>
     </View>
     {p.uncounted?<Text style={s.small}>{p.uncounted}</Text>:null}
     <Text style={s.small}>{p.earnSub}</Text>
     <Text style={s.q}>{r.question}</Text>
     {deltas?<Rise run={p.animate} order={0}><View style={s.rings}>{SCORES.map(([k,label],i)=><ScoreRing key={k} label={label} score={deltas[k].now} diff={deltas[k].diff} run={p.animate} order={i}/>)}</View></Rise>:null}
     {a?.progress?<Rise run={p.animate} order={1}><Text style={[s.small,{marginTop:8}]}>{'지난번과 비교 · '+a.progress}</Text></Rise>:null}
    </LinearGradient>
    <View style={s.tabsWrap}>
     <View accessibilityRole="tablist" style={s.tabs}>
      {TABS.map(t=>{const on=p.tab===t.id,ok=t.id==='improved'?p.credited.improved:t.id==='model'?p.credited.model:false;
       return <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{selected:on}} accessibilityValue={ok?{text:'따라 읽기 인정됨'}:undefined} onPress={()=>p.onTab(t.id)} style={[s.tab,on?s.tabOn:null]}>
        <Text style={[s.tabText,on?{color:SPEAKING_ON_ACCENT}:null]}>{t.label}</Text>{ok?<Icon name="checkmark" size={13} color={on?SPEAKING_ON_ACCENT:SPEAKING_ACCENT}/>:null}
       </Pressable>})}
     </View>
    </View>
    <View style={s.panel}>
     {p.notices}
     <Rise run={p.animate} order={2}>{panel}</Rise>
    </View>
   </ScrollView>
  </SafeAreaView>
  {p.bar.primary||p.bar.secondary||p.bar.mark?<View style={s.bar}>
   <GlassFill radius={30}/>
   {p.bar.mark?<Pressable accessibilityRole="button" accessibilityLabel={p.bar.mark.on?'다시 연습 표시 풀기':'다시 연습할래요'} accessibilityState={{selected:p.bar.mark.on}} onPress={p.bar.mark.onPress} style={s.star}><Icon name={p.bar.mark.on?'star':'star-outline'} size={22} color={p.bar.mark.on?'#F3C84B':FG}/></Pressable>:null}
   {p.bar.secondary?<Pressable accessibilityRole="button" accessibilityLabel={p.bar.secondary.label} accessibilityState={{disabled:!!p.bar.secondary.disabled}} disabled={p.bar.secondary.disabled} onPress={p.bar.secondary.disabled?undefined:p.bar.secondary.onPress} style={[s.second,{opacity:p.bar.secondary.disabled?.45:1}]}><Text numberOfLines={1} style={s.secondText}>{p.bar.secondary.label}</Text></Pressable>:null}
   {p.bar.primary?<View style={{flex:1}}><SpeakPill big tone="white" icon={p.bar.primary.icon} text={p.bar.primary.label} disabled={p.bar.primary.disabled} onPress={p.bar.primary.onPress}/></View>:null}
  </View>:null}
  <GlassPopover open={menu.open} onClose={menu.close} anchor={menu.anchor} place="below" align="right" width={240} height={120} label="결과 메뉴">
   <View style={{paddingVertical:6}}>{p.menu.map(m=><PopRow key={m.label} label={m.label} onPress={()=>{menu.close();m.onPress()}}/>)}</View>
  </GlassPopover>
 </View>;
}
const s=StyleSheet.create({
 fill:{flex:1,backgroundColor:'#000000'},
 hero:{paddingHorizontal:20,paddingBottom:18,gap:4},top:{flexDirection:'row',justifyContent:'space-between',paddingTop:4,marginBottom:10},
 small:{color:MUTED,fontSize:13,fontWeight:'600'},earn:{color:FG,fontSize:34,lineHeight:41,fontWeight:'800',letterSpacing:-.6,marginVertical:2},
 glow:{position:'absolute',left:-20,top:-26,width:200,height:96,borderRadius:48,backgroundColor:SPEAKING_ACCENT},
 q:{color:FG,fontSize:17,lineHeight:24,fontWeight:'700',marginTop:10},
 rings:{flexDirection:'row',justifyContent:'space-around',marginTop:14},ring:{alignItems:'center',gap:3,minWidth:72},ringBox:{width:56,height:56,alignItems:'center',justifyContent:'center'},
 ringNum:{position:'absolute',color:FG,fontSize:18,fontWeight:'800'},ringLabel:{color:MUTED,fontSize:12,fontWeight:'600'},ringDelta:{fontSize:12,fontWeight:'700'},
 tabsWrap:{backgroundColor:'#000000',paddingHorizontal:16,paddingVertical:8},
 tabs:{flexDirection:'row',gap:6,padding:3,borderRadius:999,backgroundColor:'rgba(255,255,255,0.1)'},
 tab:{flex:1,minHeight:40,borderRadius:999,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3},tabOn:{backgroundColor:SPEAKING_ACCENT},tabText:{color:FG,fontSize:13,fontWeight:'700'},
 panel:{paddingHorizontal:16,paddingTop:8,gap:12},
 card:{borderRadius:16,padding:14,backgroundColor:'#1C1C1E',gap:4,marginBottom:10},follow:{backgroundColor:SPEAKING_ACCENT_SOFT,borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(94,200,255,0.4)'},
 cardLabel:{color:MUTED,fontSize:12,fontWeight:'700'},followText:{color:FG,fontSize:16,lineHeight:23,fontWeight:'700'},body:{color:FG,fontSize:15,lineHeight:22},
 ko:{color:MUTED,fontSize:13,lineHeight:19},meta:{color:MUTED,fontSize:12},wait:{color:MUTED,fontSize:15,lineHeight:22,paddingVertical:16},
 script:{gap:10,paddingVertical:6},scriptText:{color:FG,fontSize:17,lineHeight:27,fontWeight:'600'},mine:{color:'rgba(255,255,255,0.85)',fontSize:15,lineHeight:23},
 readRow:{gap:6,marginTop:4},
 bar:{position:'absolute',left:16,right:16,bottom:28,flexDirection:'row',alignItems:'center',gap:10,padding:6,borderRadius:30,overflow:'hidden',borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.16)'},
 star:{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.12)'},
 second:{minHeight:48,paddingHorizontal:14,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.12)',maxWidth:170},secondText:{color:FG,fontSize:14,fontWeight:'700'},
});
