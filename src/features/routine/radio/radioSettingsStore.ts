// 긴 라디오 듣기 설정. AsyncStorage 'radio.settings.v1' = {autoNext:boolean}. 들은 기록(radio.progress.v1)과 같은 방식으로 이 폴더에 둔다.
// autoNext: 회차가 끝나면 같은 프로그램의 다음 회차를 이어서 튼다(기본 켜짐, ⋯ 메뉴에서 끔).
// 읽기 전에 바꾼 값이 있으면 그 값이 이긴다(읽어 온 값으로 되돌리지 않음). 깨진 저장 값은 기본값으로 한 번 바꿔 쓴다.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSyncExternalStore} from 'react';

export const RADIO_SETTINGS_KEY='radio.settings.v1';
export type RadioSettings={autoNext:boolean};
const DEFAULTS:RadioSettings={autoNext:true};
let state:RadioSettings=DEFAULTS,loading:Promise<void>|null=null,writes:Promise<void>=Promise.resolve(),changed:Partial<RadioSettings>={};
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(fn=>fn());

export const parseRadioSettings=(raw:unknown):RadioSettings=>({autoNext:!(raw&&typeof raw==='object'&&(raw as {autoNext?:unknown}).autoNext===false)});
const save=(value:RadioSettings)=>AsyncStorage.setItem(RADIO_SETTINGS_KEY,JSON.stringify(value));
export function loadRadioSettings(){
 return loading??(loading=(async()=>{
  let raw:string|null;
  try{raw=await AsyncStorage.getItem(RADIO_SETTINGS_KEY)}catch{loading=null;return}
  let saved=DEFAULTS,corrupt=false;
  if(raw){try{const v=JSON.parse(raw);if(!v||typeof v!=='object'||Array.isArray(v))corrupt=true;else saved=parseRadioSettings(v)}catch{corrupt=true}}
  state={...saved,...changed};emit();
  if(corrupt)await save(state).catch(()=>{});
 })());
}
export const radioSettingsState=()=>state;
function subscribe(fn:()=>void){listeners.add(fn);void loadRadioSettings();return()=>{listeners.delete(fn)}}
export function useRadioSettings(){return useSyncExternalStore(subscribe,radioSettingsState,radioSettingsState)}
export function setRadioAutoNext(on:boolean){
 changed={...changed,autoNext:on};state={...state,autoNext:on};emit();
 const task=writes.catch(()=>{}).then(async()=>{await loadRadioSettings();await save(state);emit()}).catch(()=>{});
 writes=task;return task;
}
/** 테스트용. loaded=false면 다음 구독 때 저장소에서 다시 읽는다. */
export function resetRadioSettingsForTest(next:Partial<RadioSettings>={},loaded=true){state={...DEFAULTS,...next};changed={};loading=loaded?Promise.resolve():null;writes=Promise.resolve();emit()}
