import React,{useMemo} from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {durationLabel} from '../../lib/dailyTimeline';
import {routineActivities,activityStatusLabel} from '../../lib/routineActivity';
import {recordsLoadStatus,summarizeRecords,validRecordDate,type RecordsIndex} from '../../lib/recordsReadModel';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Icon,LoadingState,Notice} from './ui';
import {InfoTip} from './InfoTip';

export type RecordsActivity='words'|'focus'|'routine'|'writing'|'priority';
export const RECORDS_ACTIVITIES:{id:RecordsActivity;label:string}[]=[{id:'words',label:'단어'},{id:'focus',label:'집중'},{id:'routine',label:'루틴'},{id:'writing',label:'필기'},{id:'priority',label:'중요한 일'}];
export const recordsActivityColors=(primary:string,isDark:boolean)=>({words:isDark?'#BFB1F2':'#6950A3',focus:isDark?'#96C9E9':'#326B94',routine:primary,writing:isDark?'#E5C08F':'#8A641F',priority:isDark?'#D9B7CE':'#805574'});
/** 패널마다 ⓘ 하나에 모은 계산 기준(예전에는 카드 아래 회색 각주였음). 날짜 수 같은 실제 숫자 줄은 화면에 남긴다. */
const RADIO_NOTE='라디오는 날짜별 실제 청취 시간을 아직 기록하지 않아요. 재생 위치를 청취 시간으로 바꾸어 표시하지 않아요.';
const RECORDS_TIPS:Partial<Record<RecordsActivity,string[]>>={
 words:['같은 카드를 다시 답하면 횟수마다 세요. 어휘력 점수로 환산하지 않아요.'],
 focus:['한 줄 기록이 없는 세션도 포함해요.','보상으로 받은 사용 시간과는 별도예요. 현재 진행 중인 타이머는 이 누적에 넣지 않아요.'],
 routine:['간단하게 완료한 최소 목표도 기존 실천 기준 그대로 보여 줘요.'],
 writing:['촬영한 기록의 날짜 기준이에요.'],
};
export function RecordsActivityPanel({activity,index,onCalendar}:{activity:RecordsActivity;index:RecordsIndex;onCalendar:()=>void}){
 const {data,dayKey,ready,error}=useRoutine(),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{colors:c,isDark}=useTheme();
 const totals=useMemo(()=>summarizeRecords(index,dayKey),[index,dayKey]);
 const routines=useMemo(()=>activity==='routine'?routineActivities(data,dayKey):[],[activity,data,dayKey]);
 const priorities=useMemo(()=>activity==='priority'?Object.entries(data.priorityDays??{}).filter(([key])=>validRecordDate(key)&&key<=dayKey).map(([,value])=>value):[],[activity,data,dayKey]);
 const state=recordsLoadStatus(ready,error,index.days.size>0);
 if(state==='loading')return <LoadingState label="활동 기록을 불러오고 있어요."/>;
 if(state==='error')return <CardView><Notice tone="error">활동 기록을 확인하지 못했어요.</Notice><Action secondary label="연결과 저장 상태 확인" onPress={()=>nav.navigate('SettingsHub')}/></CardView>;
 const palette=recordsActivityColors(c.primary,isDark);
 const color=palette[activity],icons={words:'book-outline',focus:'timer-outline',routine:'checkmark-circle-outline',writing:'pencil-outline',priority:'flag-outline'} as const;
 return <View style={{gap:space.md}}>
  {error?<Notice tone="warning">최근 확인 중 문제가 있었어요. 불러온 기록을 유지했어요.</Notice>:null}
  <View style={{flexDirection:'row',alignItems:'center',gap:space.xs}}><Icon name={icons[activity]} color={color} size={22}/><Copy variant="section">{RECORDS_ACTIVITIES.find(a=>a.id===activity)!.label} 기록</Copy><InfoTip text={[...(RECORDS_TIPS[activity]??[]),RADIO_NOTE]} label={`${RECORDS_ACTIVITIES.find(a=>a.id===activity)!.label} 기록 도움말`} style={{marginLeft:-space.xs}}/></View>
  {activity==='words'?<><CardView><Copy variant="caption" muted>기록된 학습 응답</Copy><Copy variant="heading" style={{color}}>{totals.responses.toLocaleString()}회</Copy><Copy muted>응답한 날 {totals.responseDays}일 · 확인된 단어 응답 시간 {durationLabel(totals.wordSeconds)}</Copy>{totals.unknownResponseDays?<Copy variant="caption" muted>횟수가 남아 있지 않은 과거 기록 {totals.unknownResponseDays}일은 합계에서 제외했어요.</Copy>:null}{totals.unknownWordTimeDays?<Copy variant="caption" muted>응답 시간이 남아 있지 않은 {totals.unknownWordTimeDays}일은 시간 합계에서 제외했어요.</Copy>:null}</CardView><Action secondary label="단어 응답 이력 자세히 보기" onPress={()=>nav.navigate('StudyHistory')}/>{!totals.responses?<Action label="단어 학습 열기" onPress={()=>nav.navigate('Main',{screen:'Study'})}/>:null}</>:null}
  {activity==='focus'?<><CardView><Copy variant="caption" muted>종료된 집중 시간</Copy><Copy variant="heading" style={{color}}>{durationLabel(totals.focusSeconds)}</Copy><Copy muted>{totals.focusSessions}세션</Copy></CardView><CardView><Copy variant="label">한 줄 기록을 남긴 집중</Copy><Action secondary label="집중 메모 자세히 보기" onPress={()=>nav.navigate('StudyLog',{tab:'focus'})}/></CardView></>:null}
  {activity==='routine'?<><CardView><Copy variant="label">오늘의 루틴 · {dayKey}</Copy>{routines.map(r=><View key={r.id} style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:space.xs}}><Copy>{r.title}</Copy><Copy muted>{activityStatusLabel[r.status]}</Copy></View>)}</CardView><Action secondary label="달력에서 루틴 기록 보기" onPress={onCalendar}/></>:null}
  {activity==='writing'?<><CardView><Copy variant="caption" muted>저장된 필기</Copy><Copy variant="heading" style={{color}}>{totals.writingUnits.toLocaleString()}자</Copy><Copy muted>{totals.writingPages}장</Copy></CardView><Action secondary label="필기 기록 자세히 보기" onPress={()=>nav.navigate('StudyLog',{tab:'writing'})}/></>:null}
  {activity==='priority'?<><CardView><Copy variant="caption" muted>첫 번째 중요한 일을 마친 날</Copy><Copy variant="heading" style={{color}}>{priorities.filter(p=>p.tasks[0]?.completedAt).length}일</Copy><Copy muted>계획이 남은 {priorities.length}일 중에서 세었어요.</Copy></CardView>{priorities.length?<Action secondary label="중요한 일 자세히 보기" onPress={()=>nav.navigate('StudyLog',{tab:'priority'})}/>:<Action secondary label="오늘 계획 보기" onPress={()=>nav.navigate('PriorityPlan')}/>}</>:null}
 </View>;
}
