import React,{useState} from 'react';
import {View} from 'react-native';
import {attemptsOf,questionKey} from '../../lib/speakingArchive';
import {deleteAudio,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {audioBytes,audioSeconds,durationLabel,sizeLabel} from '../../lib/speakingHistoryText';
import {RootScreenProps} from '../../navigation/types';
import {koreanTitle,space} from '../../theme/tokens';
import {Action,CardView,Copy,Link,LoadingState,Notice,Page} from './ui';
import {MoreButton} from './SpeakingHistoryScreen';
import {SpeakingAudioButton} from './SpeakingAudioButton';
import {attemptFacts} from './SpeakingQuestionScreen';

/** One attempt: the answer, its recording, and what the coach said. The recording's size lives behind "…". */
export function SpeakingAttemptScreen({route,navigation}:RootScreenProps<'SpeakingAttempt'>){
 const {archive,ready}=useSpeakingArchive();
 const [menu,setMenu]=useState(false),[asking,setAsking]=useState(false),[busy,setBusy]=useState(false),[note,setNote]=useState('');
 const t=archive.attempts.find(x=>x.id===route.params.id);
 const close=<Link label="닫기" onPress={()=>navigation.goBack()}/>;
 if(!ready)return <Page title="회차 기록" right={close}><LoadingState label="기록을 여는 중이에요"/></Page>;
 if(!t)return <Page title="회차 기록" right={close}><CardView><Copy>이 회차 기록을 찾지 못했어요.</Copy></CardView></Page>;
 const n=attemptsOf(archive,questionKey(t.topicId,t.question)).findIndex(x=>x.id===t.id)+1;
 const remove=async()=>{
  setBusy(true);setNote('');
  try{await deleteAudio(t.id);setNote('녹음을 지웠어요. 글 기록은 그대로 있어요.');}catch{setNote('녹음을 지우지 못했어요. 다시 눌러 주세요.');}
  finally{setBusy(false);setAsking(false);}
 };
 const right=<View style={{flexDirection:'row',alignItems:'center'}}><MoreButton label="녹음 정보" onPress={()=>{setMenu(v=>!v);setAsking(false);}}/>{close}</View>;
 return <Page title={(n||1)+'회차 · '+t.day} right={right}>
  {menu?<CardView>
   {t.audio?.length?<>
    <Copy variant="label">녹음</Copy>
    <Copy variant="caption" muted>{sizeLabel(audioBytes(t))+' · '+durationLabel(audioSeconds(t))+' · 파일 '+t.audio.length+'개'}</Copy>
    {asking?<>
     <Copy>이 녹음을 지울까요? 글 기록과 보상은 남아요. 지운 녹음은 되돌릴 수 없어요.</Copy>
     <View style={{flexDirection:'row',alignItems:'center',gap:space.sm}}><Link muted label="취소" onPress={()=>setAsking(false)}/><Action compact variant="danger" label="정말 지우기" loading={busy} disabled={busy} onPress={()=>void remove()}/></View>
    </>:<Link muted label="이 녹음 지우기" onPress={()=>setAsking(true)}/>}
   </>:<Copy variant="caption" muted>이 회차에는 녹음이 없어요.</Copy>}
  </CardView>:null}
  {note?<Notice>{note}</Notice>:null}
  <CardView>
   <Copy variant="caption" muted>{t.topicTitle}</Copy>
   <Copy {...koreanTitle.props} variant="label" style={koreanTitle.style}>{t.question}</Copy>
  </CardView>
  <CardView>
   <Copy variant="section">내 답</Copy>
   <Copy>{t.answer}</Copy>
   <Copy variant="caption" muted>{attemptFacts(t)}</Copy>
   <SpeakingAudioButton audio={t.audio}/>
  </CardView>
  {t.scores||t.progress?<CardView>
   {t.scores?<Copy variant="label">{'내용 '+t.scores.content+' · 구조 '+t.scores.structure+' · 전달력 '+t.scores.delivery}</Copy>:null}
   {t.progress?<Copy>{t.progress}</Copy>:null}
  </CardView>:null}
  {t.feedback?<CardView>
   <Copy variant="section">코치 피드백</Copy>
   <Copy variant="caption" muted>잘한 점</Copy><Copy>{t.feedback.good}</Copy>{t.feedback.goodKo?<Copy variant="caption" muted>{t.feedback.goodKo}</Copy>:null}
   <Copy variant="caption" muted>빠뜨린 점</Copy><Copy>{t.feedback.missed}</Copy>{t.feedback.missedKo?<Copy variant="caption" muted>{t.feedback.missedKo}</Copy>:null}
   <Copy variant="caption" muted>되묻는 질문</Copy><Copy>{t.feedback.followUp}</Copy>{t.feedback.followUpKo?<Copy variant="caption" muted>{t.feedback.followUpKo}</Copy>:null}
   {t.followUpAnswer?<><Copy variant="caption" muted>내 대답</Copy><Copy>{t.followUpAnswer}</Copy></>:null}
  </CardView>:null}
  {t.improved?<CardView>
   <Copy variant="section">내 답을 고친 버전</Copy>
   <Copy>{t.improved}</Copy>
   {t.improvedKo?<Copy variant="caption" muted>{t.improvedKo}</Copy>:null}
  </CardView>:null}
 </Page>;
}
