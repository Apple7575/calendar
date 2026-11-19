import React,{useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {attemptsOf,questionKey} from '../../lib/speakingArchive';
import {deleteAudio,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {speakingPace} from '../../lib/speakingReview';
import {audioBytes,audioSeconds,durationLabel,mmss,sizeLabel} from '../../lib/speakingHistoryText';
import {RootScreenProps} from '../../navigation/types';
import {koreanTitle} from '../../theme/tokens';
import {Copy,LoadingState,Notice,Page} from './ui';
import {GlassPopover,type Anchor} from './radio/GlassPopover';
import {SpeakingAudioButton} from './SpeakingAudioButton';
import {attemptFacts} from './SpeakingQuestionScreen';
import {CoachChecks,ImprovedSection,ModelAnswerSection} from './speaking/ArchiveCoachParts';
import {anySpeakingTopic} from '../../lib/speakingPacks';
import {furiganaLevel} from '../../lib/speakingSettings';
import {topicGuide} from '../../../supabase/functions/_shared/speakingGuides';
import {speakingCoverId} from './speakingCoverScenes';
import {SpeakingThemed} from './speaking/speakingTheme';
import {FG,MUTED,PopRow,PopTitle} from './speaking/SpeakingShell';
import {SectionHead,TintHero} from './speaking/SpeakingRows';
import {shortDay} from './speaking/speakingViewModel';
import {useRoutine} from './RoutineProvider';

/** 9. 회차 하나: 머리(주제·회차·날짜, 질문, [▶ 내 목소리]), 내 답, 코치 피드백, 고친 버전. 녹음 크기·지우기는 ⋯ 글래스 작은 창 안에만. */
export function SpeakingAttemptScreen({route,navigation}:RootScreenProps<'SpeakingAttempt'>){
 const {archive,ready}=useSpeakingArchive(),{dayKey}=useRoutine();
 const [menu,setMenu]=useState<Anchor|false>(false),[asking,setAsking]=useState(false),[busy,setBusy]=useState(false),[note,setNote]=useState('');
 const t=archive.attempts.find(x=>x.id===route.params.id);
 const back=()=>navigation.goBack();
 if(!ready||!t)return <SpeakingThemed><Page title="회차 기록" showHeader={false}><TintHero cover="speaking:default" onBack={back}>{!ready?<LoadingState label="기록을 여는 중이에요"/>:<Copy>이 회차 기록을 찾지 못했어요.</Copy>}</TintHero></Page></SpeakingThemed>;
 const key=questionKey(t.topicId,t.question),n=attemptsOf(archive,key).findIndex(x=>x.id===t.id)+1,cover=speakingCoverId(t.topicId),pace=speakingPace(t);
 // 11/19(#SN4L5): 이 질문의 모범답안(질문마다 하나)과 이 회차의 짜임 체크·면접관 한 줄도 보관함에 있으면 보여 준다.
 const q=archive.questions[key],guide=topicGuide(t.topicId,q?.guideKey??t.guideKey),ja=anySpeakingTopic(t.topicId)?.language==='ja-JP',level=furiganaLevel(archive);
 const remove=async()=>{
  setBusy(true);setNote('');
  try{await deleteAudio(t.id);setNote('녹음을 지웠어요. 글 기록은 그대로 있어요.');}catch{setNote('녹음을 지우지 못했어요. 다시 눌러 주세요.');}
  finally{setBusy(false);setAsking(false);setMenu(false);}
 };
 const close=()=>{setMenu(false);setAsking(false)};
 return <SpeakingThemed><Page title={(n||1)+'회차 · '+t.day} showHeader={false}>
  <TintHero cover={cover} onBack={back} moreLabel="녹음 정보" onMore={a=>{setAsking(false);setMenu(a??{x:0,y:0,w:0,h:0})}}>
   <Text style={s.small}>{t.topicTitle+' · '+(n||1)+'회차 · '+shortDay(t.day,dayKey)}</Text>
   <Text {...koreanTitle.props} accessibilityRole="header" style={[s.title,koreanTitle.style]}>{t.question}</Text>
   {t.audio?.length?<View style={{marginTop:6}}><SpeakingAudioButton audio={t.audio} pill="white" text={'내 목소리 '+mmss(audioSeconds(t))}/></View>:null}
  </TintHero>
  <GlassPopover open={menu!==false} onClose={close} anchor={menu||null} place="below" align="right" width={260} height={200} label="녹음 정보">
   <View style={{paddingVertical:6}}>
    {t.audio?.length?asking?<>
     <PopTitle>정말 지울까요?</PopTitle>
     <Text style={s.popNote}>글 기록과 보상은 남아요. 지운 녹음은 되돌릴 수 없어요.</Text>
     <PopRow danger label="정말 지우기" disabled={busy} onPress={()=>void remove()}/>
     <PopRow label="취소" onPress={()=>setAsking(false)}/>
    </>:<>
     <View accessible style={s.info}><Text style={s.infoText}>녹음</Text><Text style={s.small}>{sizeLabel(audioBytes(t))+' · '+durationLabel(audioSeconds(t))+' · 파일 '+t.audio.length+'개'}</Text></View>
     <PopRow danger label="이 녹음 지우기" sub="글은 남아요" onPress={()=>setAsking(true)}/>
    </>:<Text style={s.popNote}>이 회차에는 녹음이 없어요.</Text>}
   </View>
  </GlassPopover>
  {note?<Notice>{note}</Notice>:null}
  <SectionHead title="내 답" count={t.answerChars.toLocaleString('ko-KR')+'자'+(pace?' · 분당 '+pace.perMinute+'자':'')}/>
  <Text style={s.script}>{t.answer}</Text>
  <Text style={s.small}>{attemptFacts(t)}</Text>
  {t.scores||t.progress?<View style={s.card}>
   {t.scores?<Text style={s.label}>{'내용 '+t.scores.content+' · 구조 '+t.scores.structure+' · 전달력 '+t.scores.delivery}</Text>:null}
   {t.progress?<Text style={s.body}>{t.progress}</Text>:null}
  </View>:null}
  {t.feedback?<View style={s.card}>
   <Text style={s.label}>잘한 점</Text><Text style={s.body}>{t.feedback.good}</Text>{t.feedback.goodKo?<Text style={s.small}>{t.feedback.goodKo}</Text>:null}
   <Text style={[s.label,s.gap]}>빠뜨린 점</Text><Text style={s.body}>{t.feedback.missed}</Text>{t.feedback.missedKo?<Text style={s.small}>{t.feedback.missedKo}</Text>:null}
   <Text style={[s.label,s.gap]}>되묻는 질문</Text><Text style={s.body}>{t.feedback.followUp}</Text>{t.feedback.followUpKo?<Text style={s.small}>{t.feedback.followUpKo}</Text>:null}
   {t.followUpAnswer?<><Text style={[s.label,s.gap]}>내 대답</Text><Text style={s.body}>{t.followUpAnswer}</Text></>:null}
  </View>:null}
  <CoachChecks t={t} listener={guide.key==='life'||guide.key==='day'}/>
  <ImprovedSection t={t} ja={ja} level={level}/>
  <ModelAnswerSection q={q} title={guide.modelTitle} ja={ja} level={level}/>
  <View style={{height:24}}/>
 </Page></SpeakingThemed>;
}
const s=StyleSheet.create({
 small:{color:MUTED,fontSize:13,fontWeight:'600'},title:{color:FG,fontSize:19,lineHeight:27,fontWeight:'800'},
 script:{color:FG,fontSize:16,lineHeight:25,fontWeight:'500'},
 card:{borderRadius:16,padding:14,backgroundColor:'#1C1C1E',gap:4,marginTop:8},label:{color:MUTED,fontSize:12,fontWeight:'700'},body:{color:FG,fontSize:15,lineHeight:22},gap:{marginTop:10},
 popNote:{color:MUTED,fontSize:13,paddingHorizontal:16,paddingVertical:6},info:{paddingHorizontal:16,paddingVertical:8,gap:2},infoText:{color:FG,fontSize:15,fontWeight:'600'},
});
