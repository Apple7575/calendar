import React,{useMemo,useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {questionKey,questionList,type ArchiveQuestion} from '../../lib/speakingArchive';
import {archiveBroken,exportArchive,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {canStartSpeaking,unsettledSpeaking} from '../../lib/speaking';
import {RootScreenProps} from '../../navigation/types';
import {control} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Copy,Icon,LoadingState,Notice,Page} from './ui';
import {GlassButton} from './radio/GlassButton';
import {GlassPopover,usePopoverAnchor} from './radio/GlassPopover';
import {speakingCoverId} from './speakingCoverScenes';
import {SpeakingThemed,SPEAKING_ACCENT,SPEAKING_ON_ACCENT} from './speaking/speakingTheme';
import {PopRow} from './speaking/SpeakingShell';
import {GlassCard,QuestionLine,SectionHead,SpeakPill} from './speaking/SpeakingRows';
import {questionSummaries,scoreTrail,shortDay} from './speaking/speakingViewModel';

/** The "…" in a header (옛 제목줄). */
export function MoreButton({label,onPress}:{label:string;onPress:()=>void}){
 const {colors:c}=useTheme();
 return <Pressable testID={label} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
  style={({pressed})=>({width:control.touch,height:control.touch,alignItems:'center',justifyContent:'center',opacity:pressed?.6:1})}>
  <Icon name="ellipsis-horizontal" size={22} color={c.text}/>
 </Pressable>;
}

type Filter='all'|'marked'|'topic';
/** 위 분류 알약: 전체 n / 다시 연습 n / 주제별. */
function Segments({value,onChange,items}:{value:Filter;onChange:(f:Filter)=>void;items:{id:Filter;label:string}[]}){
 return <View accessibilityRole="tablist" style={s.seg}>{items.map(i=>{const on=i.id===value;return <Pressable key={i.id} accessibilityRole="tab" accessibilityLabel={i.label} accessibilityState={{selected:on}} onPress={()=>onChange(i.id)} style={[s.segItem,on?{backgroundColor:SPEAKING_ACCENT}:null]}><Text style={[s.segText,on?{color:SPEAKING_ON_ACCENT}:null]}>{i.label}</Text></Pressable>})}</View>;
}

/** 7. 내 질문 기록: 큰 제목, 분류, 오늘 다시 답해 볼 질문(가로 글래스 카드), 회차 줄 모양 목록(오늘 다시 답할 질문 → 다시 연습 → 나머지 최근 순). */
export function SpeakingHistoryScreen({navigation}:RootScreenProps<'SpeakingHistory'>){
 const {data,dayKey,ready:routineReady}=useRoutine(),{archive,ready}=useSpeakingArchive(),{colors:c}=useTheme();
 const [filter,setFilter]=useState<Filter>('all'),[note,setNote]=useState('');
 const more=usePopoverAnchor();
 const {list,stats}=useMemo(()=>({list:questionList(archive,dayKey),stats:questionSummaries(archive.attempts,questionKey)}),[archive,dayKey]);
 const all=useMemo(()=>[...list.due,...list.marked,...list.rest],[list]),marked=all.filter(q=>q.marked);
 const startable=routineReady&&canStartSpeaking(data)&&!unsettledSpeaking(data);
 const row=(q:ArchiveQuestion,i:number,n:number)=>{const st=stats[q.key];return <QuestionLine key={q.key} testID={'question-row:'+q.key} openLabel={q.question} meta={[st?shortDay(st.lastDay,dayKey):'',filter==='topic'?'':q.topicTitle,q.marked?'☆ 다시 연습':''].filter(Boolean).join(' · ')} title={q.question}
  desc={st?scoreTrail(st.count,st.first,st.last,st.lastChars):undefined} cover={speakingCoverId(q.topicId)} chevron divider={i<n-1} onOpen={()=>navigation.navigate('SpeakingQuestion',{key:q.key})}/>};
 const groups=useMemo(()=>{const m=new Map<string,ArchiveQuestion[]>();for(const q of all){const g=m.get(q.topicTitle)??[];g.push(q);m.set(q.topicTitle,g)}return [...m.entries()]},[all]);
 const shown=filter==='marked'?marked:all;
 const share=async()=>{setNote('');try{await exportArchive();setNote('내보내기 창을 열었어요.')}catch(e){setNote(e instanceof Error?e.message:'내보내지 못했어요.')}};
 return <SpeakingThemed><Page title="내 질문 기록" showHeader={false}>
  <View style={s.top}>
   <GlassButton icon="chevron-back" label="뒤로" onPress={()=>navigation.goBack()}/>
   <View ref={more.ref} collapsable={false}><GlassButton icon="ellipsis-horizontal" label="기록 메뉴" onPress={more.show}/></View>
  </View>
  <GlassPopover open={more.open} onClose={more.close} anchor={more.anchor} place="below" align="right" width={230} height={120} label="기록 메뉴">
   <View style={{paddingVertical:6}}>
    <PopRow label="말하기 설정" icon="settings-outline" onPress={()=>{more.close();navigation.navigate('SpeakingSettings')}}/>
    <PopRow label="기록 내보내기" icon="share-outline" onPress={()=>{more.close();void share()}}/>
   </View>
  </GlassPopover>
  <Text accessibilityRole="header" style={[s.big,{color:c.text}]}>내 질문 기록</Text>
  {note?<Notice>{note}</Notice>:null}
  {!ready?<LoadingState label="기록을 여는 중이에요"/>:<>
   {archiveBroken()?<Notice tone="warning">기록 파일을 읽지 못해 빈 목록으로 열었어요. 설정에서 확인해 주세요.</Notice>:null}
   {!all.length?<Copy muted>아직 답한 질문이 없어요. 말하기를 마치면 여기에 모여요.</Copy>:<>
    <Segments value={filter} onChange={setFilter} items={[{id:'all',label:'전체 '+all.length},{id:'marked',label:'다시 연습 '+marked.length},{id:'topic',label:'주제별'}]}/>
    {list.due.length?<>
     <SectionHead title="오늘 다시 답해 볼 질문"/>
     <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.rail}>
      {list.due.map(q=><GlassCard key={q.key} style={s.due}>
       <Text numberOfLines={1} style={[s.meta,{color:c.textMuted}]}>{q.topicTitle+(q.reviewStage?' · 7일 뒤 복습':' · 3일 뒤 복습')}</Text>
       <Text numberOfLines={3} style={[s.dueTitle,{color:c.text}]}>{q.question}</Text>
       <SpeakPill tone="white" icon="play" text="답하기" label={q.question+' 답하기'} disabled={!startable} onPress={()=>navigation.navigate('SpeakingSession',{topicId:q.topicId,question:q.question})}/>
      </GlassCard>)}
     </ScrollView>
    </>:null}
    {filter==='topic'?groups.map(([title,rows])=><View key={title}><SectionHead title={title} count={String(rows.length)}/>{rows.map((q,i)=>row(q,i,rows.length))}</View>)
    :<><SectionHead title={filter==='marked'?'다시 연습할 질문':'최근'}/>{shown.length?shown.map((q,i)=>row(q,i,shown.length)):<Copy muted>다시 연습하기로 한 질문이 없어요.</Copy>}</>}
   </>}
  </>}
  <View style={{height:24}}/>
 </Page></SpeakingThemed>;
}
const s=StyleSheet.create({
 top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingTop:4},
 big:{fontSize:34,lineHeight:41,fontWeight:'800',letterSpacing:-.6},
 seg:{flexDirection:'row',gap:6,padding:3,borderRadius:999,backgroundColor:'rgba(255,255,255,0.1)'},segItem:{flex:1,minHeight:38,borderRadius:999,alignItems:'center',justifyContent:'center'},segText:{color:'#FFFFFF',fontSize:13,fontWeight:'700'},
 bleed:{marginHorizontal:-16},rail:{paddingHorizontal:16,gap:12},
 due:{width:250,gap:8},dueTitle:{fontSize:15,lineHeight:21,fontWeight:'700',minHeight:42},meta:{fontSize:12,fontWeight:'600'},
});
