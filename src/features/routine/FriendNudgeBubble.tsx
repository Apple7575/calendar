import React,{useCallback,useEffect,useState} from 'react';
import {View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {FriendNudge,NudgeClosed,NudgeSlot} from '../../lib/friendNudge';
import {space} from '../../theme/tokens';
import {PriorityButton} from './PriorityUI';
import {useNudgeToast} from './NudgeToast';
import {useOptionalRoutine} from './RoutineProvider';

/** 닫은 말풍선 칸. 화면 표시용 키 하나에만 저장하고 보상·잠금·사진 계산은 읽지 않는다. */
const CLOSED_KEY='friendNudge.closed.v1';
export function useNudgeClosed(dayKey:string){
 const [closed,setClosed]=useState<NudgeClosed>(null);
 useEffect(()=>{let live=true;AsyncStorage.getItem(CLOSED_KEY).then(raw=>{if(!live||!raw)return;try{const v=JSON.parse(raw);if(v&&typeof v.day==='string'&&Array.isArray(v.slots))setClosed(v)}catch{}}).catch(()=>{});return()=>{live=false}},[]);
 const close=useCallback((slot:NudgeSlot)=>{setClosed(prev=>{const next={day:dayKey,slots:prev?.day===dayKey?[...prev.slots.filter(s=>s!==slot),slot]:[slot]};AsyncStorage.setItem(CLOSED_KEY,JSON.stringify(next)).catch(()=>{});return next})},[dayKey]);
 return {closed,close};
}

/** 오늘 탭 친구의 말풍선. 행동 버튼은 아래 카드의 기존 시작 버튼이고, 그 버튼이 없을 때만 action을 함께 보여 준다. */
export function FriendNudgeBubble({nudge,onClose,action}:{nudge:FriendNudge;onClose:()=>void;action?:{label:string;onPress:()=>void}}){
 const day=useOptionalRoutine()?.dayKey??'';
 useNudgeToast({day,text:nudge.title+'\n'+nudge.detail});
 // Keep the caller's fallback action and nudge/character state. Timeout never calls onClose.
 return action?<View style={{paddingRight:space.md}}><PriorityButton label={action.label} onPress={action.onPress}/></View>:null;
}
