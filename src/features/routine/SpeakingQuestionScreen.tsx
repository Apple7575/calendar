import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {attemptsOf,newSentences,setMarked,type ArchiveAttempt} from '../../lib/speakingArchive';
import {archiveSaveFailed,updateArchive,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {canStartSpeaking,unsettledSpeaking} from '../../lib/speaking';
import {speakingPace} from '../../lib/speakingReview';
import {audioSeconds,durationLabel,mmss} from '../../lib/speakingHistoryText';
import {RootScreenProps} from '../../navigation/types';
import {koreanTitle} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Copy,Icon,LoadingState,Notice,Page} from './ui';
import {RadioCover} from './RadioCovers';
import {SpeakingAudioButton} from './SpeakingAudioButton';
import {SpeakingScoreChart} from './SpeakingScoreChart';
import {speakingCoverId} from './speakingCoverScenes';
import {SpeakingThemed,SPEAKING_ACCENT_SOFT} from './speaking/speakingTheme';
import {FG,MUTED} from './speaking/SpeakingShell';
import {GlassCard,QuestionLine,SectionHead,SpeakPill,TintHero} from './speaking/SpeakingRows';
import {shortDay} from './speaking/speakingViewModel';
import {QuestionVoiceButton} from './speaking/QuestionVoiceButton';
import {anySpeakingTopic} from '../../lib/speakingPacks';
import {furiganaLevel} from '../../lib/speakingSettings';
import {topicGuide} from '../../../supabase/functions/_shared/speakingGuides';
import {RubyText} from './speaking/RubyText';
import {SPEAKING_ACCENT} from './speaking/speakingTheme';

/** 글자 · 시간 · 분당 글자 · 군말 */
export function attemptFacts(t:ArchiveAttempt):string{
 const pace=speakingPace(t),parts=[t.answerChars.toLocaleString('ko-KR')+'자',durationLabel(t.seconds)];
 if(pace)parts.push('분당 '+pace.perMinute+'자','군말 '+pace.fillers+'번');
 return parts.join(' · ');
}

/** The answer with the sentences that are new since the first attempt on a soft background. */
function MarkedAnswer({text,fresh}:{text:string;fresh:string[]}){
 const set=new Set(fresh);
 const pieces=text.split(/([.?!。？！\n]+)/);
 return <Text style={s.compare}>{pieces.map((p,i)=>i%2===0&&set.has(p.trim())?<Text key={i} testID="new-sentence" style={{backgroundColor:SPEAKING_ACCENT_SOFT,color:FG}}>{p}</Text>:p)}</Text>;
}
/** 회차 줄: 코치 한 줄 요약 · 글자·시간·분당·군말 · [▶ 녹음 길이]. */
function AttemptRow({t,n,today,divider,onPress}:{t:ArchiveAttempt;n:number;today:string;divider:boolean;onPress:()=>void}){
 return <QuestionLine testID={'attempt-row:'+t.id} openLabel={n+'회차 자세히'} meta={n+'회차 · '+shortDay(t.day,today)} title={t.progress??t.feedback?.good??t.answer} desc={attemptFacts(t)} chevron divider={divider} onOpen={onPress}
  pill={t.audio?.length?<SpeakingAudioButton audio={t.audio} pill="soft" label={n+'회차 듣기'} text={mmss(audioSeconds(t))}/>:undefined}/>;
}

/** 8. 질문 하나: 표지 대표색 머리(작은 표지·질문·답한 횟수), [다시 답하기] 흰 알약 + ★, 점수 그래프, 회차 줄, 1회차와 최근 나란히(늘 펼침), 모범답안. */
export function SpeakingQuestionScreen({route,navigation}:RootScreenProps<'SpeakingQuestion'>){
 const key=route.params.key,{data,dayKey,ready:routineReady}=useRoutine(),{archive,ready}=useSpeakingArchive(),{colors:c}=useTheme();
 const [saveError,setSaveError]=useState('');
 const q=archive.questions[key],list=attemptsOf(archive,key);
 const plain=(body:React.ReactNode)=><SpeakingThemed><Page title="질문 기록" showHeader={false}><TintHero cover="speaking:default" onBack={()=>navigation.goBack()}>{body}</TintHero></Page></SpeakingThemed>;
 if(!ready)return plain(<LoadingState label="기록을 여는 중이에요"/>);
 if(!q||!list.length)return plain(<Copy>이 질문 기록을 찾지 못했어요.</Copy>);
 const scored=list.flatMap(t=>t.scores?[t.scores]:[]),first=list[0],latest=list[list.length-1],cover=speakingCoverId(q.topicId);
 const open=unsettledSpeaking(data),blocked=!canStartSpeaking(data),marked=!!q.marked;
 // 11/16 일본어 요미가나, 가이드 모범답안(칸 이름 붙은 문단). 옛 기록은 예전 그대로 글 하나.
 const ja=anySpeakingTopic(q.topicId)?.language==='ja-JP',level=furiganaLevel(archive),guide=topicGuide(q.topicId,q.guideKey);
 const toggle=()=>{setSaveError('');void updateArchive(a=>setMarked(a,key,!marked,dayKey)).then(()=>{if(archiveSaveFailed())setSaveError('표시를 저장하지 못했어요. 다시 눌러 주세요.')}).catch(()=>setSaveError('표시를 저장하지 못했어요. 다시 눌러 주세요.'))};
 const facts=[list.length+'회 답함','처음 '+shortDay(first.day,dayKey),marked&&q.dueDay?shortDay(q.dueDay,dayKey)+'에 다시 보여 드려요':''].filter(Boolean).join(' · ');
 return <SpeakingThemed><Page title="질문 기록" showHeader={false}>
  <TintHero cover={cover} onBack={()=>navigation.goBack()}>
   <RadioCover id={cover} label={q.topicTitle} size="thumb"/>
   <Text style={s.small}>{q.topicTitle}</Text>
   {ja&&q.questionRuby?<RubyText segs={q.questionRuby} text={q.question} level={level} style={s.title}/>
   :<Text {...koreanTitle.props} accessibilityRole="header" style={[s.title,koreanTitle.style]}>{q.question}</Text>}
   <View style={s.factRow}><QuestionVoiceButton text={q.question} language={anySpeakingTopic(q.topicId)?.language}/><Text style={[s.small,{flex:1}]}>{facts}</Text></View>
   <View style={s.acts}>
    <View style={{flex:1}}><SpeakPill big tone="white" icon="mic" text="다시 답하기" disabled={!routineReady||!!open||blocked} onPress={()=>navigation.navigate('SpeakingSession',{topicId:q.topicId,question:q.question})}/></View>
    <Pressable accessibilityRole="button" accessibilityLabel={marked?'다시 연습 표시 풀기':'다시 연습할래요'} accessibilityState={{selected:marked}} onPress={toggle} style={({pressed})=>[s.star,{opacity:pressed?.7:1}]}><Icon name={marked?'star':'star-outline'} size={22} color={marked?'#F3C84B':FG}/></Pressable>
   </View>
  </TintHero>
  {saveError?<Notice tone="warning">{saveError}</Notice>:null}
  {open?<Notice tone="warning">마치지 않은 말하기가 있어요. 그걸 마친 뒤 다시 답할 수 있어요.</Notice>:blocked?<Notice tone="warning">공부 타이머가 진행 중이에요. 쉬는 시간이나 공부를 마친 뒤 시작할 수 있어요.</Notice>:null}
  {scored.length>=2?<View style={[s.dark,{backgroundColor:'#1C1C1E'}]}><SpeakingScoreChart scores={scored}/></View>:null}
  <SectionHead title="회차" count={String(list.length)}/>
  <View>{[...list].reverse().map((t,i)=>{const n=list.length-i;return <AttemptRow key={t.id} t={t} n={n} today={dayKey} divider={i<list.length-1} onPress={()=>navigation.navigate('SpeakingAttempt',{id:t.id})}/>})}</View>
  {list.length>=2?<>
   <SectionHead title={'1회차와 '+(latest.day===dayKey?'오늘':'최근')+' 나란히'}/>
   <GlassCard><View testID="speaking-compare" style={{gap:10}}>
    <View style={{gap:6}}>
     <Text style={s.label}>{'1회차 · '+first.day}</Text>
     <Text style={[s.compare,{color:MUTED}]}>{first.answer}</Text>
     <SpeakingAudioButton audio={first.audio} pill="soft" label="1회차 듣기"/>
    </View>
    <View style={{gap:6}}>
     <Text style={s.label}>{list.length+'회차 · '+latest.day}</Text>
     <MarkedAnswer text={latest.answer} fresh={newSentences(first.answer,latest.answer)}/>
     <Text style={[s.small,{fontSize:11}]}>색이 칠해진 문장은 1회차에 없던 문장이에요.</Text>
     <SpeakingAudioButton audio={latest.audio} pill="soft" label="최근 회차 듣기"/>
    </View>
   </View></GlassCard>
  </>:null}
  {q.model?<>
   <SectionHead title={guide.modelTitle}/>
   {q.parts?.length?q.parts.map((pt,i)=><View key={i} testID="model-part" style={{gap:3,marginBottom:10}}><Text style={s.partLabel}>{pt.label}</Text>
    {ja&&pt.ruby?<RubyText segs={pt.ruby} text={pt.text} level={level} style={[s.script,{color:c.text}]}/>:<Text style={[s.script,{color:c.text}]}>{pt.text}</Text>}</View>)
   :ja&&q.modelRuby?<RubyText segs={q.modelRuby} text={q.model} level={level} style={[s.script,{color:c.text}]}/>
   :<Text style={[s.script,{color:c.text}]}>{q.model}</Text>}
   {q.modelKo?<Text style={s.small}>{q.modelKo}</Text>:null}
  </>:null}
  <View style={{height:24}}/>
 </Page></SpeakingThemed>;
}
const s=StyleSheet.create({
 small:{color:MUTED,fontSize:13,fontWeight:'600'},title:{color:FG,fontSize:22,lineHeight:30,fontWeight:'800'},
 factRow:{flexDirection:'row',alignItems:'center',gap:10},
 acts:{flexDirection:'row',alignItems:'center',gap:10,marginTop:6},
 star:{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.14)',borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.22)'},
 dark:{borderRadius:16,padding:14},label:{color:MUTED,fontSize:12,fontWeight:'700'},compare:{color:FG,fontSize:14,lineHeight:21},
 script:{fontSize:17,lineHeight:27,fontWeight:'600'},partLabel:{color:SPEAKING_ACCENT,fontSize:12,fontWeight:'700'},
});
