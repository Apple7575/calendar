import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import {View} from 'react-native';
import {parseDateKey,toDateKey} from '../../lib/dateUtils';
import {colorRoles} from '../../theme/roles';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {Action,Copy,Link,u} from './ui';

export type DeckDateInputProps={value:string;today:string;onChange:(value:string)=>void;error?:string};

/** Deck finish date (S2-02). Days before today cannot be picked; an error shows in danger under the picker. */
export function DeckDateInput({value,today,onChange,error}:DeckDateInputProps){
 const role=colorRoles(useTheme());
 return <View style={{gap:space.xs}}>
  {value
   ?<View style={[u.between,error?{borderWidth:1.5,borderColor:role.danger.ink,borderRadius:14,padding:4}:null]}><DateTimePicker accessibilityLabel="끝낼 날짜" value={parseDateKey(value)} minimumDate={parseDateKey(today)} mode="date" locale="ko-KR" onChange={(_,date)=>{if(date)onChange(toDateKey(date))}}/><Link muted label="날짜 빼기" onPress={()=>onChange('')}/></View>
   :<Action secondary compact label="날짜 정하기" accessibilityLabel="끝낼 날짜 정하기" onPress={()=>onChange(today)}/>}
  {error?<Copy variant="caption" style={{color:role.danger.ink}}>{error}</Copy>:null}
 </View>;
}
