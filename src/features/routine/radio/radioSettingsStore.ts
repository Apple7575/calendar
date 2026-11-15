// 긴 라디오 듣기 설정. AsyncStorage 'radio.settings.v1' = {autoNext:boolean}. 들은 기록(radio.progress.v1)과 같은 방식으로 이 폴더에 둔다.
// autoNext: 회차가 끝나면 같은 프로그램의 다음 회차를 이어서 튼다(기본 켜짐, ⋯ 메뉴에서 끔).
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSyncExternalStore} from 'react';

export const RADIO_SETTINGS_KEY='radio.settings.v1';
export type RadioSettings={autoNext:boolean};
const DEFAULTS:RadioSettings={autoNext:true};
let state:RadioSettings=DEFAULTS,loading:Promise<void>|null=null,writes:Promise<void>=Promise.resolve();
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(fn=>fn());

export const parseRadioSettings=(raw:unknown):RadioSettings=>({autoNext:!(raw&&typeof raw==='object'&&(raw as {autoNext?:unknown}).autoNext===false)});
export function loadRadioSettings(){
 return loading??(loading=AsyncStorage.getItem(RADIO_SETTINGS_KEY).then(raw=>{if(raw){state=parseRadioSettings(JSON.parse(raw));emit()}}).catch(()=>{loading=null}));
}
export const radioSettingsState=()=>state;
function subscribe(fn:()=>void){listeners.add(fn);void loadRadioSettings();return()=>{listeners.delete(fn)}}
export function useRadioSettings(){return useSyncExternalStore(subscribe,radioSettingsState,radioSettingsState)}
export function setRadioAutoNext(on:boolean){
 state={...state,autoNext:on};emit();
 const task=writes.catch(()=>{}).then(async()=>{await loadRadioSettings();state={...state,autoNext:on};await AsyncStorage.setItem(RADIO_SETTINGS_KEY,JSON.stringify(state))}).catch(()=>{});
 writes=task;return task;
}
/** 테스트용 */
export function resetRadioSettingsForTest(next:Partial<RadioSettings>={}){state={...DEFAULTS,...next};loading=Promise.resolve();writes=Promise.resolve();emit()}
