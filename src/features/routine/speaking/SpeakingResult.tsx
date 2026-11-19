import React,{useEffect,useRef,useState} from 'react';
import {Animated,Easing,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {SafeAreaView} from 'react-native-safe-area-context';
import Svg,{Circle} from 'react-native-svg';
import type {ArchiveAttempt,ArchiveModelPart,AttemptScores} from '../../../lib/speakingArchive';
import type {SpeakingGuide,StructureCheckItem} from '../../../../supabase/functions/_shared/speakingGuides';
import type {FuriganaLevel,RubySeg} from '../../../../supabase/functions/_shared/speakingRuby';
import {RubyText} from './RubyText';
import {foldInlineReadings} from './inlineReadings';
import {rubyText} from '../../../../supabase/functions/_shared/speakingRuby';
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
import {QuestionVoiceButton} from './QuestionVoiceButton';
import type {SpeakingLanguage} from '../../../lib/speakingTopics';
import {SPEAKING_ACCENT,SPEAKING_ACCENT_SOFT,SPEAKING_ON_ACCENT} from './speakingTheme';
import {deltaLabel,scoreDeltas} from './speakingViewModel';

export type ResultTab='coach'|'improved'|'model'|'mine';
export type ReadKind='improved'|'model';
const tabsFor=(modelTitle:string):{id:ResultTab;label:string}[]=>[{id:'coach',label:'코치'},{id:'improved',label:'고친 답'},{id:'model',label:modelTitle},{id:'mine',label:'내 말'}];
const CHECK_MARK:Record<StructureCheckItem['state'],string>={yes:'✓',partial:'△',no:'✕'};
const CHECK_WORD:Record<StructureCheckItem['state'],string>={yes:'있음',partial:'조금',no:'없음'};
const CHECK_COLOR:Record<StructureCheckItem['state'],string>={yes:'#7AD68A',partial:'#FFCF5C',no:'#FF8A80'};
/** 모범답안 전체의 요미가나: 서버가 준 modelRuby, 없으면 문단마다 받은 것을 빈 줄로 이어 붙인다(글과 다르면 RubyText가 버린다). */
export function wholeModelRuby(m:ResultModel):RubySeg[]|undefined{
 if(m.ruby)return m.ruby;
 if(!m.parts?.length||!m.parts.every(p=>p.ruby))return undefined;
 return m.parts.flatMap((p,i)=>[...(i?[{t:'\n\n'}]:[]),...p.ruby!]);
}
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

/** 모범답안: parts(가이드 칸 이름 붙은 문단)·ruby는 새 서버에서만. 없으면 예전처럼 글 하나. */
export type ResultModel={text:string;ko?:string;parts?:ArchiveModelPart[];ruby?:RubySeg[]};
export type ResultBarAction={label:string;onPress:()=>void;disabled?:boolean;icon?:React.ComponentProps<typeof Icon>['name']};
export type SpeakingResultProps={
 record:SpeakingRecord;attempt?:ArchiveAttempt;previousScores?:AttemptScores;cover:string;n:number;
 /** 머리 큰 글씨 · 그 아래 한 줄 */earnText:string;earnSub:string;uncounted?:string;
 tab:ResultTab;onTab:(t:ResultTab)=>void;
 /** 처음 결과가 나온 때(이 화면에서 받은 답변)만 움직인다. 기록에서 다시 열면 null. */animate:string|null;
 missedLabel:string;busy:boolean;modelBusy:boolean;model?:ResultModel;onRetryModel?:()=>void;
 credited:{improved:boolean;model:boolean};onRead:(kind:ReadKind,text:string,ko?:string,ruby?:RubySeg[])=>void;readDisabled:boolean;
 /** 11/16 이 주제 답 가이드: 모범답안 탭 이름(예시 답), "면접관이 보는 것". */guide?:SpeakingGuide;
 /** 11/16 일본어 주제만: 요미가나 단계와 질문 요미가나. 없으면 요미가나를 그리지 않는다. */ruby?:{level:FuriganaLevel;question?:RubySeg[]};
 /** 11/16 기타·내 질문 묶음: 서버가 고른 가이드("임원 면접 가이드로 썼어요"). */guideNote?:string;
 /** 11/19 되묻는 질문 읽어 주기(대화처럼): 답하기 전에만. auto면 나올 때 한 번 저절로(질문 읽어 주기 설정·라디오 재생 중 건너뜀은 QuestionVoiceButton). */followVoice?:{language:SpeakingLanguage;auto:boolean};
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
 const modelTitle=p.guide?.modelTitle??'모범답안',TABS=tabsFor(modelTitle),ruby=p.ruby;
 /** 일본어면 요미가나(조각이 글과 같을 때만; 11/19 글 안 괄호 읽기도 한자 위로), 아니면 그냥 글. 코치 글·되묻는 질문도 이걸 쓴다. */
 const rubyOr=(segs:RubySeg[]|undefined,text:string,style:object,testID?:string)=>ruby?<RubyText testID={testID} segs={segs} text={text} level={ruby.level} style={style}/>:<Text testID={testID} style={style}>{text}</Text>;
 const readPill=(kind:ReadKind,text:string,ko?:string,segs?:RubySeg[])=><View style={s.readRow}>
  <SpeakPill icon="mic-outline" text="소리 내어 따라 읽기" label={(kind==='improved'?'고친 버전':modelTitle)+' 소리 내어 따라 읽기'} disabled={p.readDisabled} onPress={()=>p.onRead(kind,text,ko,ruby?segs:undefined)}/>
  {readNote(kind)?<Text style={s.meta}>{readNote(kind)}</Text>:null}
 </View>;
 const ko=(t?:string)=>t?<View testID="speaking-ko-line"><Text style={s.ko}>{t}</Text></View>:null;
 const check=a?.structureCheck?.length?<View testID="structure-check" style={s.card}>
   <Text style={s.cardLabel}>답 짜임 체크 · 이 주제 가이드 기준</Text>
   <View style={s.chk}>{a.structureCheck.map(x=><View key={x.label} accessible accessibilityLabel={x.label+' '+CHECK_WORD[x.state]} style={s.chkItem}><Text style={[s.chkText,{color:CHECK_COLOR[x.state]}]}>{CHECK_MARK[x.state]+' '+x.label}</Text></View>)}</View>
  </View>:null;
 const asks=a?.interviewerAsk?<View testID="interviewer-ask" style={s.card}><Text style={s.cardLabel}>{p.guide?.key==='life'||p.guide?.key==='day'?'듣는 사람이라면':'면접관이라면'}</Text>{rubyOr(undefined,a.interviewerAsk,s.body)}</View>:null;
 // 11/19 링크 질문: 원문과 다르게 기억한 것(있을 때만).
 const facts=a?.factCheck?.length?<View testID="fact-check" style={s.card}><Text style={s.cardLabel}>원문과 다르게 기억한 것</Text>{a.factCheck.map((f,i)=><Text key={i} style={s.body}>{'· '+f}</Text>)}</View>:null;
 const model=p.model,parts=model?.parts?.length?model.parts:undefined;
 const panel=p.tab==='coach'?<>
   {fb?<>{facts}{check}{asks}</>:null}
   {fb?<>
    <View style={[s.card,s.follow]}>
     <View style={s.followHead}><Text style={[s.cardLabel,{color:SPEAKING_ACCENT,flexShrink:1}]}>{r.followUpAnswer?'되묻는 질문':'되묻는 질문 · 답하면 2배 인정'}</Text>{p.followVoice&&!r.followUpAnswer?<QuestionVoiceButton text={ruby?rubyText(foldInlineReadings([{t:fb.followUp}])):fb.followUp} language={p.followVoice.language} auto={p.followVoice.auto}/>:null}</View>
     {rubyOr(undefined,fb.followUp,s.followText,'follow-up-text')}{ko(fb.followUpKo)}
     {r.followUpAnswer?<><Text style={[s.cardLabel,{marginTop:10}]}>내 대답</Text>{rubyOr(undefined,r.followUpAnswer,s.body)}</>:null}
    </View>
    <View style={s.card}>
     <Text style={s.cardLabel}>잘한 점</Text>{rubyOr(undefined,fb.good,s.body,'coach-good')}{ko(fb.goodKo)}
     <Text style={[s.cardLabel,{marginTop:12}]}>{p.missedLabel}</Text>{rubyOr(undefined,fb.missed,s.body,'coach-missed')}{ko(fb.missedKo)}
    </View>
   </>:p.busy?<Text style={s.wait}>AI 답변을 기다리고 있어요</Text>:<Text style={s.wait}>아직 AI 답변을 받지 못했어요. 말한 내용은 저장되어 있어요.</Text>}
  </>
  :p.tab==='improved'?(a?.improved?<View style={s.script}>{rubyOr(a.improvedRuby,a.improved,s.scriptText)}{ko(a.improvedKo)}{readPill('improved',a.improved,a.improvedKo,a.improvedRuby)}</View>
   :<Text style={s.wait}>{fb?'이번에는 고친 답이 오지 않았어요.':'AI 답변을 받으면 여기에 고친 답이 나와요.'}</Text>)
  :p.tab==='model'?(model?<View style={s.script}>
    {parts&&p.guideNote?<Text testID="guide-note" style={s.meta}>{p.guideNote}</Text>:null}
    {parts?parts.map((pt,i)=><View key={i} testID="model-part" style={s.part}><Text style={s.partLabel}>{pt.label}</Text>{rubyOr(pt.ruby,pt.text,s.scriptText)}</View>)
    :rubyOr(model.ruby,model.text,s.scriptText)}
    {ko(model.ko)}
    {parts&&p.guide?<View testID="model-looks" style={[s.card,{marginTop:4,marginBottom:0}]}><Text style={s.cardLabel}>면접관이 보는 것</Text>{p.guide.looks.map(l=><View key={l} style={s.lookRow}><Text style={s.lookDot}>·</Text><Text style={s.lookText}>{l}</Text></View>)}</View>:null}
    {readPill('model',model.text,model.ko,wholeModelRuby(model))}
   </View>
   :p.modelBusy?<Text style={s.wait}>{modelTitle+'을 받고 있어요'}</Text>
   :p.onRetryModel?<View style={s.script}><Text style={s.wait}>{modelTitle+'을 아직 받지 못했어요.'}</Text><SpeakPill icon="refresh" text={modelTitle+' 다시 받기'} disabled={p.readDisabled} onPress={p.onRetryModel}/></View>
   :<Text style={s.wait}>{'AI 답변을 받은 뒤 '+modelTitle+'이 와요.'}</Text>)
  :<View style={s.script}>
   <Text style={s.meta}>{'내가 말한 내용 · '+(r.answerChars??0).toLocaleString('ko-KR')+'자'+((r.answerChars??0)>r.answer.length?' · 긴 답변은 앞부분만 저장해요':'')}</Text>
   {rubyOr(a?.answerRuby,r.answer,s.mine)}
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
     <View style={{marginTop:10}}>{rubyOr(ruby?.question,r.question,[s.q,{marginTop:0}])}</View>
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
 cardLabel:{color:MUTED,fontSize:12,fontWeight:'700'},followHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},followText:{color:FG,fontSize:16,lineHeight:23,fontWeight:'700'},body:{color:FG,fontSize:15,lineHeight:22},
 ko:{color:MUTED,fontSize:13,lineHeight:19},meta:{color:MUTED,fontSize:12},wait:{color:MUTED,fontSize:15,lineHeight:22,paddingVertical:16},
 script:{gap:10,paddingVertical:6},scriptText:{color:FG,fontSize:17,lineHeight:27,fontWeight:'600'},mine:{color:'rgba(255,255,255,0.85)',fontSize:15,lineHeight:23},
 readRow:{gap:6,marginTop:4},
 chk:{flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:4},chkItem:{paddingHorizontal:9,paddingVertical:4,borderRadius:10,backgroundColor:'rgba(255,255,255,0.08)'},chkText:{fontSize:12.5,fontWeight:'600'},
 part:{gap:3},partLabel:{color:SPEAKING_ACCENT,fontSize:12,fontWeight:'700'},
 lookRow:{flexDirection:'row',gap:6},lookDot:{color:SPEAKING_ACCENT,fontSize:14,lineHeight:20,fontWeight:'800'},lookText:{flex:1,color:FG,fontSize:14,lineHeight:20},
 bar:{position:'absolute',left:16,right:16,bottom:28,flexDirection:'row',alignItems:'center',gap:10,padding:6,borderRadius:30,overflow:'hidden',borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.16)'},
 star:{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.12)'},
 second:{minHeight:48,paddingHorizontal:14,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.12)',maxWidth:190},secondText:{color:FG,fontSize:14,fontWeight:'700'},
});
