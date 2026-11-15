import React from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {speakingRecords,speakingToday,unsettledSpeaking} from '../../lib/speaking';
import {questionList} from '../../lib/speakingArchive';
import {ensureSpeakingArchiveMigrated,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {RootStackParamList} from '../../navigation/types';
import {space} from '../../theme/tokens';
import {useRoutine} from './RoutineProvider';
import {Copy,Progress} from './ui';
import {MenuRow} from './experience';

/** How far today's characters are toward the next +5 minutes. Shared by the home and the session. */
export function SpeakingProgress({data,dayKey,saying=0}:{data:Parameters<typeof speakingToday>[0];dayKey:string;saying?:number}){
 const next=speakingToday(data,dayKey,saying),done=next.required-next.moreChars;
 return <View style={{gap:space.xs}}>
  <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'baseline',gap:space.sm}}>
   <Copy variant="label">{next.moreChars.toLocaleString('ko-KR')+'자 더 말하면 +5분'}</Copy>
   <Copy variant="caption" muted style={{fontVariant:['tabular-nums']}}>{done.toLocaleString('ko-KR')+' / '+next.required.toLocaleString('ko-KR')}</Copy>
  </View>
  <Progress value={next.required?done/next.required:0} label={'다음 +5분까지 '+next.moreChars+'자 남음'}/>
 </View>;
}


/** 공부 탭의 말하기 칸: "말하기 ›" 한 줄. 누르면 말하기 첫 화면(전체 페이지)으로. 첫날 안내는 그 화면 맨 위에 있다. */
export function SpeakingHome(){
 const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{data,dayKey,ready}=useRoutine();
 // The old records move into the archive once, as soon as the routine data is ready (before any session writes).
 React.useEffect(()=>{if(ready)void ensureSpeakingArchiveMigrated(speakingRecords(data))},[ready]);
 const {archive}=useSpeakingArchive(),agreed=!!data.speakingConsentAt,today=speakingToday(data,dayKey),open=unsettledSpeaking(data);
 const due=agreed?questionList(archive,dayKey).due.length:0;
 const sub=!agreed?'시작 전에 안내를 확인해 주세요':open?'마치지 않은 말하기가 있어요':due?'오늘 다시 답할 질문 '+due+'개':'오늘 '+today.minutes+'분 · '+today.won.toLocaleString('ko-KR')+'원 받았어요';
 return <MenuRow title="말하기" subtitle={sub} icon="mic-outline" onPress={()=>nav.navigate('SpeakingHome')}/>;
}
