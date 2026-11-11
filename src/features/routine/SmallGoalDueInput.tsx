import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import {useWindowDimensions,View} from 'react-native';
import {parseDateKey,toDateKey} from '../../lib/dateUtils';
import {dueParts} from '../../lib/smallGoals';
import {space} from '../../theme/tokens';
import {Copy} from './ui';

export type SmallGoalDueInputProps={date:string;clock:string;today:string;onDate:(value:string)=>void;onClock:(value:string)=>void};

/** 날짜와 시각을 나란히 고른다. 큰 글자에서는 세로로 쌓는다. */
export function SmallGoalDueInput({date,clock,today,onDate,onClock}:SmallGoalDueInputProps){
 const {width,fontScale}=useWindowDimensions(),day=parseDateKey(date),[h,m]=clock.split(':').map(Number),at=new Date(day.getFullYear(),day.getMonth(),day.getDate(),h,m);
 return <View style={{gap:space.xs}}>
  <Copy variant="caption" weight="700" muted>마감</Copy>
  <View style={{flexDirection:fontScale>1.3||width<430?'column':'row',flexWrap:'wrap',alignItems:'flex-start',gap:space.xs}}>
   <DateTimePicker accessibilityLabel="마감 날짜" value={day} minimumDate={parseDateKey(today)} mode="date" display="compact" locale="ko-KR" onChange={(_,value)=>{if(value)onDate(toDateKey(value));}}/>
   <DateTimePicker accessibilityLabel="마감 시각" value={at} mode="time" display="compact" locale="ko-KR" onChange={(_,value)=>{if(value)onClock(dueParts(value.getTime()).clock);}}/>
  </View>
 </View>;
}
