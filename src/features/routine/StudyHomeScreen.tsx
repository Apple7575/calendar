import {priorityGate} from '../../lib/priorityPlan';
﻿import React,{useEffect,useMemo,useState} from 'react';
import {Text,View} from 'react-native';
import {useNavigation,useRoute,type RouteProp} from '@react-navigation/native';
import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList,type MainTabParamList} from '../../navigation/types';
import {canStudyWord,getDay,planStudy,studyDeckProgress} from '../../lib/routineModel';
import {wordRewardStatus} from '../../lib/studyRewards';
import {State} from 'ts-fsrs';
import {ThemeOverride,useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {JapanesePractice,type JapanesePracticeMode} from './JapanesePractice';
import {Notice,CardView,Copy,Icon,Link,Page,Progress,u} from './ui';
import {StdButton,StdCard,StdSection,StdText} from './std';
import {MenuRowLines} from './menuRowLines';
import {stdColors,stdType} from '../../theme/standard';
import {MenuRow,Segments,SettingsButton} from './experience';
import {space} from '../../theme/tokens';
import {FocusStudyEntry} from './focus/FocusStudyEntry';
import {SpeakingHome} from './SpeakingHome';
import {ContentHome} from './ContentHome';
/** 11/19 유튜버 연습: 칸을 처음 열 때만 불러온다(학습 탭 첫 화면은 그대로 가볍게). */
function CreatorHome(){const {CreatorHome:Home}=require('../creator/CreatorHome') as typeof import('../creator/CreatorHome');return <Home/>}
import {MascotVisible} from './mascotVisibility';
import {lapseWords} from '../../lib/lapseWords';
import {DeckPaceLines} from './DeckFinish';
import {gradeBonusSeconds} from '../../lib/wordGrade';
import {recallHomeLine} from '../../lib/recall';
import {QUIZ_SIZE,quizToday} from '../../lib/japaneseQuiz';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {FeatureBoundary} from './FeatureBoundary';
import {StreetWordSearch} from './StreetWordSearch';
import {CommuteRadioHomeLine} from './CommuteRadioScreen';
import {LongRadioHomeLine} from './LongRadioScreen';
import {InfoTip} from './InfoTip';
import {StudyWordMenu,WordDeckChoices,type StudyMenuItem,type StudySection} from './StudyLandingControls';
type Section=StudySection|'creator'|'radio';
/** A section stays mounted once opened and is only hidden, so coming back does not reload its friend (Lottie) or relayout the page. */
const SectionPane=React.memo(function SectionPane({id,section,opened,children}:{id:Section;section:Section;opened:Section[];children:()=>React.ReactNode}){
 return opened.includes(id)?<View style={{display:id===section?'flex':'none',gap:space.md}}><MascotVisible.Provider value={id===section}>{children()}</MascotVisible.Provider></View>:null;
// Render once on blur to stop native animations, then retain the hidden subtree until selected again.
},(before,after)=>before.id!==before.section&&after.id!==after.section);
/** 결정 #25: 학습 홈의 한 줄로만 알린다. 그리다 실패하면 이 줄만 사라진다(FeatureBoundary). */
function RecallHomeLine({onOpen}:{onOpen:()=>void}){
 const {data}=useRoutine(),line=recallHomeLine(data);
 return line?<MenuRow title={line} icon="bulb-outline" onPress={onOpen} right={<InfoTip text="공부를 마칠 때 쓴 3줄을 안 보고 떠올려요" label="떠올리기 도움말"/>}/>:null;
}
export function StudyHomeScreen(){
 const switches=useFeatureSwitches();
 const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),theme=useTheme(),{colors:c}=theme,{data,ready,error,dayKey}=useRoutine();
 const [section,setSection]=useState<Section>('word'),[opened,setOpened]=useState<Section[]>(['word']),[selected,setSelected]=useState<string|undefined>(),[rewardMore,setRewardMore]=useState(false);
 const [japanesePractice,setJapanesePractice]=useState<JapanesePracticeMode|null>(null);
 const route=useRoute<RouteProp<MainTabParamList,'Study'>>(),tabNav=useNavigation<BottomTabNavigationProp<MainTabParamList,'Study'>>(),requested=route.params?.section;
 useEffect(()=>{if(requested===undefined)return;if(requested!=='radio'||switches.longRadio){setSection(requested);setOpened(previous=>previous.includes(requested)?previous:[...previous,requested])}tabNav.setParams({section:undefined});},[requested,tabNav,switches.longRadio]);
 useEffect(()=>{if(section==='radio'&&!switches.longRadio)setSection('word')},[section,switches.longRadio]);
 const {day,decks,deckId,progress,started,budget,fresh,learning,review,label,favorites,issues,lapses}=useMemo(()=>{
  const planned=planStudy(data,dayKey),day=getDay(planned,dayKey);
  const plannedIds=new Set(day.plan?.ids),completedIds=new Set(day.complete);
  const plannedDecks=new Set(data.words.filter(w=>plannedIds.has(w.id)).map(w=>w.deckId));
  const decks=data.decks.filter(d=>d.active||plannedDecks.has(d.id));
 const deckId=decks.some(d=>d.id===selected)?selected:undefined,progress=studyDeckProgress(planned,dayKey,deckId),started=!!getDay(data,dayKey).plan;
 const budget=wordRewardStatus(data,dayKey),pending=data.words.filter(w=>plannedIds.has(w.id)&&!completedIds.has(w.id)&&(!deckId||w.deckId===deckId)&&canStudyWord(w,dayKey));
 const fresh=pending.filter(w=>w.card.state===State.New).length,learning=pending.filter(w=>w.card.state===State.Learning||w.card.state===State.Relearning).length,review=pending.length-fresh-learning;
 const label=deckId?decks.find(d=>d.id===deckId)!.name:decks.length===1?decks[0].name:'전체 단어장';
  return {day,decks,deckId,progress,started,budget,fresh,learning,review,label,favorites:data.words.filter(w=>w.favorite).length,issues:data.words.filter(w=>w.issue).length,lapses:lapseWords(data).length};
 },[data,dayKey,selected]);
 const menu:StudyMenuItem[]=[
  {title:'복습 예정',subtitle:'오늘·내일·날짜별 복습할 카드',icon:'calendar-outline',onPress:()=>nav.navigate('StudyForecast',{deckId})},
  {title:'모아둔 단어',subtitle:`즐겨찾기 ${favorites} · 확인 필요 ${issues} · 자꾸 잊는 ${lapses}`,icon:'star-outline',onPress:()=>nav.navigate('SavedStudy')},
  {title:'내 단어장',subtitle:`${data.decks.length}개 단어장 · 카드 관리·컴퓨터에서 받기`,icon:'albums-outline',onPress:()=>nav.navigate('StudySettings')},
  {title:'학습 통계',subtitle:'완료와 응답, 복습의 발자국',icon:'stats-chart-outline',onPress:()=>nav.navigate('StudyHistory')},
 ];
 const page=<Page title="학습" right={<View style={{flexDirection:'row',alignItems:'center',gap:space.xs}}>{section==='word'?<StudyWordMenu items={menu}/>:null}<SettingsButton/></View>}>
  <Segments value={section} onChange={(id:Section)=>{setSection(id);setOpened(o=>o.includes(id)?o:[...o,id])}} items={[{id:'word',label:'단어'},{id:'focus',label:'집중'},{id:'speak',label:'말하기'},{id:'content',label:'콘텐츠'},{id:'creator',label:'유튜버'},...(switches.longRadio?[{id:'radio' as const,label:'긴 라디오'}]:[])]}/>
  {error?<Notice tone="error">{error}</Notice>:null}
  {priorityGate(data,dayKey).blocked&&(section==='speak'||section==='content')?<View style={{flexDirection:'row',alignItems:'flex-start',gap:space.xxs}}><View style={{flex:1}}><Notice tone="warning" actionLabel="준비한 첫 행동으로 이동" onAction={()=>nav.navigate('Main',{screen:'Today'})}>{'오늘 먼저 시작하기로 한 공부가 있어요. '+priorityGate(data,dayKey).reason}</Notice></View><InfoTip text="보상은 적립하고 첫 공부 뒤 사용할 수 있어요." label="보상 적립 도움말"/></View>
  :priorityGate(data,dayKey).blocked?<CardView><View style={u.between}><Copy weight="800">오늘 먼저 시작하기로 한 공부</Copy><InfoTip text={['단어도 자유롭게 공부할 수 있어요.','보상은 적립하고 첫 공부 뒤 사용할 수 있어요.']} label="먼저 할 공부 도움말"/></View><Copy size={13}>{priorityGate(data,dayKey).reason}</Copy><Link label="준비한 첫 행동으로 이동" onPress={()=>nav.navigate('Main',{screen:'Today'})}/></CardView>:null}
  <SectionPane id="focus" section={section} opened={opened}>{()=><>
   {/* 11/16 대표님: 학습 탭 집중 칸은 입구 한 줄. 과목·계획·적어 둔 것·최근 공부는 집중 첫 화면(FocusHome). */}
   <FocusStudyEntry/>
  </>}</SectionPane>
  <SectionPane id="speak" section={section} opened={opened}>{()=><SpeakingHome/>}</SectionPane>
  <SectionPane id="content" section={section} opened={opened}>{()=><ContentHome/>}</SectionPane>
  <SectionPane id="creator" section={section} opened={opened}>{()=><FeatureBoundary name="creator-home" fallback={null}><CreatorHome/></FeatureBoundary>}</SectionPane>
  {switches.longRadio?<SectionPane id="radio" section={section} opened={opened}>{()=><FeatureBoundary name="long-radio-home" fallback={null}><LongRadioHomeLine onOpen={()=>nav.navigate('LongRadio')}/></FeatureBoundary>}</SectionPane>:null}
  <SectionPane id="word" section={section} opened={opened}>{()=><>
   <WordDeckChoices decks={decks} selected={deckId} disabled={!ready} onChoose={setSelected}/>
   {/* 11/19 디자인 기준(B3): 단어 칸은 숫자 카드 하나(12/20장·막대·남은 카드·보상·이어서 학습하기). 고양이 그림·겹치던 제목 카드·따로 있던 큰 숫자는 뺐다. */}
   {!data.words.length?<StdCard padded testID="study-word-card"><View style={{gap:6}}><StdText variant="section" accessibilityRole="header">첫 단어를 심어볼까요?</StdText><StdText variant="body" tone={2}>컴퓨터에서 준비한 단어장을 같은 계정으로 받아요.</StdText></View><View style={{height:16}}/><StdButton label="첫 단어장 준비하기" onPress={()=>nav.navigate('StudySettings')}/></StdCard>:
    <StdCard padded testID="study-word-card">
     <StdText variant="caption" tone={2}>{progress.full?'오늘의 기억을 잘 가꿨어요':progress.total?(label==='전체 단어장'?'오늘 단어':label):'오늘 예정된 학습이 없어요'}</StdText>
     <View testID="study-word-count" accessible accessibilityLabel={`오늘 단어 ${progress.total}장 중 ${progress.done}장 완료`} style={{flexDirection:'row',alignItems:'baseline',gap:4,marginTop:2,marginBottom:12}}><Text style={[stdType.number,{color:c.text}]}>{progress.done}</Text><Text style={[stdType.section,{color:c.textMuted}]}>/ {progress.total}장</Text></View>
     <Progress thin value={progress.total?progress.done/progress.total:0} label="오늘 학습 진행률"/>
     <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8,marginTop:10,marginBottom:16,flexWrap:'wrap'}}><StdText variant="caption" tone={2}>{`새 카드 ${fresh} · 복습 ${review} · 재학습 ${learning}`}</StdText><View style={{flexDirection:'row',alignItems:'center',gap:4}}><Icon name="time-outline" size={15} color={c.textMuted}/><StdText variant="caption">{`${budget.untilNext}장 더 하면 +5분`}</StdText>{decks.length>1||!progress.total?<InfoTip text={[...(decks.length>1?[(deckId?'선택한 덱의 카드만 나와요.':'활성 덱을 함께 공부해요.')+' 보상 분량은 모든 덱을 합쳐 계산해요.']:[]),...(!progress.total?['완료한 카드 수만큼 보상 분량에 쌓여요. 원하면 추가 학습을 시작할 수 있어요.']:[])]} label="단어 보상 도움말"/>:null}</View></View>
     <StdButton disabled={!ready} label={progress.full?'추가 학습하기':progress.total?started?'이어서 학습하기':'오늘 학습 시작':'더 공부하기'} onPress={()=>nav.navigate('RoutineStudySession',{level:'full',deckId})}/>
     {!deckId&&progress.minimum>0&&day.paid.words===0?<View style={{marginTop:4}}><StdButton kind="text" size="small" label={`오늘은 복습 ${progress.minimum}장만`} onPress={()=>nav.navigate('RoutineStudySession',{level:'min'})}/></View>:null}
    </StdCard>}
   <StdSection title="더 공부하기"/>
   <MenuRowLines.Provider value={stdColors(theme).line}><View testID="study-more-list" style={{borderTopWidth:1,borderColor:stdColors(theme).line,marginTop:-8}}>
    <MenuRow title="일본어 단어 말하기" subtitle="뜻을 보고 일본어 단어를 말해요" icon="mic-outline" onPress={()=>setJapanesePractice('words')}/>
    <MenuRow title="오늘의 일본어 5줄" subtitle="대본을 가리고 처음부터 끝까지 말해요" icon="reader-outline" onPress={()=>setJapanesePractice('recitation')}/>
    {switches.recall?<FeatureBoundary name="recall-home" fallback={null}><RecallHomeLine onOpen={()=>nav.navigate('Recall')}/></FeatureBoundary>:null}
    {switches.commuteRadio?<FeatureBoundary name="commute-radio-home" fallback={null}><CommuteRadioHomeLine onOpen={()=>nav.navigate('CommuteRadio')}/></FeatureBoundary>:null}
    <MenuRow title="오늘의 일본어 시작" subtitle="25분 구성 샘플 · 예문 복습 → 독해 → 새 상황 → 말하기" icon="language-outline" onPress={()=>nav.navigate('JapaneseSample')}/>
    {switches.japaneseQuiz?<FeatureBoundary name="japanese-quiz-row" fallback={null}><MenuRow title={`문장 문제 ${QUIZ_SIZE}개`} subtitle={quizToday(data).answered?`오늘 ${quizToday(data).answered}개 풀었어요 · 우리가 만든 문장`:'우리가 만든 일본어 문장으로 뜻 고르기·빈칸'} icon="reader-outline" onPress={()=>nav.navigate('JapaneseQuiz')}/></FeatureBoundary>:null}
   </View></MenuRowLines.Provider>
   <View testID="study-reward-line" style={{flexDirection:'row',alignItems:'center',gap:8,marginTop:-4}}><View style={{flex:1}}><StdText variant="caption" tone={2}>{`오늘 단어 보상 +${budget.earned}분`+(gradeBonusSeconds(getDay(data,dayKey))?` · 좋음·쉬움 +${gradeBonusSeconds(getDay(data,dayKey))}초`:'')}</StdText></View><StdButton kind="text" size="small" full={false} label={rewardMore?'접기':'자세히'} accessibilityLabel={rewardMore?'단어 보상 자세히 접기':'단어 보상 자세히'} onPress={()=>setRewardMore(v=>!v)}/></View>
   {rewardMore?<View testID="study-reward-details" style={{gap:8,marginTop:-8}}><StdText variant="caption" tone={2}>{`이번 구간 ${budget.pending}/${budget.required}장 · 하루 상한 없음`}</StdText><DeckPaceLines deckIds={deckId?[deckId]:decks.map(d=>d.id)}/></View>:null}
   <FeatureBoundary name="street-word" fallback={null}><StreetWordSearch/></FeatureBoundary>
  </>}</SectionPane>
 </Page>;
 // BL-48 (Diana (나), 주간 점검 W2-3): 학습 탭 안은 집중 칸도 앱 테마다. 집중 테마(검정)는 타이머 전체 화면부터라 탭 막대와 한 화면에 테마가 둘이 되지 않는다.
 // 감싸는 컴포넌트는 늘 같게 둔다. 탭을 바꿔도 Page(상단 안전 영역)를 다시 만들지 않는다. 다시 만들면 첫 프레임에 위 여백이 0이 되어 깜빡인다.
 return <ThemeOverride theme={undefined}>{page}{japanesePractice?<JapanesePractice mode={japanesePractice} onClose={()=>setJapanesePractice(null)}/>:null}</ThemeOverride>;
}
