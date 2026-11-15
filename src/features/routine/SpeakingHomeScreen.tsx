import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {canStartSpeaking,speakingRecords,unsettledSpeaking} from '../../lib/speaking';
import {questionKey,questionList,storageWarnings} from '../../lib/speakingArchive';
import {archiveBroken,archiveSaveFailed,ensureSpeakingArchiveMigrated,storageUsage,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {yesterdayFix} from '../../lib/speakingReview';
import {SPEAKING_TOPICS,type SpeakingTopic} from '../../lib/speakingTopics';
import {loadSpeakingPacks,speakingPacks,speakingPacksBroken,speakingPackTopic} from '../../lib/speakingPacks';
import {RootScreenProps} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Notice,Page} from './ui';
import {RadioCover} from './RadioCovers';
import {GlassButton} from './radio/GlassButton';
import {GlassPopover,usePopoverAnchor} from './radio/GlassPopover';
import {speakingCoverId} from './speakingCoverScenes';
import {SpeakingThemed} from './speaking/speakingTheme';
import {PopRow} from './speaking/SpeakingShell';
import {GlassCard,QuestionLine,SectionHead,SpeakPill} from './speaking/SpeakingRows';
import {questionSummaries,scoreTrail,shortDay} from './speaking/speakingViewModel';

/** 첫 화면 표지 타일 아래 짧은 설명. */
export function topicCaption(t:SpeakingTopic){
 if(t.caption)return t.caption;
 if(t.id.startsWith('pack-'))return (t.questions?.length??0)+'문항 · '+(t.language==='en-US'?'영어':'한국어');
 return t.questions?.length?'질문 '+t.questions.length+'개':t.description;
}
const RECENT=5;

function TopicTile({topic,disabled,onPress}:{topic:SpeakingTopic;disabled:boolean;onPress:()=>void}){
 const {colors:c}=useTheme();
 return <Pressable accessibilityRole="button" accessibilityLabel={topic.title} accessibilityState={{disabled}} disabled={disabled} onPress={disabled?undefined:onPress} style={({pressed})=>[s.tile,{opacity:disabled?.5:pressed?.75:1}]}>
  <RadioCover id={speakingCoverId(topic.id)} label={topic.title} size="player"/>
  <Text numberOfLines={1} style={[s.tileTitle,{color:c.text}]}>{topic.title}</Text>
  <Text numberOfLines={1} style={[s.tileCap,{color:c.textMuted}]}>{topicCaption(topic)}</Text>
 </Pressable>;
}

/** 말하기 첫 화면(전체 페이지): 큰 제목 + 글래스 ‹ + ⋯, 이어서 카드, 어제 코치가 짚어 준 것, 주제 표지 타일, 최근 답한 질문. */
export function SpeakingHomeScreen({navigation:nav}:RootScreenProps<'SpeakingHome'>){
 const {data,dayKey,ready,update}=useRoutine(),{colors:c}=useTheme();
 const open=unsettledSpeaking(data),canStart=canStartSpeaking(data),agreed=!!data.speakingConsentAt,fix=agreed?yesterdayFix(data,dayKey):null;
 const [packs,setPacks]=React.useState<SpeakingTopic[]>([]),[packsBroken,setPacksBroken]=React.useState(false);
 // The old records move into the archive once, as soon as the routine data is ready (before any session writes).
 React.useEffect(()=>{if(ready)void ensureSpeakingArchiveMigrated(speakingRecords(data))},[ready]);
 const {archive,ready:archiveReady}=useSpeakingArchive();
 const [warn,setWarn]=React.useState<{moveNow:boolean;exportDaysAgo:number|null}>({moveNow:false,exportDaysAgo:null});
 useFocusEffect(React.useCallback(()=>{let on=true;void storageUsage().then(u=>{if(on)setWarn(storageWarnings({...u,lastExportAt:archive.lastExportAt,firstAttemptAt:archive.attempts.reduce<string|undefined>((m,t)=>!m||t.at<m?t.at:m,undefined),now:new Date().toISOString()}))}).catch(()=>{});return()=>{on=false}},[archive.lastExportAt]));
 // Each time the screen is seen, since a pack may have been made or removed on its own screen.
 useFocusEffect(React.useCallback(()=>{let on=true;void loadSpeakingPacks().then(()=>{if(on){setPacks(speakingPacks().flatMap(p=>speakingPackTopic(p.id)??[]));setPacksBroken(speakingPacksBroken())}});return()=>{on=false}},[]));
 const saveTrouble=archiveReady&&(archiveBroken()||archiveSaveFailed()),toSettings=()=>nav.navigate('SpeakingSettings');
 const list=React.useMemo(()=>questionList(archive,dayKey),[archive,dayKey]),due=agreed?list.due:[];
 const stats=React.useMemo(()=>questionSummaries(archive.attempts,questionKey),[archive.attempts]);
 const recent=React.useMemo(()=>Object.values(archive.questions).filter(q=>stats[q.key]).sort((x,y)=>stats[x.key].lastAt<stats[y.key].lastAt?1:-1).slice(0,RECENT),[archive.questions,stats]);
 const add=usePopoverAnchor(),more=usePopoverAnchor();
 const go=(fn:()=>void,close:()=>void)=>{close();fn()};
 const startable=ready&&canStart&&!open;
 const topics=[...SPEAKING_TOPICS.filter(t=>t.id!=='other'),...packs,...SPEAKING_TOPICS.filter(t=>t.id==='other')];

 return <SpeakingThemed><Page title="말하기" showHeader={false}>
  <View style={s.top}>
   <GlassButton icon="chevron-back" label="뒤로" onPress={()=>nav.goBack()}/>
   <View style={s.topRight}>
    <View ref={add.ref} collapsable={false}><GlassButton icon="add" label="내 질문 만들기" disabled={!agreed} onPress={add.show}/></View>
    <View ref={more.ref} collapsable={false}><GlassButton icon="ellipsis-horizontal" label="말하기 메뉴" onPress={more.show}/></View>
   </View>
  </View>
  <Text accessibilityRole="header" style={[s.big,{color:c.text}]}>말하기</Text>
  <GlassPopover open={add.open} onClose={add.close} anchor={add.anchor} place="below" align="right" width={260} height={150} label="내 질문 만들기">
   <View style={s.popBody}>
    <PopRow label="질문 직접 입력" sub="내가 받고 싶은 질문 그대로" icon="create-outline" onPress={()=>go(()=>nav.navigate('SpeakingCustomQuestion'),add.close)}/>
    <PopRow label="링크로 질문 만들기" sub="글·영상 링크를 읽고 AI가 질문" icon="link-outline" onPress={()=>go(()=>nav.navigate('SpeakingLinkQuestions'),add.close)}/>
   </View>
  </GlassPopover>
  <GlassPopover open={more.open} onClose={more.close} anchor={more.anchor} place="below" align="right" width={240} height={180} label="말하기 메뉴">
   <View style={s.popBody}>
    <PopRow label="말하기 설정" icon="settings-outline" onPress={()=>go(toSettings,more.close)}/>
    <PopRow label="내 질문 묶음 관리" icon="albums-outline" onPress={()=>go(()=>nav.navigate('SpeakingPack'),more.close)}/>
    <PopRow label="GPT에서 대화했어요" icon="chatbubbles-outline" disabled={!ready||!canStart||!agreed} onPress={()=>go(()=>nav.navigate('SpeakingImport'),more.close)}/>
   </View>
  </GlassPopover>

  {saveTrouble?<Notice tone="warning" actionLabel="설정으로" onAction={toSettings}>말하기 기록을 저장하지 못하고 있어요. 설정에서 확인해 주세요.</Notice>
  :warn.moveNow?<Notice tone="warning" actionLabel="설정으로" onAction={toSettings}>기록이 많이 쌓였어요. SSD로 옮겨 주세요</Notice>:null}
  {warn.exportDaysAgo!==null?<Copy variant="caption" muted>{'마지막 내보내기 '+warn.exportDaysAgo+'일 전'}</Copy>:null}
  {/* BL-61 (Diana: consent first): on the first day the notice comes first, so 확인했어요 is on the first screen. */}
  {!agreed?<CardView>
   <Copy variant="section">시작 전에 알려 드려요</Copy>
   <Copy>음성은 서버나 OpenAI로 보내지 않고 이 폰에 저장해요(아이폰 백업에는 포함될 수 있어요). 글자로 바뀐 내용만 서버를 거쳐 OpenAI로 보내 답변을 받아요.</Copy>
   <Copy variant="caption" muted>말한 내용, AI 답변, 보상 내역은 앱에 저장되고 하루 기록에서 다시 볼 수 있어요.</Copy>
   <Action label="확인했어요" disabled={!ready} onPress={()=>void update(st=>({...st,speakingConsentAt:new Date().toISOString()}))}/>
  </CardView>:null}
  {agreed?<>
   {!canStart?<Notice tone="warning">공부 타이머가 진행 중이에요. 쉬는 시간이나 공부를 마친 뒤 시작할 수 있어요.</Notice>:null}
   {open?<GlassCard style={s.cont}>
    <RadioCover id={speakingCoverId(open.topicId)} label={open.topicTitle} size="mini"/>
    <View style={s.contText}><Text style={[s.meta,{color:c.textMuted}]}>마치지 않은 말하기</Text><Text numberOfLines={2} style={[s.contTitle,{color:c.text}]}>{open.question}</Text></View>
    <SpeakPill tone="white" icon="play" text="이어서" label="이어서 마치기" disabled={!ready} onPress={()=>nav.navigate('SpeakingSession',{recordId:open.id})}/>
   </GlassCard>
   :due.length?<GlassCard style={s.cont}>
    <RadioCover id={speakingCoverId(due[0].topicId)} label={due[0].topicTitle} size="mini"/>
    <View style={s.contText}><Text style={[s.meta,{color:c.textMuted}]}>{'오늘 다시 답할 질문 '+due.length+'개'}</Text><Text numberOfLines={2} style={[s.contTitle,{color:c.text}]}>{due[0].question}</Text></View>
    <SpeakPill tone="white" icon="play" text="답하기" label={'다시 답할 질문 답하기'} disabled={!startable} onPress={()=>nav.navigate('SpeakingSession',{topicId:due[0].topicId,question:due[0].question})}/>
   </GlassCard>:null}
   {fix?<GlassCard>
    <Text style={[s.fixHead,{color:c.text}]}>어제 코치가 짚어 준 것</Text>
    <Text numberOfLines={1} style={[s.meta,{color:c.textMuted,marginTop:2}]}>{fix.label+' · '+fix.question}</Text>
    <Text style={[s.fixBody,{color:c.text}]}>{fix.missed}</Text>
    {fix.missedKo?<Text style={[s.meta,{color:c.textMuted}]}>{fix.missedKo}</Text>:null}
    <Text style={[s.meta,{color:c.textMuted,marginTop:4}]}>오늘 말할 때 이 점을 넣어 보세요. 복습은 보상과 상관없어요.</Text>
   </GlassCard>:null}
   <SectionHead title="주제"/>
   <View style={s.grid}>{topics.map(t=><TopicTile key={t.id} topic={t} disabled={!startable} onPress={()=>nav.navigate('SpeakingSession',{topicId:t.id})}/>)}</View>
   {packsBroken?<Copy variant="caption" muted>저장된 묶음을 읽지 못해 빈 목록으로 열었어요.</Copy>:null}
   <SectionHead title="최근 답한 질문" onPress={()=>nav.navigate('SpeakingHistory')} label={'내 질문 기록'+(due.length?' · 오늘 다시 답할 질문 '+due.length+'개':'')}/>
   {recent.length?<View>{recent.map((q,i)=>{const st=stats[q.key];return <QuestionLine key={q.key} testID={'recent-row:'+q.key} meta={shortDay(st.lastDay,dayKey)+' · '+q.topicTitle} title={q.question} desc={scoreTrail(st.count,st.first,st.last,st.lastChars)} cover={speakingCoverId(q.topicId)} divider={i<recent.length-1}
    onOpen={()=>nav.navigate('SpeakingQuestion',{key:q.key})} pill={<SpeakPill icon="refresh" text="다시 답하기" label={q.question+' 다시 답하기'} disabled={!startable} onPress={()=>nav.navigate('SpeakingSession',{topicId:q.topicId,question:q.question})}/>}/>})}</View>
   :<Copy variant="caption" muted>아직 답한 질문이 없어요. 말하기를 마치면 여기에 모여요.</Copy>}
  </>:null}
  <View style={{height:24}}/>
 </Page></SpeakingThemed>;
}
const s=StyleSheet.create({
 top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingTop:4},topRight:{flexDirection:'row',gap:8},
 big:{fontSize:34,lineHeight:41,fontWeight:'800',letterSpacing:-.6},
 popBody:{paddingVertical:6},
 cont:{flexDirection:'row',alignItems:'center',gap:12},contText:{flex:1,minWidth:0,gap:2},contTitle:{fontSize:15,lineHeight:20,fontWeight:'700'},
 meta:{fontSize:12,fontWeight:'600'},fixHead:{fontSize:14,fontWeight:'700'},fixBody:{fontSize:15,lineHeight:21,marginTop:6},
 grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:16},
 tile:{width:'48%',gap:3},tileTitle:{fontSize:14,fontWeight:'700',marginTop:6},tileCap:{fontSize:12},
});
