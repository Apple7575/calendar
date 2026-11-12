import React,{useMemo} from 'react';
import {useNavigation} from '@react-navigation/native';
import {useOptionalRoutine} from '../routine/RoutineProvider';
import {Copy,Notice,Page} from '../routine/ui';
import {createDailyLookLocal} from '../../lib/dailyLookLocal';
import {DailyLookExperience,type DailyLookRuntime} from './DailyLookExperience';

/** Only Ada's exact-source review can change this activation gate. No native writer is created while pending. */
export const DAILY_LOOK_SOURCE_REVIEW=Object.freeze({state:'approved' as 'pending'|'approved'});
export function DailyLookScreen(){
 const routine=useOptionalRoutine(),navigation=useNavigation();
 const accountId=routine?.ready?routine.accountId:undefined,day=routine?.dayKey;
 const runtime=useMemo<DailyLookRuntime|undefined>(()=>{
   if(DAILY_LOOK_SOURCE_REVIEW.state!=='approved'||!accountId)return undefined;
   const local=createDailyLookLocal();return {...local,owner:local.store.owner(accountId)};
 },[accountId]);
 if(!accountId||!day)return <Page title="오늘의 모습"><Notice>내 기록이 준비되면 촬영할 수 있어요.</Notice></Page>;
 if(!runtime)return <Page title="오늘의 모습"><Notice>사진 저장 안전성을 확인하고 있어요.</Notice><Copy muted>확인이 끝나면 얼굴과 착샷을 한 번에 찍을 수 있어요.</Copy></Page>;
 return <DailyLookExperience key={`${runtime.owner.scope}:${day}`} runtime={runtime} day={day} onClose={()=>navigation.goBack()}/>;
}
