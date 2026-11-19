import React,{useEffect,useRef,useState} from 'react';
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
import {Icon,NavCard,Notice,Page,ProfileButton} from './ui';
import {control,radii,space,type} from '../../theme/tokens';
import {PriorityMissionCard} from './PriorityMissionCard';
import {HomeBookmarkCard} from './HomeBookmarkCard';
import {FeatureBoundary} from './FeatureBoundary';
import {RewardUseToggle} from './RewardUseToggle';
import {usePriorityVisuals} from './PriorityUI';
import {MotionEnter} from './motion';
import {useRefresh} from './useRefresh';
import {firstLookConcept,HOME_METRIC_LABELS} from '../../lib/firstLookCopy';
import {HomeMetricSheet} from './HomeMetricSheet';
import {PersonalBestRow} from './PersonalBestRow';
import type {MetricKind} from './MetricParts';
import {HomeMoreMenu} from './HomeMoreMenu';
import {TodaySchedulePopup,useTodaySchedulePopup} from './TodaySchedulePopup';
import {GATE_ENABLED} from '../../lib/useGate';
import {GoogleLinkNotice} from './GoogleLinkNotice';

export function PriorityHomeScreen(){
 const switches=useFeatureSwitches(),{data,dayKey,ready,error,native,refreshNative,accountId}=useRoutine(),pull=useRefresh(refreshNative),p=usePriorityVisuals(),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 const scroll=useRef<ScrollView>(null),focused=useIsFocused(),stamp=priorityPlan(data,dayKey)?.updatedAt,lastStamp=useRef<string|undefined>(undefined),wasFocused=useRef(false);
 useEffect(()=>{if(focused&&!wasFocused.current&&stamp!==lastStamp.current)scroll.current?.scrollTo({y:0,animated:false});if(focused)lastStamp.current=stamp;wasFocused.current=focused},[focused,stamp]);
 const [sheet,setSheet]=useState<MetricKind>();
 const day=getDay(data,dayKey),words=studyProgress(day),streak=routineStreak(data,dayKey),tomorrow=addDays(dayKey,1),prepared=!!priorityPlan(data,tomorrow);
 // BL-39: 예시 기록 모드에서는 실제 일정(Supabase·구글)을 부르지 않고 예시 일정만 보여 준다.
 const showcase=useShowcase(),civil=todayKey(),schedule=useDayData(civil,!showcase),google=useGoogleEvents(civil.slice(0,7),!showcase),events=showcase?showcaseEvents(civil):eventsOnDate(mergeEvents(schedule.localEvents,google.events),civil);
 const schedulePopup=useTodaySchedulePopup({events,dayKey,accountId,ready,focused});
 const date=new Date(dayKey+'T12:00:00').toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'short'});
 const morning=day.paid.morning>0,evening=eveningSteps(data,dayKey),eveningDone=evening.length>0&&eveningRequiredDone(data,dayKey);
 const entries=[
  {name:'아침 루틴',icon:'sunny-outline' as const,done:morning,status:morning?'완료':day.morning.some(Boolean)?`${day.morning.filter(Boolean).length}/${morningSteps(data,dayKey).length} · 이어하기`:'작게 시작해도 좋아요',onPress:()=>nav.navigate('GuidedRoutine',{slot:'morning'})},
  {name:'단어 학습',icon:'layers-outline' as const,done:words.full,status:words.total?`${words.done}/${words.total}장 · ${words.full?'완료':'학습하기'}`:'단어장과 복습',onPress:()=>nav.navigate('Main',{screen:'Study'})},
  {name:'운동',icon:'barbell-outline' as const,done:day.paid.gym>0,status:day.paid.gym?'완료':'헬스장 또는 집에서',onPress:()=>nav.navigate('RoutineWorkout')},
  {name:'저녁 루틴',icon:'moon-outline' as const,done:eveningDone,status:eveningDone?'완료':'오늘을 정리하는 시간',onPress:()=>nav.navigate('GuidedRoutine',{slot:'evening'})},
 ];
 const finished=entries.filter(e=>e.done).length;
 // 당겨서 새로고침: 스크린타임·시간 사용 상태를 다시 읽기만 한다. 보상·잠금은 바꾸지 않는다(S1-25 ⑨).
 return <Page title="오늘" showHeader={false} scrollRef={scroll} onRefresh={pull.onRefresh} refreshing={pull.refreshing}>
  <OffRulesNotice onOpen={()=>nav.navigate('ExperienceSettings')}/>
  {/* 11/19: 구글 연결(7일)이 하루 안에 끊기거나 끊겼으면 한 줄로 다시 연결을 안내한다. 예시 기록 모드에서는 숨김. */}
  {showcase?null:<GoogleLinkNotice refreshKey={focused} onOpen={()=>nav.navigate('SettingsHub')}/>}
  {/* #FJWDW (11/12): 날짜 줄을 맨 위로, 숫자 셋과 시간 사용 스위치는 한 카드로 묶어 책갈피 카드가 더 위에서 시작한다. */}
  <View style={{gap:space.xs}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text accessibilityRole="header" style={[type.section,{color:p.ink}]}>{date}</Text><View style={{flexDirection:'row',alignItems:'center',gap:space.xxs}}><Pressable accessibilityRole="button" accessibilityLabel={prepared?'내일 계획 확인':'내일 계획 준비'} onPress={()=>nav.navigate('PriorityPlan',{day:tomorrow})} style={{flexDirection:'row',alignItems:'center',gap:space.xxs,minHeight:control.touch,paddingHorizontal:space.xxs}}><Icon name={prepared?'checkmark-circle':'calendar-outline'} size={16} color={prepared?p.success:p.brandInk}/><Text style={[type.caption,{color:prepared?p.success:p.brandInk,fontWeight:'700'}]}>{prepared?'내일 준비 완료':'내일 준비'}</Text></Pressable>
   {/* #THJT7: 오늘 탭에 꺼내 두던 설정 줄은 "…" 하나에 모은다. 가는 화면은 그대로다. */}
   <HomeMoreMenu items={[
    {key:'order',label:'실천 순서 보너스',detail:day.bonus?.order?'+60분 적립':day.orderProgress?.status==='outOfOrder'?'내 순서 확인':`${day.orderProgress?.step??0}/${day.orderProgress?.sequence.length??0} 완료`,icon:'trail-sign-outline',onPress:()=>nav.navigate('HabitOrderSettings')},
    {key:'routine',label:'루틴 설정',icon:'options-outline',onPress:()=>nav.navigate('RoutineSetup')},
    {key:'rules',label:'규칙 켜기·끄기',icon:'toggle-outline',onPress:()=>nav.navigate('ExperienceSettings')},
    {key:'time',label:GATE_ENABLED?'시간 사용·입장 체크 자세히':'시간 사용 자세히',icon:'timer-outline',onPress:()=>nav.navigate('TimeWallet')},
   ]}/><ProfileButton/></View></View>
  <View testID="home-status" style={{borderRadius:radii.card,backgroundColor:p.paper,overflow:'hidden'}}>
  <View testID="home-metrics" style={{flexDirection:'row',alignItems:'stretch',paddingVertical:space.xxs}}>{[
   {kind:'streak' as const,label:HOME_METRIC_LABELS.streak,value:streak.current.toLocaleString('ko-KR'),unit:'일',icon:streak.rescue==='open'?'snow' as const:'flame' as const,color:streak.rescue==='open'?'#3E8FC0':'#DF7436'},
   {kind:'time' as const,label:HOME_METRIC_LABELS.time,value:timeWallet(day,dayKey,native).available.toLocaleString('ko-KR'),unit:'분',icon:'timer-outline' as const,color:p.brandInk},
   {kind:'money' as const,label:HOME_METRIC_LABELS.money,value:moneySummary(data).available.toLocaleString('ko-KR'),unit:'원',icon:'cash-outline' as const,color:p.success},
  ].map((metric,i)=><Pressable key={metric.label} accessibilityRole="button" accessibilityLabel={metric.label+' '+metric.value+metric.unit} accessibilityHint="요약을 열어요" onPress={()=>setSheet(metric.kind)} style={({pressed})=>({flex:1,minWidth:0,minHeight:control.touch,justifyContent:'center',alignItems:'center',paddingHorizontal:space.xxs,borderLeftWidth:i?1:0,borderColor:p.line,backgroundColor:pressed?p.brandSoft:'transparent'})}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,flexWrap:'wrap'}}><Icon name={metric.icon} size={20} color={metric.color}/><Text style={[type.section,{color:p.ink,flexShrink:1,textAlign:'center'}]}>{metric.value}<Text style={[type.caption,{fontWeight:'600'}]}> {metric.unit}</Text></Text></View></Pressable>)}</View>
   {/* 시간 사용 스위치: 한 번 눌러 켜고 끄는 것·안내 문구·확인 창은 그대로(RewardUseToggle toolbar). */}
   <View style={{borderTopWidth:1,borderColor:p.line,paddingHorizontal:space.md}}><RewardUseToggle toolbar/></View>
  </View>
  </View>
  {streak.rescue==='open'?<Notice actionLabel="자세히" onAction={()=>nav.navigate('StreakDetail')}>{`어제 불이 얼었어요. 오늘 2배로 이어져요.\n${rescueProgressLine(rescueNeeds(data,dayKey))}`}</Notice>:null}
  {(()=>{const concept=firstLookConcept(data,dayKey);return concept?<Text testID="home-concept" style={[type.caption,{color:p.muted,paddingHorizontal:space.xxs}]}>{concept}</Text>:null})()}
  <HomeMetricSheet kind={sheet} onClose={()=>setSheet(undefined)} onDetail={kind=>{setSheet(undefined);nav.navigate(kind==='streak'?'StreakDetail':kind==='time'?'TimeWallet':'MoneyWallet')}}/>
  {(()=>{const next=entries.find(e=>!e.done),fallback=next?{label:next.name+' 하기',onPress:next.onPress}:undefined,old=<PriorityMissionCard fallback={fallback}/>;
   // BL-19: 끄기 스위치가 꺼져 있거나 새 카드가 그리다 실패하면 예전 카드를 그대로 보여 준다.
   return switches.nowCard?<FeatureBoundary name="nowCard" fallback={old}><HomeBookmarkCard fallback={fallback} progress={{done:finished,total:entries.length,ready,error}}/></FeatureBoundary>:old})()}
  <View style={{gap:space.sm,paddingTop:space.xs}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:control.touch}}><View style={{flexDirection:'row',alignItems:'baseline',gap:space.xs}}><Text style={[type.section,{color:p.ink}]}>루틴과 학습</Text><Text testID="home-routine-count" style={[type.label,{color:finished?p.brandInk:p.muted}]}>{finished}/{entries.length}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="루틴 설정" onPress={()=>nav.navigate('RoutineSetup')} style={{width:control.touch,height:control.touch,alignItems:'flex-end',justifyContent:'center'}}><Icon name="options-outline" color={p.muted} size={20}/></Pressable></View><View accessibilityRole="progressbar" accessibilityLabel={`오늘 루틴과 학습 ${entries.length}개 중 ${finished}개 완료`} style={{flexDirection:'row',gap:space.xxs}}>{entries.map(e=><View key={e.name} style={{flex:1,height:6,borderRadius:3,backgroundColor:e.done?p.brand:p.line}}/>)}</View>{finished===entries.length?<Notice tone="success">오늘 루틴과 학습을 모두 해냈어요.</Notice>:null}<View style={{flexDirection:'row',flexWrap:'wrap',gap:space.sm}}>{entries.map(e=><Pressable key={e.name} accessibilityRole="button" accessibilityLabel={e.done?`${e.name} 완료 · 다시 보기`:`${e.name} 시작·이어하기`} disabled={!ready} onPress={e.onPress} style={({pressed})=>({flexBasis:'47%',flexGrow:1,minHeight:104,padding:space.md,borderRadius:radii.card,backgroundColor:e.done?p.brandSoft:pressed?p.brandSoft:p.paper,opacity:e.done&&pressed?.8:1,gap:space.xxs})}><MotionEnter key={String(e.done)} celebration={e.done}><Icon name={e.done?'checkmark-circle':e.icon} size={24} color={p.brandInk}/></MotionEnter><Text style={[type.label,{color:p.ink,paddingTop:space.xxs}]}>{e.name}</Text><Text style={[type.caption,{color:e.done?p.brandInk:p.muted,fontWeight:e.done?'700':'500'}]}>{e.status}</Text></Pressable>)}</View><NavCard title="원하는 공부 더 하기" accessibilityLabel="집중 공부로 시간 모으기" icon="book-outline" onPress={()=>nav.navigate('BookStudy')}/></View>
  <View style={{gap:space.xs,paddingTop:space.xs}}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',minHeight:control.touch}}><Text style={[type.section,{color:p.ink}]}>오늘 일정</Text><Pressable accessibilityRole="button" accessibilityLabel="달력 보기" onPress={()=>nav.navigate('Main',{screen:'Records',params:{section:'calendar'}})} style={{minHeight:control.touch,justifyContent:'center'}}><Text style={[type.caption,{color:p.brandInk,fontWeight:'700'}]}>전체 보기</Text></Pressable></View>{events.length?events.slice(0,2).map(e=><Pressable key={e.id} accessibilityRole="button" accessibilityLabel={e.title} onPress={()=>nav.navigate('DayDetail',{date:civil})} style={{flexDirection:'row',gap:space.sm,alignItems:'center',minHeight:control.compact,paddingVertical:space.xs}}><View style={{width:3,height:29,borderRadius:2,backgroundColor:p.brand}}/><Text style={[type.caption,{color:p.muted,minWidth:40}]}>{e.allDay?'종일':formatTime(e.startAt)}</Text><Text numberOfLines={2} style={[type.body,{color:p.ink,flex:1}]}>{e.title}</Text></Pressable>):<Text style={[type.body,{color:p.muted}]}>{schedule.loading?'일정 확인 중…':'정해진 일정이 없어요.'}</Text>}<Pressable accessibilityRole="button" accessibilityLabel="일정 추가" onPress={()=>nav.navigate('EventEdit',{date:civil})} style={{alignSelf:'flex-start',minHeight:control.touch,justifyContent:'center'}}><Text style={[type.label,{color:p.brandInk}]}>+ 일정 추가</Text></Pressable>{google.error?<Notice tone="warning" actionLabel="일정 연결 확인" onAction={()=>nav.navigate('SettingsHub')}>캘린더 일정을 불러오지 못했어요.</Notice>:null}</View>
  {/* #THJT7: '함께 쌓은 기록'(맨 위 연속 숫자)·'돈 보상 지갑'(맨 위 돈 숫자 → 자세히) 줄은 맨 위와 겹쳐서 뺐다. */}
  <View style={{borderRadius:radii.card,backgroundColor:p.paper,paddingHorizontal:space.md}}><FeatureBoundary name="personalBest" fallback={null}><PersonalBestRow/></FeatureBoundary></View>
  {error?<Notice tone="error">{error}</Notice>:null}
  <TodaySchedulePopup visible={schedulePopup.open} events={schedulePopup.pages} onClose={schedulePopup.close}/>
 </Page>;
}

/** BL-25: 규칙을 꺼 둔 것을 잊지 않게 오늘 탭에 한 줄. 모두 켜져 있으면 아무것도 그리지 않는다. */
export function OffRulesNotice({onOpen}:{onOpen:()=>void}){
 const n=offRules(useFeatureSwitches()).length;
 return n?<Notice tone="warning" actionLabel="설정에서 확인" onAction={onOpen}>{`꺼진 규칙 ${n}개 · 그동안 그 규칙의 보상·벌점이 멈춰 있어요.`}</Notice>:null;
}
