import React,{useMemo} from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {weekDays} from '../../lib/metricWeek';
import {durationLabel} from '../../lib/dailyTimeline';
import {recordsLoadStatus,summarizeRecords,type RecordsIndex} from '../../lib/recordsReadModel';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Link,LoadingState,Notice} from './ui';
import {InfoTip} from './InfoTip';
import {AlbumRecordsCard} from './FriendAlbumScreen';
import {DailyTimelineRow} from './DailyTimeline';
import {RoutineCalendarScreen} from './RecordScreens';
import {RecordsAnnualHeatmap} from './RecordsAnnualHeatmap';
import {FeatureBoundary} from './FeatureBoundary';

export type RecordsPeriod='today'|'week'|'month'|'year'|'all';
export function RecordsPeriodPanel({period,index,onCalendar,onAlbum}:{period:RecordsPeriod;index:RecordsIndex|null;onCalendar:()=>void;onAlbum:()=>void}){
 const {data,dayKey,ready,error}=useRoutine(),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{colors:c,isDark}=useTheme();
 const days=useMemo(()=>weekDays(dayKey),[dayKey]);
 const weekMax=useMemo(()=>Math.max(1,...days.map(day=>day.key>dayKey?0:index?.days.get(day.key)?.responses??0)),[days,dayKey,index]);
 const summary=useMemo(()=>index?summarizeRecords(index,dayKey,period==='today'?dayKey:period==='week'?days[0].key:undefined,period==='today'?dayKey:period==='week'?days[6].key:undefined):null,[index,dayKey,period,days]);
 const state=recordsLoadStatus(ready,error,!!index?.days.size||period==='month'&&Object.keys(data.days).length>0);
 if(state==='loading')return <LoadingState label="기록을 불러오고 있어요."/>;
 if(state==='error')return <CardView><Notice tone="error">기록을 확인하지 못했어요. 비어 있는 기록으로 표시하지 않았어요.</Notice><Action secondary label="연결과 저장 상태 확인" onPress={()=>nav.navigate('SettingsHub')}/></CardView>;
 if(period==='month')return <View style={{gap:space.sm}}>{error?<Notice tone="warning">최근 확인 중 문제가 있었어요. 불러온 기록은 유지했어요.</Notice>:null}<FeatureBoundary name="album-card" fallback={null}><AlbumRecordsCard/></FeatureBoundary><DailyTimelineRow/><RoutineCalendarScreen embedded/></View>;
 if(!index||!summary)return null;
 const word=isDark?'#BFB1F2':'#6950A3',focus=isDark?'#96C9E9':'#326B94',writing=isDark?'#E5C08F':'#8A641F';
 return <View style={{gap:space.md}}>
  {error?<Notice tone="warning">최근 확인 중 문제가 있었어요. 이미 불러온 기록을 보여 드려요.</Notice>:null}
  {index.invalidDateCount?<Notice tone="warning">일부 기록의 날짜를 확인하지 못했어요. 확인된 날짜의 기록만 보여 드려요.</Notice>:null}
  {period==='year'?<RecordsAnnualHeatmap index={index} dayKey={dayKey} onOpenDay={date=>nav.navigate('DayDetail',{date})} onStartStudy={()=>nav.navigate('Main',{screen:'Study'})}/>:<>
   <CardView>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:space.xs}}><View style={{flex:1}}><Copy variant="section">{period==='today'?`오늘 · ${dayKey}`:period==='week'?'이번 주 · 월요일부터 일요일':'전체 기록'}</Copy></View><InfoTip label="기록 합계 도움말" text={[...(period==='today'?['하루는 현지 시각 새벽 4시에 바뀌어요.']:[]),'단어 응답 시간과 집중 시간은 별도 기록이에요.','보상으로 받은 사용 시간과는 달라요.']}/></View>
    {period==='week'?<Copy variant="caption" muted>{days[0].key} – {days[6].key}</Copy>:null}
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:space.md}}>
     <View style={{flexBasis:'45%',flexGrow:1}}><Copy variant="caption" muted>{summary.unknownResponseDays?'확인된 학습 응답':'학습 응답'}</Copy><Copy variant="heading" style={{color:word}}>{summary.responses.toLocaleString()}회</Copy></View>
     <View style={{flexBasis:'45%',flexGrow:1}}><Copy variant="caption" muted>{summary.unknownWordTimeDays?'확인된 단어 응답 시간':'단어 응답 시간'}</Copy><Copy variant="heading" style={{color:word}}>{durationLabel(summary.wordSeconds)}</Copy></View>
     <View style={{flexBasis:'45%',flexGrow:1}}><Copy variant="caption" muted>종료된 집중 시간</Copy><Copy variant="heading" style={{color:focus}}>{durationLabel(summary.focusSeconds)}</Copy></View>
     <View style={{flexBasis:'45%',flexGrow:1}}><Copy variant="caption" muted>저장된 필기</Copy><Copy variant="heading" style={{color:writing}}>{summary.writingUnits.toLocaleString()}자</Copy></View>
    </View>
    {summary.unknownResponseDays?<Copy variant="caption" muted>횟수가 남아 있지 않은 과거 기록 {summary.unknownResponseDays}일은 응답 합계에서 제외했어요.</Copy>:null}
    {summary.unknownWordTimeDays?<Copy variant="caption" muted>응답 시간이 남아 있지 않은 {summary.unknownWordTimeDays}일은 시간 합계에서 제외했어요.</Copy>:null}
   </CardView>
   {period==='week'?<CardView><Copy variant="label">요일별 단어 응답</Copy><View accessible accessibilityLabel={days.map(d=>`${d.label}요일 ${d.key>dayKey?'아직 오지 않은 날':index.days.get(d.key)?.responses===null?'횟수 미확인':(index.days.get(d.key)?.responses??0)+'회'}`).join(', ')} style={{flexDirection:'row',gap:8,alignItems:'flex-end',height:100}}>{days.map(d=>{
    const unknown=index.days.get(d.key)?.responses===null,value=d.key>dayKey?0:index.days.get(d.key)?.responses??0;
    return <View key={d.key} style={{flex:1,alignItems:'center',gap:6}}><View style={{height:Math.max(3,value/weekMax*62),width:'60%',backgroundColor:unknown?'transparent':d.key>dayKey?c.border:word,borderWidth:unknown?1:0,borderStyle:unknown?'dashed':'solid',borderColor:c.textMuted,borderRadius:4}}/><Copy variant="caption" muted>{d.label}</Copy></View>;
   })}</View></CardView>:null}
   {!summary.responses&&!summary.wordSeconds&&!summary.focusSessions&&!summary.writingPages&&!summary.unknownResponseDays&&!summary.unknownWordTimeDays?<CardView><Copy variant="label">{period==='today'?'오늘 남긴 학습 기록이 아직 없어요.':'이 기간에 남은 학습 기록이 아직 없어요.'}</Copy><Copy muted>한 장부터 가볍게 시작해 봐요.</Copy><Action label="단어 학습 열기" onPress={()=>nav.navigate('Main',{screen:'Study'})}/></CardView>:null}
  </>}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:space.sm}}><Link label="월 달력" onPress={onCalendar}/><Link label="오늘 하루 기록" onPress={()=>nav.navigate('DayDetail',{date:dayKey})}/><Link label="친구 앨범" onPress={onAlbum}/></View>
  {period==='week'?<View style={{gap:space.xs}}><Action secondary label="이번 주 돌아보기" onPress={()=>nav.navigate('WeekCheck')}/><Link muted label="기존 최근 7일 요약 보기" onPress={()=>nav.navigate('RoutineHistory')}/></View>:null}
 </View>;
}
