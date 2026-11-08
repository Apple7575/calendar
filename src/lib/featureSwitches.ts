import AsyncStorage from '@react-native-async-storage/async-storage';
import {useEffect,useSyncExternalStore} from 'react';

/**
 * 새 기능 끄기 스위치 (BL-19·BL-21, Paul 지시 2026-11-08). OTA가 없어서 문제가 생기면 빌드 없이 끌 길이 여기뿐이다.
 * 기기에만 저장한다(백업·기록 저장 모양과 무관). 값이 깨져 있으면 켜짐으로 읽는다.
 */
export type FeatureSwitches={nowCard:boolean;threeMore:boolean;recall:boolean;issueFixed:boolean;wordGrade:boolean};
const key='routine.features.v1';
/** 설정 화면(소리와 화면)에 보이는 줄. 기능이 develop에 들어올 때 한 줄씩 더한다. */
export const FEATURE_SWITCH_ROWS=[['threeMore','3분만 더 하고 마치기','벌점이 붙는 마치기 앞에 하루 한 번 보여요.'],['recall','3줄 꺼내기','공부를 마칠 때 3줄을 쓰고, 1·3·7·30일 뒤 다시 떠올려요. 끄면 쓴 노트는 그대로 두고 화면만 숨겨요.'],['issueFixed','고쳐진 카드 알림','확인 필요로 표시한 카드가 고쳐지면 카드에 바뀐 칸을 보여 줘요.'],['wordGrade','단어 버튼별 초 보상','좋음 1초 · 쉬움 2초. 끄면 새 초만 멈추고 10장 보상은 그대로예요.']] as const satisfies readonly (readonly [keyof FeatureSwitches,string,string])[];
const defaults:FeatureSwitches={nowCard:true,threeMore:true,recall:true,issueFixed:true,wordGrade:true};
let value:FeatureSwitches=defaults;
let loading:Promise<void>|null=null;
let writes:Promise<void>=Promise.resolve();
const listeners=new Set<()=>void>();
export const featureSwitches=()=>value;
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener)};};
export const parseFeatureSwitches=(raw:string|null):FeatureSwitches=>{try{const v=raw?JSON.parse(raw):null;return {nowCard:v?.nowCard!==false,threeMore:v?.threeMore!==false,recall:v?.recall!==false,issueFixed:v?.issueFixed!==false,wordGrade:v?.wordGrade!==false};}catch{return defaults;}};
export function loadFeatureSwitches(){return loading??(loading=AsyncStorage.getItem(key).then(raw=>{value=parseFeatureSwitches(raw);listeners.forEach(fn=>fn());}).catch(()=>{}));}
export function setFeatureSwitch(name:keyof FeatureSwitches,enabled:boolean){
 const task=writes.catch(()=>{}).then(async()=>{await loadFeatureSwitches();const next={...value,[name]:enabled};await AsyncStorage.setItem(key,JSON.stringify(next));value=next;listeners.forEach(fn=>fn());});writes=task;return task;
}
export function useFeatureSwitches(){const v=useSyncExternalStore(subscribe,featureSwitches,featureSwitches);useEffect(()=>{void loadFeatureSwitches()},[]);return v;}
