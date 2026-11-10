import React from 'react';
import {View} from 'react-native';
import {space} from '../../theme/tokens';
import type {SmallGoalDueInputProps} from './SmallGoalDueInput';
import {Field} from './ui';

/** 웹 미리보기에는 네이티브 선택기가 없어 글자로 입력한다. 형식은 저장할 때 검증한다. */
export function SmallGoalDueInput({date,clock,onDate,onClock}:SmallGoalDueInputProps){
 return <View style={{flexDirection:'row',gap:space.xs}}>
  <View style={{flex:1}}><Field label="마감 날짜" value={date} onChangeText={onDate} placeholder="2026-12-06" maxLength={10}/></View>
  <View style={{flex:1}}><Field label="마감 시각" value={clock} onChangeText={onClock} placeholder="18:00" maxLength={5}/></View>
 </View>;
}
