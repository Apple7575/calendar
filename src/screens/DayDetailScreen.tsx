import React from 'react';
import {View} from 'react-native';
import {DayOverview} from '../components/DayOverview';
import {RootScreenProps} from '../navigation/types';
import {useRoutine} from '../features/routine/RoutineProvider';
import {routineActivities,activityStatusLabel} from '../lib/routineActivity';
import {formatKoreanDate} from '../lib/dateUtils';
import {Copy,Link,Page,u} from '../features/routine/ui';
import {useTheme} from '../theme/ThemeContext';
export function DayDetailScreen({route,navigation}:RootScreenProps<'DayDetail'>){
 const {date}=route.params,{data}=useRoutine(),{colors:c}=useTheme();
 return <Page title={formatKoreanDate(date)} scrollable={false} right={<Link label="일기 보기" onPress={()=>navigation.navigate('DiaryDetail',{date})}/>}>
  {routineActivities(data,date).some(a=>a.status!=='none')?<View style={{padding:12,borderRadius:16,backgroundColor:c.successSoft,marginBottom:10,flexDirection:'row',flexWrap:'wrap',gap:7}}>{routineActivities(data,date).filter(a=>a.status!=='none').map(a=><Copy key={a.id} size={12}>{a.status==='full'?'✓':a.status==='min'?'◐':'·'} {a.title} · {activityStatusLabel[a.status]}</Copy>)}</View>:null}
  <View style={{flex:1}}><DayOverview dateKey={date} onEditEvent={eventId=>navigation.navigate('EventEdit',{date,eventId})} onEditDiary={()=>navigation.navigate('DiaryEdit',{date})} onGoSettings={()=>navigation.navigate('SettingsHub')} onOpenPhotos={(photos,index)=>navigation.navigate('PhotoViewer',{photos,index})} onManageRoutines={()=>navigation.navigate('Routines')}/></View>
 </Page>;
}
