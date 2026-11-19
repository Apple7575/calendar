import React,{useEffect,useMemo,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {canStartSpeaking,unsettledSpeaking} from '../../lib/speaking';
import {setMarked,type SpeakingArchive} from '../../lib/speakingArchive';
import {archiveSaveFailed,updateArchive,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {scopeSummary,setTopicLanguage,setTopicProjects,setTopicScope,topicLanguage,topicProjects,topicScopeSetting} from '../../lib/speakingSettings';
import {topicVariantId,type SpeakingLanguage} from '../../lib/speakingTopics';
import {anySpeakingTopic,loadSpeakingPacks} from '../../lib/speakingPacks';
import {topicGuide,topicScope} from '../../../supabase/functions/_shared/speakingGuides';
import {RootScreenProps} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Copy,Notice,Page} from './ui';
import {RadioCover} from './RadioCovers';
import {ArtHero} from './radio/ArtHero';
import {MoreDots} from './radio/EpisodeRow';
import {GlassPopover,type Anchor} from './radio/GlassPopover';
import {speakingCoverId} from './speakingCoverScenes';
import {SpeakingThemed,SPEAKING_ACCENT} from './speaking/speakingTheme';
import {FG,MUTED,PopRow} from './speaking/SpeakingShell';
import {SpeakPill} from './speaking/SpeakingRows';
import {CustomScopeSheet,GuideCard,GuideSheet,ProjectNotesCard,ProjectNotesSheet,ScopeEditor} from './speaking/SpeakingGuideParts';
import {filterRows,isFixedTopic,rowMeta,topicPillTarget,topicRows,unansweredQuestions,type RowFilter,type TopicRow} from './speaking/speakingTopicModel';

const LANG_LABEL:Record<SpeakingLanguage,string>={'ko-KR':'한국어','ja-JP':'日本語','en-US':'English'};
const SAVE_FAILED='설정을 저장하지 못했어요. 다시 눌러 주세요.';

function FilterChip({text,on,onPress}:{text:string;on:boolean;onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={'거르기 '+text} accessibilityState={{selected:on}} onPress={onPress} hitSlop={{top:8,bottom:8}} style={[s.fch,on?s.fchOn:null]}>
  <Text style={[s.fchText,on?{color:'#111111',fontWeight:'700'}:null]}>{text}</Text>
 </Pressable>;
}

/** 답한 질문 줄(라디오 에피소드 줄 모양): 머리글 · 질문 · 코치 한 줄 · 알약, 오른쪽 작은 표지와 ⋯. 줄은 질문 하나 화면, 알약은 바로 답하기. */
function TopicQuestionRow({meta,title,coach,cover,pill,onOpen,onMore,divider,testID}:{meta?:string;title:string;coach?:string;cover:string;pill:React.ReactNode;onOpen?:()=>void;onMore?:(a:Anchor)=>void;divider:boolean;testID:string}){
 const {colors:c}=useTheme();
 const body=<>
  <View style={s.rowText}>
   {meta?<Text numberOfLines={1} style={[s.meta,{color:c.textMuted}]}>{meta}</Text>:null}
   <Text numberOfLines={3} lineBreakStrategyIOS="hangul-word" style={[s.rowTitle,{color:c.text}]}>{title}</Text>
   {coach?<Text numberOfLines={1} style={[s.rowDesc,{color:c.textMuted}]}>{'코치: '+coach}</Text>:null}
   <View style={{marginTop:8,alignSelf:'flex-start'}}>{pill}</View>
  </View>
  <View style={s.rowRight}><RadioCover id={cover} label={title} size="mini"/>{onMore?<MoreDots label={title+' 메뉴'} onMore={onMore} color={c.textMuted}/>:null}</View>
 </>;
 const style=[s.row,divider?{borderBottomWidth:StyleSheet.hairlineWidth,borderColor:c.border}:null];
 return onOpen?<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onOpen} style={({pressed})=>[...style,{opacity:pressed?.8:1}]}>{body}</Pressable>:<View testID={testID} style={style}>{body}</View>;
}

/**
 * 11/16 주제 페이지(시안 1·2·7번): 말하기 첫 화면에서 주제 표지를 누르면 열린다. 긴 라디오 프로그램 페이지와 같은 짜임.
 * 큰 표지 · 제목 · 흰 큰 알약(질문 고정: 다음 질문 답하기, AI: 새 질문 받기) · 소개 · 이 주제 답 짜임 · (AI) 질문 범위 · 답한 질문 목록.
 */
export function SpeakingTopicScreen({route,navigation:nav}:RootScreenProps<'SpeakingTopic'>){
 const topicId=route.params.topicId,{data,dayKey,ready}=useRoutine(),{archive}=useSpeakingArchive(),{colors:c}=useTheme();
 const [,setPacksLoaded]=useState(0);
 useEffect(()=>{if(topicId.startsWith('pack-'))void loadSpeakingPacks().then(()=>setPacksLoaded(n=>n+1)).catch(()=>{})},[topicId]);
 const topic=anySpeakingTopic(topicId);
 const [filter,setFilter]=useState<RowFilter>('all'),[sheet,setSheet]=useState<'guide'|'custom'|'notes'|null>(null),[askAfterNotes,setAskAfterNotes]=useState(false);
 const [error,setError]=useState(''),[more,setMore]=useState(false),[long,setLong]=useState(false);
 const [heroMenu,setHeroMenu]=useState<Anchor|false>(false),[rowMenu,setRowMenu]=useState<{row:TopicRow;anchor:Anchor}|null>(null);
 const rows=useMemo(()=>topicRows(archive,topicId,dayKey),[archive,topicId,dayKey]);
 if(!topic)return <SpeakingThemed><Page title="말하기" showHeader={false}><ArtHero cover="speaking:default" label="말하기" onBack={()=>nav.goBack()}><Copy>이 주제를 찾지 못했어요.</Copy></ArtHero></Page></SpeakingThemed>;

 const fixed=isFixedTopic(topic),cover=speakingCoverId(topic.id),guide=topicGuide(topic.id),scoped=!fixed&&!!topicScope(topic.id);
 const projects=topic.id==='my-project'?topicProjects(archive,topic.id):[];
 const lang=topic.languages?topicLanguage(archive,topic.id):undefined,sessionTopic=topic.languages?topicVariantId(topic.id,lang):topic.id;
 const left=fixed?unansweredQuestions(topic,archive):[];
 const target=topicPillTarget({topic,archive,today:dayKey,projects:projects.length});
 const open=unsettledSpeaking(data),blocked=!canStartSpeaking(data),startable=ready&&!!data.speakingConsentAt&&!blocked&&!open;
 const scope=topicScopeSetting(archive,topic.id),summary=scopeSummary(archive,topic.id);
 const save=(fn:(a:SpeakingArchive)=>SpeakingArchive)=>{setError('');return updateArchive(fn).then(()=>{if(archiveSaveFailed())setError(SAVE_FAILED)}).catch(()=>setError(SAVE_FAILED))};
 const startNew=()=>nav.navigate('SpeakingSession',{topicId:sessionTopic});
 const go=()=>{
  if(target.kind==='notes'){setAskAfterNotes(true);setSheet('notes');return}
  if(target.kind==='question')nav.navigate('SpeakingSession',{topicId:topic.id,question:target.question});else startNew();
 };
 const answer=(topicIdOf:string,question:string)=>nav.navigate('SpeakingSession',{topicId:topicIdOf,question});
 const dueN=rows.filter(r=>r.due).length,markedN=rows.filter(r=>r.q.marked).length,shown=filterRows(rows,filter);
 const badge=fixed?'질문 '+topic.questions!.length+'개 · 답한 질문 '+rows.length+'개':[topic.caption??'AI가 질문해요',rows.length?'답한 질문 '+rows.length+'개':''].filter(Boolean).join(' · ');
 const desc=topic.description+'.'+(topic.notice?' '+topic.notice:'');

 return <SpeakingThemed><Page title={topic.title} showHeader={false}>
  <ArtHero cover={cover} label={topic.title} badge={badge} onBack={()=>nav.goBack()} onMore={a=>setHeroMenu(a)} moreLabel={topic.title+' 메뉴'}>
   <Text accessibilityRole="header" lineBreakStrategyIOS="hangul-word" style={[s.title,{color:c.text}]}>{topic.title}</Text>
   <SpeakPill big tone="white" icon="mic" text={target.label} label={target.label} disabled={!startable} onPress={go}/>
   {topic.languages?<View accessibilityRole="radiogroup" style={s.seg}>{topic.languages.map(l=>{const on=l===lang;return <Pressable key={l} accessibilityRole="radio" accessibilityLabel={'말할 언어 '+LANG_LABEL[l]} accessibilityState={{checked:on}} onPress={()=>void save(a=>setTopicLanguage(a,topic.id,l))} style={[s.segItem,on?s.segOn:null]}><Text style={[s.segText,on?{color:FG,fontWeight:'700'}:null]}>{LANG_LABEL[l]}</Text></Pressable>})}</View>:null}
   <View>
    <Text accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" lineBreakStrategyIOS="hangul-word" onTextLayout={e=>setLong(e.nativeEvent.lines.length>2)} style={[s.desc,s.measure]}>{desc}</Text>
    <Text numberOfLines={more?undefined:2} lineBreakStrategyIOS="hangul-word" style={[s.desc,{color:c.text}]}>{desc}</Text>
   </View>
   {long?<Pressable accessibilityRole="button" accessibilityLabel={more?'소개 접기':'소개 더 보기'} onPress={()=>setMore(!more)} hitSlop={10} style={s.more}><Text style={{color:SPEAKING_ACCENT,fontSize:14,fontWeight:'700'}}>{more?'접기':'더 보기'}</Text></Pressable>:null}
  </ArtHero>
  {error?<Notice tone="warning">{error}</Notice>:null}
  {/* 11/19 #F69QP: 막기만 하지 않고 그 말하기로 바로 간다. AI 답변을 못 받았으면 다시 받거나 AI 답변 없이 마칠 수 있다고 알린다. */}
  {open?<View style={{gap:8}}><Notice tone="warning">{open.feedback?'마치지 않은 말하기가 있어요. 그걸 마친 뒤 답할 수 있어요.':'마치지 않은 말하기가 있어요. AI 답변을 받지 못했어요. 이어서 AI 답변을 다시 받거나, AI 답변 없이 마칠 수 있어요. 말한 내용은 저장돼 있어요.'}</Notice>
   <SpeakPill tone="accent" icon="play" text="이어서 마치기" label="이어서 마치기" disabled={!ready} onPress={()=>nav.navigate('SpeakingSession',{recordId:open.id})}/></View>:blocked?<Notice tone="warning">공부 타이머가 진행 중이에요. 쉬는 시간이나 공부를 마친 뒤 시작할 수 있어요.</Notice>:null}
  <GuideCard guide={guide} onOpen={()=>setSheet('guide')}/>
  {topic.id==='my-project'?<ProjectNotesCard projects={projects} onEdit={()=>{setAskAfterNotes(false);setSheet('notes')}}/>:null}
  {scoped?<ScopeEditor topicId={topic.id} scope={scope} summary={summary} onChange={next=>void save(a=>setTopicScope(a,topic.id,next))} onCustom={()=>setSheet('custom')}/>:null}

  <View style={s.secRow}><Text accessibilityRole="header" style={[s.sec,{color:c.text}]}>답한 질문</Text><Text style={[s.secCount,{color:c.textMuted}]}>{String(rows.length)}</Text></View>
  {rows.length?<View style={s.fchs}>
   <FilterChip text="전체" on={filter==='all'} onPress={()=>setFilter('all')}/>
   <FilterChip text={'다시 답할 차례 '+dueN} on={filter==='due'} onPress={()=>setFilter('due')}/>
   <FilterChip text={'★ '+markedN} on={filter==='marked'} onPress={()=>setFilter('marked')}/>
  </View>:null}
  {rows.length?shown.length?<View>{shown.map((r,i)=><TopicQuestionRow key={r.q.key} testID={'topic-row:'+r.q.key} meta={rowMeta(r,dayKey)} title={r.q.question} coach={r.coach} cover={speakingCoverId(r.q.topicId)} divider={i<shown.length-1}
    onOpen={()=>nav.navigate('SpeakingQuestion',{key:r.q.key})} onMore={a=>setRowMenu({row:r,anchor:a})}
    pill={r.due?<SpeakPill tone="accent" icon="refresh" text="오늘 다시 답할 차례" label={r.q.question+' 다시 답하기'} disabled={!startable} onPress={()=>answer(r.q.topicId,r.q.question)}/>
     :<SpeakPill icon="refresh" text="다시 답하기" label={r.q.question+' 다시 답하기'} disabled={!startable} onPress={()=>answer(r.q.topicId,r.q.question)}/>}/>)}</View>
   :<Text style={s.empty}>이 조건에 맞는 질문이 없어요.</Text>
  :fixed?<Text style={s.empty}>아직 답한 질문이 없어요.</Text>
  :<Text testID="topic-empty" style={s.empty}>{'아직 답한 질문이 없어요.\n위 ['+target.label+']로 첫 질문을 받아 보세요.'}</Text>}

  {fixed&&left.length?<>
   <View style={s.secRow}><Text accessibilityRole="header" style={[s.sec,{color:c.text}]}>아직 안 한 질문</Text><Text style={[s.secCount,{color:c.textMuted}]}>{String(left.length)}</Text></View>
   <View>{left.map((q,i)=><TopicQuestionRow key={q} testID={'topic-left:'+i} title={q} cover={cover} divider={i<left.length-1}
    pill={<SpeakPill icon="mic" text="답하기" label={q+' 답하기'} disabled={!startable} onPress={()=>answer(topic.id,q)}/>}/>)}</View>
  </>:null}
  <View style={{height:32}}/>

  <GlassPopover open={heroMenu!==false} onClose={()=>setHeroMenu(false)} anchor={heroMenu||null} place="below" align="right" width={240} height={170} label={topic.title+' 메뉴'}>
   <View style={{paddingVertical:6}}>
    <PopRow label="답 가이드 보기" icon="list-outline" onPress={()=>{setHeroMenu(false);setSheet('guide')}}/>
    {topic.id==='my-project'?<PopRow label="프로젝트 메모 고치기" icon="create-outline" onPress={()=>{setHeroMenu(false);setAskAfterNotes(false);setSheet('notes')}}/>:null}
    <PopRow label="말하기 설정" icon="settings-outline" onPress={()=>{setHeroMenu(false);nav.navigate('SpeakingSettings')}}/>
   </View>
  </GlassPopover>
  <GlassPopover open={!!rowMenu} onClose={()=>setRowMenu(null)} anchor={rowMenu?.anchor??null} place="below" align="right" width={240} height={120} label="질문 메뉴">
   {rowMenu?<View style={{paddingVertical:6}}>
    <PopRow label="질문 기록 보기" icon="time-outline" onPress={()=>{const k=rowMenu.row.q.key;setRowMenu(null);nav.navigate('SpeakingQuestion',{key:k})}}/>
    <PopRow label={rowMenu.row.q.marked?'다시 연습 표시 풀기':'다시 연습할래요'} icon={rowMenu.row.q.marked?'star':'star-outline'} onPress={()=>{const q=rowMenu.row.q;setRowMenu(null);void save(a=>setMarked(a,q.key,!q.marked,dayKey))}}/>
   </View>:null}
  </GlassPopover>
  <GuideSheet open={sheet==='guide'} onClose={()=>setSheet(null)} guide={guide} title={topic.title}/>
  {scoped?<CustomScopeSheet open={sheet==='custom'} onClose={()=>setSheet(null)} scope={scope} saveLabel={startable?'이 범위로 질문 받기':'저장'}
   onSave={(include,exclude)=>{const {recentIncludes:_,...cur}=scope;setSheet(null);void save(a=>setTopicScope(a,topic.id,{...cur,include:include||undefined,exclude:exclude||undefined})).then(()=>{if(startable&&target.kind==='new')startNew()})}}/>:null}
  {topic.id==='my-project'?<ProjectNotesSheet open={sheet==='notes'} onClose={()=>setSheet(null)} projects={projects} saveLabel={askAfterNotes?'저장하고 질문 받기':'저장'}
   onSave={notes=>{const ask=askAfterNotes&&startable;setSheet(null);setAskAfterNotes(false);void save(a=>setTopicProjects(a,topic.id,notes)).then(()=>{if(ask)startNew()})}}/>:null}
 </Page></SpeakingThemed>;
}
const s=StyleSheet.create({
 title:{fontSize:28,lineHeight:35,fontWeight:'800',letterSpacing:-.6},
 desc:{fontSize:15,lineHeight:22},measure:{position:'absolute',left:0,right:0,top:0,opacity:0},more:{alignSelf:'flex-start',minHeight:44,justifyContent:'center'},
 seg:{flexDirection:'row',borderRadius:10,padding:2,backgroundColor:'rgba(118,118,128,0.24)'},segItem:{flex:1,alignItems:'center',justifyContent:'center',minHeight:34,borderRadius:8},segOn:{backgroundColor:'rgba(255,255,255,0.2)'},segText:{color:'rgba(255,255,255,0.75)',fontSize:13},
 secRow:{flexDirection:'row',alignItems:'baseline',gap:6,marginTop:14,minHeight:36},sec:{fontSize:22,fontWeight:'700'},secCount:{fontSize:15,fontWeight:'600'},
 fchs:{flexDirection:'row',flexWrap:'wrap',gap:6,marginBottom:2},
 fch:{paddingHorizontal:12,paddingVertical:6,borderRadius:14,backgroundColor:'rgba(118,118,128,0.24)'},fchOn:{backgroundColor:'#FFFFFF'},fchText:{color:'rgba(255,255,255,0.85)',fontSize:12.5},
 row:{flexDirection:'row',alignItems:'flex-start',gap:14,paddingVertical:14},rowText:{flex:1,minWidth:0,gap:3},rowRight:{alignItems:'flex-end',gap:2},
 meta:{fontSize:12,fontWeight:'600'},rowTitle:{fontSize:16,lineHeight:22,fontWeight:'700'},rowDesc:{fontSize:13},
 empty:{color:MUTED,fontSize:14,lineHeight:21,paddingVertical:14,textAlign:'center'},
});
