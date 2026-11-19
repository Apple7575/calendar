import AsyncStorage from '@react-native-async-storage/async-storage';
import React,{useEffect,useMemo} from 'react';
import {Text,View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {durationLabel} from '../../lib/dailyTimeline';
import {weekStartOf} from '../../lib/dateUtils';
import {personalBestLine,personalBests} from '../../lib/personalBests';
import {useShowcase} from '../../lib/showcase';
import {control,space,type} from '../../theme/tokens';
import {celebrate} from './Celebration';
import {usePriorityVisuals} from './PriorityUI';
import {useRoutine} from './RoutineProvider';
import {Icon} from './ui';

/** 표시용 키. 축하를 그 주에 이미 보여 줬는지만 적는다(기록·백업에 들어가지 않는다). */
const SEEN_KEY='celebration.personalBest.v1';

/** BL-87 (아이디어 #68, Diana design/personal-best): 오늘 탭 목록 카드의 맨 위 줄. 누르는 곳이 아니다. */
/** divider(11/19): 오늘 홈 아래 카드 안의 둘째 줄. 위에 가는 선, 좌우 16 여백. */
export function PersonalBestRow({divider=false}:{divider?:boolean}={}){
 const {data,dayKey,now}=useRoutine(),p=usePriorityVisuals(),focused=useIsFocused(),showcase=useShowcase();
 // dailyTimeline을 여러 번 부르므로 렌더마다 돌지 않게 기록이 바뀔 때만 계산한다(Felix·Kai 리뷰).
 const study=useMemo(()=>personalBests(data,now.getTime()).study,[data,dayKey]);// eslint-disable-line react-hooks/exhaustive-deps
 const line=personalBestLine(study),beaten=!!line?.beaten,running=!!data.bookTimer?.running,week=weekStartOf(dayKey),minutes=study.thisWeek;
 useEffect(()=>{
  if(!beaten||!focused||running||showcase)return;
  let live=true;
  void AsyncStorage.getItem(SEEN_KEY).then(async seen=>{
   if(!live||seen===week)return;
   await AsyncStorage.setItem(SEEN_KEY,week);
   celebrate({kind:'personalBest',note:`이번 주 ${durationLabel(minutes*60)} 공부했어요`});
  }).catch(()=>{});
  return()=>{live=false};
  // 그 주 처음 넘었을 때 한 번: 분이 늘어도 다시 부르지 않는다.
 },[beaten,focused,running,showcase,week]);// eslint-disable-line react-hooks/exhaustive-deps
 if(!line)return null;
 return <View testID="home-personal-best" accessible accessibilityLabel={line.spoken} style={{flexDirection:'row',alignItems:'center',gap:space.sm,minHeight:control.large,...(divider?{borderTopWidth:1,borderColor:p.line,paddingHorizontal:16}:null)}}>
  {divider?<View style={{width:36,height:36,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:p.mutedSurface}}><Icon name="ribbon-outline" color={p.ink} size={19}/></View>:<Icon name="ribbon-outline" color={p.muted} size={21}/>}
  <Text style={[type.label,{flex:1,color:p.ink}]}>{line.left}</Text>
  <Text style={[type.caption,{color:beaten?p.brandInk:p.muted}]}>{line.right}</Text>
 </View>;
}
