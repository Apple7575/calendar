import React,{useEffect,useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import {radioCanStart} from '../../lib/commuteRadio';
import {longRadioHomeLine,longRadioPrograms,type LongProgram} from '../../lib/longRadio';
import {longRadioState,stopLongRadio,subscribeLongRadio} from '../../lib/longRadioPlayer';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {RootScreenProps} from '../../navigation/types';
import {useRoutine} from './RoutineProvider';
import {FeatureBoundary} from './FeatureBoundary';
import {MenuRow} from './experience';
import {CardView,Copy,Link,Page} from './ui';
import {ThemeOverride,useTheme} from '../../theme/ThemeContext';
import {podcastTheme} from './podcastTheme';
import {ensureRadioSession,setRadioSessionCanStart} from './radio/radioSession';
import {flushRadioProgress} from './radio/radioProgressStore';
const useLong=()=>useSyncExternalStore(subscribeLongRadio,longRadioState,longRadioState);
const firstProgram=():LongProgram|null=>longRadioPrograms()[0]??null;


/** 학습 홈 한 줄. 프로그램이 없으면 숨는다. 스위치·FeatureBoundary는 부르는 쪽이 감싼다. */
export function LongRadioHomeLine({onOpen}:{onOpen:()=>void}){
 const radio=useLong(),line=longRadioHomeLine(firstProgram());
 if(!line)return null;
 return <MenuRow title={radio.status==='idle'?line:radio.status==='playing'?'듣는 중 · 긴 라디오':'멈춤 · 긴 라디오'} subtitle="이야기를 고르고, 내 속도로 이어 들어요" icon="radio-outline" onPress={onOpen}/>;
}
/** 화면 없이 도는 부분: 스위치가 꺼지거나 공부 타이머가 집중을 시작하면 멈춘다(집중 소리와 겹치지 않게).
 * 듣기 세션(들은 기록·회차 끝·잠자기)도 여기서 켜 두어 긴 라디오 화면을 나가도 돈다. */
export function LongRadioGuard(){
 const {data}=useRoutine(),on=useFeatureSwitches().longRadio,canPlay=radioCanStart(data);
 useEffect(()=>{ensureRadioSession()},[]);
 // 앱이 뒤로 가면(홈 화면·잠금) 들은 자리를 바로 저장한다(2초 모아 쓰기를 기다리다 앱이 꺼질 수 있어서).
 useEffect(()=>{const sub=AppState.addEventListener('change',next=>{if(next==='background'||next==='inactive')void flushRadioProgress()});return()=>sub.remove()},[]);
 useEffect(()=>{setRadioSessionCanStart(canPlay)},[canPlay]);
 useEffect(()=>{if(!on||!canPlay)void stopLongRadio();},[on,canPlay]);
 useEffect(()=>()=>{void stopLongRadio();},[]);
 return null;
}

function RadioContent({onClose}:{onClose:()=>void}){
 const {LongRadioPodcast}=require('./LongRadioPodcast') as typeof import('./LongRadioPodcast');
 return <LongRadioPodcast onClose={onClose}/>;
}
export function LongRadioScreen(props:RootScreenProps<'LongRadio'>){
 const switches=useFeatureSwitches(),close=<Link label="닫기" onPress={()=>props.navigation.goBack()}/>,theme=useTheme(),purple=React.useMemo(()=>podcastTheme(theme),[theme]);
 const rest=<Page title="긴 라디오" right={close}><CardView><Copy>긴 라디오를 잠시 쉬어요. 단어장과 복습 기록은 그대로예요.</Copy></CardView></Page>;
 if(!switches.longRadio)return rest;
 return <ThemeOverride theme={purple}><FeatureBoundary name="long-radio" fallback={rest}><RadioContent onClose={()=>props.navigation.goBack()}/></FeatureBoundary></ThemeOverride>;
}
