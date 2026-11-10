import React, {ReactNode, useCallback, useRef, useState} from 'react';
import {routineDay, RoutineData} from '../../lib/routineModel';
import {showcaseData} from '../../lib/showcase';
import {undoStudyAnswer} from '../../lib/studyHistory';
import {RoutineContext, RoutineValue} from './RoutineProvider';

const NO_BACKUP='예시 기록 모드에서는 백업하지 않아요.';
const noop=async()=>{};

/**
 * BL-39 예시 기록 모드의 기록 창구. RoutineProvider와 같은 모양이지만 메모리에만 있다.
 * - 기기 저장(AsyncStorage)을 읽지도 쓰지도 않는다. 화면에서 바꾼 것은 끄면 사라진다.
 * - native=null: 스크린타임 보상·잠금·집중 창·알람·위젯·앱 아이콘 동기화를 하지 않는다(RoutineProvider의 그 효과들이 여기에는 없다).
 * - 백업 업로드·복구, 덱 받기, 정산 저장도 없다.
 */
export function ShowcaseRoutineProvider({children,now:fixedNow}:{children:ReactNode;now?:Date}){
 const [now]=useState(()=>fixedNow??new Date());
 const dayKey=routineDay(now);
 const [data,setData]=useState<RoutineData>(()=>showcaseData(now));
 const current=useRef(data);current.current=data;
 const update=useCallback(async(fn:(s:RoutineData)=>RoutineData)=>{const next=fn(current.current);current.current=next;setData(next);},[]);
 const value:RoutineValue={
  accountId:undefined,data,ready:true,error:null,dayKey,now,native:null,refreshNative:noop,
  syncingDecks:false,deckError:null,syncDecks:async()=>0,
  backupState:{busy:false,lastAt:null,error:null},
  backupNow:async()=>{throw new Error(NO_BACKUP);},restoreBackup:async()=>{throw new Error(NO_BACKUP);},restoreSetAside:async()=>{throw new Error(NO_BACKUP);},
  update,updateNow:update,readSaved:()=>current.current,undoStudy:()=>update(s=>undoStudyAnswer(s,dayKey)),retryStudyAdjustment:()=>{},
 };
 return <RoutineContext.Provider value={value}>{children}</RoutineContext.Provider>;
}
