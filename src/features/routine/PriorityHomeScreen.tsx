import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {useNavigation,useIsFocused} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {getDay,morningSteps,studyProgress} from '../../lib/routineModel';
import {eveningRequiredDone,eveningSteps} from '../../lib/dailyPlan';
import {routineStreak} from '../../lib/routineActivity';
import {rescueNeeds,rescueProgressLine} from '../../lib/streakRescueView';
import {priorityPlan} from '../../lib/priorityPlan';
import {timeWallet} from '../../lib/timeWallet';
import {moneySummary} from '../../lib/moneyRewards';
import {addDays,formatTime,todayKey} from '../../lib/dateUtils';
import {eventsOnDate,mergeEvents} from '../../lib/eventMerge';
import {useDayData} from '../../hooks/useDayData';
import {useGoogleEvents} from '../../hooks/useGoogleEvents';
import {showcaseEvents,useShowcase} from '../../lib/showcase';
import {useRoutine} from './RoutineProvider';
import {offRules,useFeatureSwitches} from '../../lib/featureSwitches';
import {Icon,Notice,Page} from './ui';
import {ThemeOverride,useTheme} from '../../theme/ThemeContext';
import {featureTheme,stdType,type Feature} from '../../theme/standard';
import {PriorityMissionCard} from './PriorityMissionCard';
import {HomeBookmarkCard} from './HomeBookmarkCard';
import {FeatureBoundary} from './FeatureBoundary';
import {RewardUseToggle} from './RewardUseToggle';
import {useRefresh} from './useRefresh';
import {firstLookConcept,HOME_METRIC_LABELS} from '../../lib/firstLookCopy';
import {HomeMetricSheet} from './HomeMetricSheet';
import {PersonalBestRow} from './PersonalBestRow';
import type {MetricKind} from './MetricParts';
import {HomeMoreMenu} from './HomeMoreMenu';
import {TodaySchedulePopup,useTodaySchedulePopup} from './TodaySchedulePopup';
import {GATE_ENABLED} from '../../lib/useGate';
import {GoogleLinkNotice} from './GoogleLinkNotice';
import {MotionEnter} from './motion';
import {StdButton,StdCard,StdIconButton,StdRow,StdSection,StdText,useStd} from './std';

/**
 * 오늘 탭 (11/19 디자인 기준 A2 + 대표님 수정).
 * 맨 위 한 줄: 연속·시간·돈 값(아이콘+숫자만, 누르면 각 요약 → 자세히)과 오른쪽 끝 시간 사용 스위치.
 * 그 아래 지금 할 일 카드, 루틴과 학습(진행은 "4개 중 3개" 한 곳), 오늘 일정, 개인 최고 기록·내일 준비.
 * 가는 화면·규칙·보상·저장은 바꾸지 않았다. 기능색은 지금 할 일의 기능을 따라 주 버튼과 켜진 스위치에만 쓴다.
 */
export function PriorityHomeScreen(){
 const switches=useFeatureSwitches(),{data,dayKey,ready,error,native,refreshNative,accountId}=useRoutine(),pull=useRefresh(refreshNative),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 const theme=useTheme(),{c}=useStd(),[feature,setFeature]=useState<Feature>('focus'),accentTheme=useMemo(()=>featureTheme(theme,feature),[theme,feature]);
 const scroll=useRef<ScrollView>(null),focused=useIsFocused(),stamp=priorityPlan(data,dayKey)?.updatedAt,lastStamp=useRef<string|undefined>(undefined),wasFocused=useRef(false);
 useEffect(()=>{if(focused&&!wasFocused.current&&stamp!==lastStamp.current)scroll.current?.scrollTo({y:0,animated:false});if(focused)lastStamp.current=stamp;wasFocused.current=focused},[focused,stamp]);
 const [sheet,setSheet]=useState<MetricKind>();
 const day=getDay(data,dayKey),words=studyProgress(day),streak=routineStreak(data,dayKey),tomorrow=addDays(dayKey,1),prepared=!!priorityPlan(data,tomorrow);
 // BL-39: 예시 기록 모드에서는 실제 일정(Supabase·구글)을 부르지 않고 예시 일정만 보여 준다.
 const showcase=useShowcase(),civil=todayKey(),schedule=useDayData(civil,!showcase),google=useGoogleEvents(civil.slice(0,7),!showcase),events=showcase?showcaseEvents(civil):eventsOnDate(mergeEvents(schedule.localEvents,google.events),civil);
 const schedulePopup=useTodaySchedulePopup({events,dayKey,accountId,ready,focused});
 const date=new Date(dayKey+'T12:00:00').toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'long'});
 const morning=day.paid.morning>0,evening=eveningSteps(data,dayKey),eveningDone=evening.length>0&&eveningRequiredDone(data,dayKey);
 const entries=[
  {name:'아침 루틴',icon:'sunny-outline' as const,done:morning,status:morning?'완료':day.morning.some(Boolean)?`${day.morning.filter(Boolean).length}/${morningSteps(data,dayKey).length} · 이어하기`:'작게 시작해도 좋아요',onPress:()=>nav.navigate('GuidedRoutine',{slot:'morning'})},
  {name:'단어 학습',icon:'layers-outline' as const,done:words.full,status:words.total?`${words.done}/${words.total}장 · ${words.full?'완료':'학습하기'}`:'단어장과 복습',onPress:()=>nav.navigate('Main',{screen:'Study'})},
  {name:'운동',icon:'barbell-outline' as const,done:day.paid.gym>0,status:day.paid.gym?'완료':'헬스장 또는 집에서',onPress:()=>nav.navigate('RoutineWorkout')},
  {name:'저녁 루틴',icon:'moon-outline' as const,done:eveningDone,status:eveningDone?'완료':'오늘을 정리하는 시간',onPress:()=>nav.navigate('GuidedRoutine',{slot:'evening'})},
 ];
 const finished=entries.filter(e=>e.done).length;
 const metrics=[
  {kind:'streak' as const,label:HOME_METRIC_LABELS.streak,value:streak.current.toLocaleString('ko-KR'),unit:'일',icon:streak.rescue==='open'?'snow-outline' as const:'flame-outline' as const},
  {kind:'time' as const,label:HOME_METRIC_LABELS.time,value:timeWallet(day,dayKey,native).available.toLocaleString('ko-KR'),unit:'분',icon:'timer-outline' as const},
  {kind:'money' as const,label:HOME_METRIC_LABELS.money,value:moneySummary(data).available.toLocaleString('ko-KR'),unit:'원',icon:'cash-outline' as const},
 ];
 // 대표님 수정(11/19): 세 줄 요약을 한 줄로. 아이콘과 값만, 설명 글 없이. 값을 누르면 예전처럼 요약 창 → 자세히(연속 기록·시간 보관함·돈 지갑).
 const summary=<View testID="home-metrics" style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',columnGap:2}}>{metrics.map(metric=><Pressable key={metric.kind} testID={'home-metric-'+metric.kind} accessibilityRole="button" accessibilityLabel={metric.label+' '+metric.value+metric.unit} accessibilityHint="요약을 열어요" onPress={()=>setSheet(metric.kind)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:5,minHeight:44,paddingHorizontal:8,borderRadius:10,backgroundColor:pressed?c.pressed:'transparent'})}><Icon name={metric.icon} size={18} color={c.text2}/><Text style={[stdType.strong,{color:c.text,fontVariant:['tabular-nums']}]}>{metric.value+metric.unit}</Text></Pressable>)}</View>;
 // 당겨서 새로고침: 스크린타임·시간 사용 상태를 다시 읽기만 한다. 보상·잠금은 바꾸지 않는다(S1-25 ⑨).
 return <Page title="오늘" showHeader={false} scrollRef={scroll} onRefresh={pull.onRefresh} refreshing={pull.refreshing}>
  <OffRulesNotice onOpen={()=>nav.navigate('ExperienceSettings')}/>
  {/* 11/19: 구글 연결(7일)이 하루 안에 끊기거나 끊겼으면 한 줄로 다시 연결을 안내한다. 예시 기록 모드에서는 숨김. */}
  {showcase?null:<GoogleLinkNotice refreshKey={focused} onOpen={()=>nav.navigate('SettingsHub')}/>}
  <View>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><StdText variant="caption" tone={2}>{date}</StdText><View style={{flexDirection:'row',alignItems:'center'}}>
    {/* #THJT7: 오늘 탭에 꺼내 두던 설정 줄은 "…" 하나에 모은다. 가는 화면은 그대로다. */}
    <HomeMoreMenu items={[
     {key:'order',label:'실천 순서 보너스',detail:day.bonus?.order?'+60분 적립':day.orderProgress?.status==='outOfOrder'?'내 순서 확인':`${day.orderProgress?.step??0}/${day.orderProgress?.sequence.length??0} 완료`,icon:'trail-sign-outline',onPress:()=>nav.navigate('HabitOrderSettings')},
     {key:'routine',label:'루틴 설정',icon:'options-outline',onPress:()=>nav.navigate('RoutineSetup')},
     {key:'rules',label:'규칙 켜기·끄기',icon:'toggle-outline',onPress:()=>nav.navigate('ExperienceSettings')},
     {key:'time',label:GATE_ENABLED?'시간 사용·입장 체크 자세히':'시간 사용 자세히',icon:'timer-outline',onPress:()=>nav.navigate('TimeWallet')},
    ]}/><StdIconButton icon="person-circle-outline" size={26} label="프로필·설정" onPress={()=>nav.navigate('SettingsHub')}/></View></View>
   <StdText variant="title" accessibilityRole="header">오늘</StdText>
  </View>
  {/* 시간 사용 스위치: 켜고 끄는 규칙·안내 창·거절 안내는 그대로(RewardUseToggle toolbar). 켜진 색은 지금 할 일의 기능색. */}
  <View testID="home-status" style={{marginTop:-6,marginHorizontal:-8}}><ThemeOverride theme={accentTheme}><RewardUseToggle toolbar leading={summary}/></ThemeOverride></View>
  {streak.rescue==='open'?<Notice actionLabel="자세히" onAction={()=>nav.navigate('StreakDetail')}>{`어제 불이 얼었어요. 오늘 2배로 이어져요.\n${rescueProgressLine(rescueNeeds(data,dayKey))}`}</Notice>:null}
  {(()=>{const concept=firstLookConcept(data,dayKey);return concept?<StdText testID="home-concept" variant="caption" tone={2}>{concept}</StdText>:null})()}
  <HomeMetricSheet kind={sheet} onClose={()=>setSheet(undefined)} onDetail={kind=>{setSheet(undefined);nav.navigate(kind==='streak'?'StreakDetail':kind==='time'?'TimeWallet':'MoneyWallet')}}/>
  <View style={{gap:8}}><StdSection title="지금 할 일"/>
  {(()=>{const next=entries.find(e=>!e.done),fallback=next?{label:next.name+' 하기',onPress:next.onPress}:undefined,old=<PriorityMissionCard fallback={fallback}/>;
   // BL-19: 끄기 스위치가 꺼져 있거나 새 카드가 그리다 실패하면 예전 카드를 그대로 보여 준다.
   return switches.nowCard?<FeatureBoundary name="nowCard" fallback={old}><HomeBookmarkCard fallback={fallback} onFeature={setFeature}/></FeatureBoundary>:old})()}
  </View>
  <View style={{gap:8}}>
   <StdSection title="루틴과 학습" right={<><Text testID="home-routine-count" accessibilityLabel={`오늘 루틴과 학습 ${entries.length}개 중 ${finished}개 완료`} style={[stdType.caption,{color:c.text2}]}>{`${entries.length}개 중 ${finished}개`}</Text><StdIconButton icon="options-outline" size={20} color={c.text3} label="루틴 설정" onPress={()=>nav.navigate('RoutineSetup')}/></>}/>
   <StdCard testID="home-routines">{entries.map((e,i)=><StdRow key={e.name} divider={i>0} iconWrap={node=><MotionEnter key={String(e.done)} celebration={e.done}>{node}</MotionEnter>} icon={e.done?'checkmark-circle':'ellipse-outline'} iconBare iconColor={e.done?c.text:c.text3} title={e.name} muted={e.done} subtitle={e.status} accessibilityLabel={e.done?`${e.name} 완료 · 다시 보기`:`${e.name} 시작·이어하기`} disabled={!ready} onPress={e.onPress}/>)}
    <StdRow divider icon="book-outline" title="원하는 공부 더 하기" subtitle="집중 공부로 시간 모으기" accessibilityLabel="원하는 공부 더 하기 · 집중 공부로 시간 모으기" onPress={()=>nav.navigate('BookStudy')}/>
   </StdCard>
   {finished===entries.length?<Notice tone="success">오늘 루틴과 학습을 모두 해냈어요.</Notice>:null}
  </View>
  <View style={{gap:8}}>
   <StdSection title="오늘 일정" right={<StdButton kind="text" size="small" full={false} icon="add" label="추가" accessibilityLabel="일정 추가" onPress={()=>nav.navigate('EventEdit',{date:civil})}/>}/>
   <StdCard testID="home-events">
    {events.length?events.slice(0,2).map((e,i)=><StdRow key={e.id} divider={i>0} accessibilityLabel={e.title} onPress={()=>nav.navigate('DayDetail',{date:civil})} title={<View style={{flexDirection:'row',alignItems:'center',gap:10}}><Text style={[stdType.caption,{color:c.text3,width:44,fontVariant:['tabular-nums']}]}>{e.allDay?'종일':formatTime(e.startAt)}</Text><Text numberOfLines={2} style={[stdType.body,{color:c.text,flex:1}]}>{e.title}</Text></View>}/>)
     :<StdRow title={<StdText tone={2}>{schedule.loading?'일정 확인 중…':'정해진 일정이 없어요.'}</StdText>}/>}
    <StdRow divider title={<StdText variant="body" tone={2}>전체 보기</StdText>} accessibilityLabel="달력 보기" onPress={()=>nav.navigate('Main',{screen:'Records',params:{section:'calendar'}})}/>
   </StdCard>
   {google.error?<Notice tone="warning" actionLabel="일정 연결 확인" onAction={()=>nav.navigate('SettingsHub')}>캘린더 일정을 불러오지 못했어요.</Notice>:null}
  </View>
  {/* #THJT7: '함께 쌓은 기록'(맨 위 연속 숫자)·'돈 보상 지갑'(맨 위 돈 숫자 → 자세히) 줄은 맨 위와 겹쳐서 뺐다. */}
  <StdCard testID="home-more-rows">
   <StdRow icon={prepared?'checkmark-circle-outline':'calendar-outline'} title="내일 준비" subtitle={prepared?'준비했어요 · 눌러서 확인':'아직 준비하지 않았어요'} accessibilityLabel={prepared?'내일 계획 확인':'내일 계획 준비'} onPress={()=>nav.navigate('PriorityPlan',{day:tomorrow})}/>
   <FeatureBoundary name="personalBest" fallback={null}><PersonalBestRow divider/></FeatureBoundary>
  </StdCard>
  {error?<Notice tone="error">{error}</Notice>:null}
  <TodaySchedulePopup visible={schedulePopup.open} events={schedulePopup.pages} onClose={schedulePopup.close}/>
 </Page>;
}

/** BL-25: 규칙을 꺼 둔 것을 잊지 않게 오늘 탭에 한 줄. 모두 켜져 있으면 아무것도 그리지 않는다. */
export function OffRulesNotice({onOpen}:{onOpen:()=>void}){
 const n=offRules(useFeatureSwitches()).length;
 return n?<Notice tone="warning" actionLabel="설정에서 확인" onAction={onOpen}>{`꺼진 규칙 ${n}개 · 그동안 그 규칙의 보상·벌점이 멈춰 있어요.`}</Notice>:null;
}
