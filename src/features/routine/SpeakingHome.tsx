import React from 'react';
import {Pressable,View} from 'react-native';
import {useFocusEffect,useNavigation} from '@react-navigation/native';
import {BottomTabBarHeightContext} from '@react-navigation/bottom-tabs';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {canStartSpeaking,speakingRecords,speakingToday,unsettledSpeaking} from '../../lib/speaking';
import {questionList,storageWarnings} from '../../lib/speakingArchive';
import {archiveBroken,archiveSaveFailed,ensureSpeakingArchiveMigrated,storageUsage,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {yesterdayFix} from '../../lib/speakingReview';
import {SPEAKING_TOPICS,type SpeakingTopic} from '../../lib/speakingTopics';
import {loadSpeakingPacks,speakingPacks,speakingPacksBroken,speakingPackTopic} from '../../lib/speakingPacks';
import {RootStackParamList} from '../../navigation/types';
import {control,space} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,CharacterPeek,Copy,Icon,Link,Notice,Progress} from './ui';
import {InfoTip} from './InfoTip';

/** How far today's characters are toward the next +5 minutes. Shared by the home and the session. */
export function SpeakingProgress({data,dayKey,saying=0}:{data:Parameters<typeof speakingToday>[0];dayKey:string;saying?:number}){
 const next=speakingToday(data,dayKey,saying),done=next.required-next.moreChars;
 return <View style={{gap:space.xs}}>
  <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'baseline',gap:space.sm}}>
   <Copy variant="label">{next.moreChars.toLocaleString('ko-KR')+'자 더 말하면 +5분'}</Copy>
   <Copy variant="caption" muted style={{fontVariant:['tabular-nums']}}>{done.toLocaleString('ko-KR')+' / '+next.required.toLocaleString('ko-KR')}</Copy>
  </View>
  <Progress value={next.required?done/next.required:0} label={'다음 +5분까지 '+next.moreChars+'자 남음'}/>
 </View>;
}

/** One topic in the list. The whole row opens it. */
function TopicRow({topic,disabled,onPress}:{topic:SpeakingTopic;disabled:boolean;onPress:()=>void}){
 const {colors:c}=useTheme();
 return <Pressable accessibilityRole="button" accessibilityLabel={topic.title} accessibilityState={{disabled}} aria-disabled={disabled} disabled={disabled} onPress={onPress}
  style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:space.sm,minHeight:control.large,paddingVertical:space.sm,opacity:disabled?.5:pressed?.6:1})}>
  <View style={{width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center',backgroundColor:c.primarySoft}}><Icon name="mic-outline" size={18} color={c.primary}/></View>
  <View style={{flex:1,minWidth:0,gap:2}}><Copy variant="label">{topic.title}</Copy><Copy variant="caption" muted>{topic.description}</Copy></View>
  <Icon name="chevron-forward" size={18} color={c.textMuted}/>
 </Pressable>;
}

/** The speaking section of the study tab: today's progress, then one thing to do — agree, finish, or pick a topic. */
export function SpeakingHome(){
 const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{data,dayKey,ready,update}=useRoutine();
 // BL-52: 첫 안내 카드의 '확인했어요'가 탭 막대에 가리지 않게, 카드 아래에 탭 막대 높이만큼 비운다(탭 밖에서는 0).
 const tabBarHeight=React.useContext(BottomTabBarHeightContext)??0;
 const today=speakingToday(data,dayKey),open=unsettledSpeaking(data),canStart=canStartSpeaking(data),agreed=!!data.speakingConsentAt,fix=agreed?yesterdayFix(data,dayKey):null;
 const [packs,setPacks]=React.useState<SpeakingTopic[]>([]),[packsBroken,setPacksBroken]=React.useState(false);
 // Each time the tab is seen, since a pack may have been made or removed on its own screen.
 // The old records move into the archive once, as soon as the routine data is ready (before any session writes).
 React.useEffect(()=>{if(ready)void ensureSpeakingArchiveMigrated(speakingRecords(data))},[ready]);
 const {archive,ready:archiveReady}=useSpeakingArchive(),due=agreed?questionList(archive,dayKey).due.length:0;
 const [warn,setWarn]=React.useState<{moveNow:boolean;exportDaysAgo:number|null}>({moveNow:false,exportDaysAgo:null});
 useFocusEffect(React.useCallback(()=>{let on=true;void storageUsage().then(u=>{if(on)setWarn(storageWarnings({...u,lastExportAt:archive.lastExportAt,firstAttemptAt:archive.attempts.reduce<string|undefined>((m,t)=>!m||t.at<m?t.at:m,undefined),now:new Date().toISOString()}))}).catch(()=>{});return()=>{on=false}},[archive.lastExportAt]));
 const saveTrouble=archiveReady&&(archiveBroken()||archiveSaveFailed()),toSettings=()=>nav.navigate('SpeakingSettings');
 useFocusEffect(React.useCallback(()=>{let on=true;void loadSpeakingPacks().then(()=>{if(on){setPacks(speakingPacks().flatMap(p=>speakingPackTopic(p.id)??[]));setPacksBroken(speakingPacksBroken())}});return()=>{on=false}},[]));
 return <View style={{gap:space.md}}>
  {saveTrouble?<Notice tone="warning" actionLabel="설정으로" onAction={toSettings}>말하기 기록을 저장하지 못하고 있어요. 설정에서 확인해 주세요.</Notice>
  :warn.moveNow?<Notice tone="warning" actionLabel="설정으로" onAction={toSettings}>기록이 많이 쌓였어요. SSD로 옮겨 주세요</Notice>:null}
  {warn.exportDaysAgo!==null?<Copy variant="caption" muted>{'마지막 내보내기 '+warn.exportDaysAgo+'일 전'}</Copy>:null}
  {/* BL-61 (Diana: consent first): on the first day the notice comes before the reward card, so 확인했어요 is on the first screen. */}
  {!agreed?<CardView>
   <Copy variant="section">시작 전에 알려 드려요</Copy>
   <Copy>음성은 서버나 OpenAI로 보내지 않고 이 폰에 저장해요(아이폰 백업에는 포함될 수 있어요). 글자로 바뀐 내용만 서버를 거쳐 OpenAI로 보내 답변을 받아요.</Copy>
   <Copy variant="caption" muted>말한 내용, AI 답변, 보상 내역은 앱에 저장되고 하루 기록에서 다시 볼 수 있어요.</Copy>
   <Action label="확인했어요" disabled={!ready} onPress={()=>void update(s=>({...s,speakingConsentAt:new Date().toISOString()}))}/>
  </CardView>:null}
  {/* BL-52: the last thing on the page keeps the tab bar height under it (the reward card on the first day). */}
  <View style={!agreed?{marginBottom:tabBarHeight}:undefined}><CharacterPeek interactive={false} character="C03" action="A31" maxSize={300}/>
   <CardView>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><View style={{flex:1}}><Copy variant="heading">배운 것을 말로 설명해요</Copy></View><InfoTip label="말하기 보상 도움말" text={['말한 글자를 쌓아서 500자 → 1,000자 → 1,500자… 채울 때마다 5분·500원을 받아요.','되묻는 질문 답변은 2배로 인정해요.','정답 여부로 깎지 않아요.']}/></View>
    <Copy>{'오늘 '+today.minutes+'분 · '+today.won.toLocaleString('ko-KR')+'원 받았어요'}</Copy>
    <SpeakingProgress data={data} dayKey={dayKey}/>
   </CardView>
  </View>
  {agreed?<>
  {!canStart?<Notice tone="warning">공부 타이머가 진행 중이에요. 쉬는 시간이나 공부를 마친 뒤 시작할 수 있어요.</Notice>:null}
  {fix?<CardView>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Copy variant="caption" muted>어제 코치가 짚어 준 것</Copy><InfoTip text="복습은 보상과 상관없어요." label="코치 복습 도움말"/></View>
   <Copy variant="label" numberOfLines={2}>{fix.question}</Copy>
   <Copy variant="caption" muted>{fix.label}</Copy><Copy>{fix.missed}</Copy>
   {fix.missedKo?<Copy variant="caption" muted>{fix.missedKo}</Copy>:null}
   <Copy variant="caption" muted>오늘 말할 때 이 점을 넣어 보세요.</Copy>
  </CardView>:null}
  {open?<CardView>
   <Copy variant="section">마치지 않은 말하기가 있어요</Copy>
   <Copy numberOfLines={3}>{open.question}</Copy>
   <Action label="이어서 마치기" onPress={()=>nav.navigate('SpeakingSession',{recordId:open.id})}/>
  </CardView>
  :canStart?<CardView>
   <Copy variant="section">무엇을 말해 볼까요?</Copy>
   <View>{SPEAKING_TOPICS.map(t=><TopicRow key={t.id} topic={t} disabled={!ready} onPress={()=>nav.navigate('SpeakingSession',{topicId:t.id})}/>)}{packs.map(t=><TopicRow key={t.id} topic={t} disabled={!ready} onPress={()=>nav.navigate('SpeakingSession',{topicId:t.id})}/>)}</View>
   {packsBroken?<Copy variant="caption" muted>저장된 묶음을 읽지 못해 빈 목록으로 열었어요.</Copy>:null}
   <Link label={packs.length?'내 질문 묶음 관리':'+ 내 질문 묶음 만들기'} onPress={()=>nav.navigate('SpeakingPack')}/>
  </CardView>:null}
  <Link label={'내 질문 기록'+(due?' · 오늘 다시 답할 질문 '+due+'개':'')} onPress={()=>nav.navigate('SpeakingHistory')}/>
  {canStart?<Action secondary label="GPT에서 대화했어요" icon="chatbubbles-outline" disabled={!ready} onPress={()=>nav.navigate('SpeakingImport')}/>:null}
  </>:null}
 </View>;
}
