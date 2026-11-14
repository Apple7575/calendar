import React,{useCallback,useRef,useState} from 'react';
import {View} from 'react-native';
import {useFocusEffect,useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {loadToday,loadUnseenSummary} from '../../lib/videos/videoApi';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from '../routine/RoutineProvider';
import {NavCard} from '../routine/ui';
import {formatMinutes,remainingSeconds} from './VideoRow';
import {YOUTUBE_SCOPE_ERROR} from '../../../supabase/functions/_shared/videoCuration';

type Nav=NativeStackNavigationProp<RootStackParamList>;
export const NOT_MADE='오늘 목록을 아직 못 만들었어요';
export const NEEDS_YOUTUBE='유튜브 연결이 필요해요';
/** 실행이 유튜브 권한 없음(videos.list 403)으로 실패했는지. */
export const needsYoutube=(run:{status:string;error:string|null}|null|undefined)=>run?.status==='failed'&&run.error===YOUTUBE_SCOPE_ERROR;

/** 배움 탭 맨 위 카드: 오늘의 영상 요약 한 줄. 안 본 결산이 있으면 작은 점. */
export function TodayVideosCard(){
 const nav=useNavigation<Nav>(),{colors:c}=useTheme(),{dayKey}=useRoutine();
 const [line,setLine]=useState('오늘의 영상 불러오는 중…'),[dot,setDot]=useState(false),[scope,setScope]=useState(false),live=useRef(true);
 useFocusEffect(useCallback(()=>{
  live.current=true;
  loadToday(dayKey).then(t=>{
   if(!live.current)return;
   const n=t.normal.length;
   setScope(false);
   if(n||t.shorts.length){
    const min=t.normal.reduce((s,v)=>s+remainingSeconds(v),0)/60,done=t.normal.filter(v=>v.status==='done').length;
    setLine(`오늘의 영상 ${n}개 · 약 ${formatMinutes(min)} · ${done}개 봤어요`);
   }else if(needsYoutube(t.run)){setScope(true);setLine(NEEDS_YOUTUBE);}
   else setLine(t.run?.status==='done'?'오늘은 새 영상이 없어요':NOT_MADE);
  }).catch(()=>{if(live.current)setLine(NOT_MADE);});
  loadUnseenSummary().then(s=>{if(live.current)setDot(!!s);}).catch(()=>{});
  return ()=>{live.current=false;};
 },[dayKey]));
 return <NavCard icon="play-circle-outline" title={line} accessibilityLabel={dot?`${line}, 안 본 결산 있어요`:line} onPress={()=>scope?nav.navigate('TodayVideos',{tab:'settings'}):nav.navigate('TodayVideos')}
  right={dot?<View testID="videos-unseen-dot" style={{width:8,height:8,borderRadius:4,backgroundColor:c.primary}}/>:undefined}/>;
}
