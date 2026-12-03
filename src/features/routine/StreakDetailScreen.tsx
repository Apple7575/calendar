// 홈 '연속 실천' 숫자의 자세히 화면(BL-20, 결정 #14). 기록 탭의 RoutineHistory(나의 기록)는 그대로 두고 홈용으로 따로 만든다.
import React from 'react';
import {View} from 'react-native';
import {RootScreenProps} from '../../navigation/types';
import {getDay} from '../../lib/routineModel';
import {activityDays,isActivityComplete,routineActivities,routineStreak} from '../../lib/routineActivity';
import {streakWeek,timeWeek} from '../../lib/metricWeek';
import {addDays} from '../../lib/dateUtils';
import {computeStreak,type StreakRescue} from '../../lib/streaks';
import {rescueNeeds} from '../../lib/streakRescueView';
import {useRoutine} from './RoutineProvider';
import {CardView,Copy,Page,u} from './ui';
import {MenuRow} from './experience';
import {MetricHero,WeekDots} from './MetricParts';

export function streakSummary(data:Parameters<typeof routineStreak>[0],dayKey:string){
 const streak=routineStreak(data,dayKey),week=streakWeek(data,dayKey),past=week.filter(d=>!d.future);
 const completed=activityDays(data).filter(key=>key<=dayKey).map(key=>({key,activities:routineActivities(data,key).filter(isActivityComplete)}));
 const individual=[{id:'morning',label:'아침 루틴'},{id:'evening',label:'저녁 루틴'},{id:'book',label:'집중 공부'}].map(({id,label})=>({
  id,label,days:computeStreak(completed.filter(day=>day.activities.some(activity=>activity.id===id)).map(day=>day.key),dayKey),
 }));
 return {
  streak,week,individual,
  totalDays:streak.completedDays.length,
  studyMinutes:Math.round(past.reduce((n,d)=>n+getDay(data,d.key).studySeconds,0)/60),
  earnedMinutes:timeWeek(data,dayKey).reduce((n,d)=>n+d.value,0),
  responses:Array.from({length:7},(_,i)=>getDay(data,addDays(dayKey,i-6)).responses).reduce((a,b)=>a+b,0),
 };
}
/** 숫자 아래 한 줄. 오늘 실천 여부와, 어제 빠졌으면 2배로 이어지는 숫자를 알려 준다. */
export const streakLine=(s:{todayDone:boolean;rescue:StreakRescue;current:number})=>s.rescue==='open'?`어제 불이 얼었어요. 오늘 2배를 끝내면 ${s.current+2}일이 돼요`:s.rescue==='done'?'얼음을 깼어요. 어제도 오늘도 이어졌어요':s.todayDone?'오늘도 실천했어요':'오늘은 아직 실천 전이에요';

export function StreakDetailScreen({navigation}:RootScreenProps<'StreakDetail'>){
 const {data,dayKey}=useRoutine(),s=streakSummary(data,dayKey);
 const row=(label:string,value:string)=><View style={u.between}><Copy muted>{label}</Copy><Copy weight="800">{value}</Copy></View>;
 return <Page title="연속 실천">
  <MetricHero kind="streak" value={s.streak.current}><Copy muted size={13}>{streakLine(s.streak)}</Copy></MetricHero>
  <WeekDots days={s.week}/>
  <CardView style={{gap:6}}>
   <Copy weight="800">루틴별 연속 실천</Copy>
   {s.individual.map(({id,label,days})=><React.Fragment key={id}>{row(label,`${days}일`)}</React.Fragment>)}
  </CardView>
  {s.streak.rescue==='open'?<CardView style={{gap:6}}>
   <Copy weight="800">오늘 2배로 잇기</Copy>
   {rescueNeeds(data,dayKey).map(n=><View key={n.id} style={u.between}><Copy muted>{n.label}</Copy><Copy weight="800">{n.met?'끝':n.id==='morning'?'아직':`${n.done}/${n.target}`}</Copy></View>)}
  </CardView>:null}
  <CardView style={{gap:6}}>
   <Copy weight="800">숫자로 보기</Copy>
   {row('누적 실천일',`${s.totalDays}일`)}
   {row('이번 주 학습 시간',`${s.studyMinutes}분`)}
   {row('이번 주 적립 시간',`${s.earnedMinutes}분`)}
   {row('최근 7일 학습 응답',`${s.responses}회`)}
  </CardView>
  <CardView style={{paddingVertical:0}}>
   <MenuRow icon="calendar-outline" title="기록 탭 달력에서 보기" subtitle="날마다 한 일" onPress={()=>navigation.navigate('Main',{screen:'Records',params:{section:'calendar'}})}/>
   <MenuRow icon="trail-sign-outline" title="실천 순서 보너스" subtitle="내 순서 확인" onPress={()=>navigation.navigate('HabitOrderSettings')}/>
  </CardView>
 </Page>;
}
