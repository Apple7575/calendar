import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {attemptsOf,newSentences,setMarked,type ArchiveAttempt} from '../../lib/speakingArchive';
import {archiveSaveFailed,updateArchive,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {canStartSpeaking,unsettledSpeaking} from '../../lib/speaking';
import {speakingPace} from '../../lib/speakingReview';
import {durationLabel} from '../../lib/speakingHistoryText';
import {RootScreenProps} from '../../navigation/types';
import {control,koreanTitle,space} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Icon,Link,LoadingState,Notice,Page} from './ui';
import {SpeakingAudioButton} from './SpeakingAudioButton';
import {SpeakingScoreChart} from './SpeakingScoreChart';

/** 글자 · 시간 · 분당 글자 · 군말 */
export function attemptFacts(t:ArchiveAttempt):string{
 const pace=speakingPace(t),parts=[t.answerChars.toLocaleString('ko-KR')+'자',durationLabel(t.seconds)];
 if(pace)parts.push('분당 '+pace.perMinute+'자','군말 '+pace.fillers+'번');
 return parts.join(' · ');
}

/** The answer with the sentences that are new since the first attempt on a soft background. */
function MarkedAnswer({text,fresh}:{text:string;fresh:string[]}){
 const {colors:c}=useTheme(),set=new Set(fresh);
 const pieces=text.split(/([.?!。？！\n]+)/);
 return <Copy>{pieces.map((p,i)=>i%2===0&&set.has(p.trim())?<Text key={i} testID="new-sentence" style={{backgroundColor:c.primarySoft,color:c.text}}>{p}</Text>:p)}</Copy>;
}

function AttemptRow({t,n,onPress}:{t:ArchiveAttempt;n:number;onPress:()=>void}){
 const {colors:c}=useTheme();
 return <Pressable testID={'attempt-row:'+t.id} accessibilityRole="button" accessibilityLabel={n+'회차 자세히'} onPress={onPress}
  style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:space.sm,minHeight:control.large,paddingVertical:space.sm,opacity:pressed?.6:1})}>
  <View style={{flex:1,minWidth:0,gap:2}}>
   <Copy variant="label">{n+'회차 · '+t.day}</Copy>
   <Copy variant="caption" muted>{attemptFacts(t)}</Copy>
   {t.progress?<Copy variant="caption">{t.progress}</Copy>:null}
  </View>
  <Icon name="chevron-forward" size={18} color={c.textMuted}/>
 </Pressable>;
}

/** One question across all its attempts: scores, each attempt, first vs latest, the model answer, and answering again. */
export function SpeakingQuestionScreen({route,navigation}:RootScreenProps<'SpeakingQuestion'>){
 const key=route.params.key,{data,dayKey,ready:routineReady}=useRoutine(),{archive,ready}=useSpeakingArchive();
 const [compare,setCompare]=useState(false),[saveError,setSaveError]=useState('');
 const close=<Link label="닫기" onPress={()=>navigation.goBack()}/>;
 const q=archive.questions[key],list=attemptsOf(archive,key);
 if(!ready)return <Page title="질문 기록" right={close}><LoadingState label="기록을 여는 중이에요"/></Page>;
 if(!q||!list.length)return <Page title="질문 기록" right={close}><CardView><Copy>이 질문 기록을 찾지 못했어요.</Copy></CardView></Page>;
 const scored=list.flatMap(t=>t.scores?[t.scores]:[]),first=list[0],latest=list[list.length-1];
 const open=unsettledSpeaking(data),blocked=!canStartSpeaking(data),marked=!!q.marked;
 return <Page title="질문 기록" right={close} footer={<View style={{gap:space.xxs}}>
  <Action label="다시 답하기" icon="mic-outline" disabled={!routineReady||!!open||blocked} onPress={()=>navigation.navigate('SpeakingSession',{topicId:q.topicId,question:q.question})}/>
  <Action secondary label={marked?'다시 연습 표시 풀기':'다시 연습할래요'} onPress={()=>{setSaveError('');void updateArchive(a=>setMarked(a,key,!marked,dayKey)).then(()=>{if(archiveSaveFailed())setSaveError('표시를 저장하지 못했어요. 다시 눌러 주세요.')}).catch(()=>setSaveError('표시를 저장하지 못했어요. 다시 눌러 주세요.'))}}/>
 </View>}>
  <CardView>
   <Copy variant="caption" muted>{q.topicTitle}</Copy>
   <Copy {...koreanTitle.props} variant="heading" style={koreanTitle.style}>{q.question}</Copy>
   {marked?<Copy variant="caption" muted>{'다시 연습할 질문이에요'+(q.dueDay?' · '+q.dueDay+'에 다시 보여 드려요':'')}</Copy>:null}
  </CardView>
  {saveError?<Notice tone="warning">{saveError}</Notice>:null}
  {open?<Notice tone="warning">마치지 않은 말하기가 있어요. 그걸 마친 뒤 다시 답할 수 있어요.</Notice>:blocked?<Notice tone="warning">공부 타이머가 진행 중이에요. 쉬는 시간이나 공부를 마친 뒤 시작할 수 있어요.</Notice>:null}
  {scored.length>=2?<CardView><Copy variant="section">점수 변화</Copy><SpeakingScoreChart scores={scored}/></CardView>:null}
  <CardView>
   <Copy variant="section">{'답한 기록 '+list.length+'회'}</Copy>
   <View>{list.map((t,i)=><AttemptRow key={t.id} t={t} n={i+1} onPress={()=>navigation.navigate('SpeakingAttempt',{id:t.id})}/>)}</View>
  </CardView>
  {list.length>=2?<CardView>
   <Link label={compare?'나란히 보기 접기':'1회차와 최근 회차 나란히 보기'} onPress={()=>setCompare(v=>!v)}/>
   {compare?<View testID="speaking-compare" style={{gap:space.md}}>
    <View style={{gap:space.xs}}>
     <Copy variant="label">{'1회차 · '+first.day}</Copy>
     <Copy>{first.answer}</Copy>
     <SpeakingAudioButton audio={first.audio} label="1회차 듣기"/>
    </View>
    <View style={{gap:space.xs}}>
     <Copy variant="label">{list.length+'회차 · '+latest.day}</Copy>
     <MarkedAnswer text={latest.answer} fresh={newSentences(first.answer,latest.answer)}/>
     <Copy variant="caption" muted>색이 칠해진 문장은 1회차에 없던 문장이에요.</Copy>
     <SpeakingAudioButton audio={latest.audio} label="최근 회차 듣기"/>
    </View>
   </View>:null}
  </CardView>:null}
  {q.model?<CardView>
   <Copy variant="section">모범답안</Copy>
   <Copy>{q.model}</Copy>
   {q.modelKo?<Copy variant="caption" muted>{q.modelKo}</Copy>:null}
  </CardView>:null}
 </Page>;
}
