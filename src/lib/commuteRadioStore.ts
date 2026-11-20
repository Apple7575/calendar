// 단어 라디오가 기기에 기억하는 것. AsyncStorage 'commuteRadio.prefs.v1' = {deck:RadioDeckId;badAudio:BadAudioWord[]}.
// badAudio(#JHKTB): "이 단어 음성이 이상해요"로 거른 단어. 모든 듣는 덱에서 빠진다. 나중에 음성을 다시 만들 수 있게 id·표기·시각을 남긴다.
// deck(#HC56U): 마지막에 고른 듣는 덱. 다음에 열어도 그대로다.
// 듣기 전용 저장이라 단어 학습 기록(RoutineData)·보상과 섞지 않는다. 긴 라디오 설정(radioSettingsStore)과 같은 방식.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSyncExternalStore} from 'react';
import {RADIO_DECK_IDS,type RadioDeckId} from './radioDecks';

export const COMMUTE_RADIO_PREFS_KEY='commuteRadio.prefs.v1';
/** noteId: 녹음이 달린 노트(덱에서 빼는 기준). wordId: 단어 카드 id. front: 화면 표기. at: 거른 시각(ISO). */
export type BadAudioWord={noteId:string;wordId:string;front:string;meaning?:string;at:string};
export type CommuteRadioPrefs={deck:RadioDeckId;badAudio:BadAudioWord[]};
const DEFAULTS:CommuteRadioPrefs={deck:'today',badAudio:[]};
let state:CommuteRadioPrefs=DEFAULTS,loading:Promise<void>|null=null,writes:Promise<void>=Promise.resolve();
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(fn=>fn());
const text=(v:unknown)=>typeof v==='string'?v:'';

export function parseCommuteRadioPrefs(raw:unknown):CommuteRadioPrefs{
 const v=(raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{}) as {deck?:unknown;badAudio?:unknown};
 const seen=new Set<string>(),badAudio:BadAudioWord[]=[];
 for(const item of Array.isArray(v.badAudio)?v.badAudio:[]){
  const e=(item&&typeof item==='object'?item:{}) as Record<string,unknown>,noteId=text(e.noteId);
  if(!noteId||seen.has(noteId))continue;seen.add(noteId);
  badAudio.push({noteId,wordId:text(e.wordId),front:text(e.front),...(text(e.meaning)?{meaning:text(e.meaning)}:{}),at:text(e.at)});
 }
 return {deck:(RADIO_DECK_IDS as readonly unknown[]).includes(v.deck)?v.deck as RadioDeckId:'today',badAudio};
}
const save=(value:CommuteRadioPrefs)=>AsyncStorage.setItem(COMMUTE_RADIO_PREFS_KEY,JSON.stringify(value));
export function loadCommuteRadioPrefs(){
 return loading??(loading=(async()=>{
  let raw:string|null;
  try{raw=await AsyncStorage.getItem(COMMUTE_RADIO_PREFS_KEY)}catch{loading=null;return}
  if(!raw)return;
  let parsed:unknown=null;try{parsed=JSON.parse(raw)}catch{/* 깨진 값은 기본값으로 */}
  state=parseCommuteRadioPrefs(parsed);emit();
 })());
}
export const commuteRadioPrefs=()=>state;
function subscribe(fn:()=>void){listeners.add(fn);void loadCommuteRadioPrefs();return()=>{listeners.delete(fn)}}
export function useCommuteRadioPrefs(){return useSyncExternalStore(subscribe,commuteRadioPrefs,commuteRadioPrefs)}
/** 저장된 값을 먼저 읽은 뒤에 바꾼다(읽기 전에 눌러도 저장된 목록을 덮어쓰지 않게). 바뀐 게 없으면 쓰지 않는다. */
function change(fn:(now:CommuteRadioPrefs)=>CommuteRadioPrefs){
 const task=writes.catch(()=>{}).then(async()=>{
  await loadCommuteRadioPrefs();const next=fn(state);if(next===state)return;
  state=next;emit();await save(state).catch(()=>{});
 });
 writes=task;return task;
}
export function setCommuteRadioDeck(deck:RadioDeckId){
 if(!(RADIO_DECK_IDS as readonly string[]).includes(deck))return Promise.resolve();
 return change(s=>s.deck===deck?s:{...s,deck});
}
/** 이미 거른 단어면 그대로 둔다(처음 거른 시각 유지). 새로 거른 단어가 목록 맨 위. */
export function addBadAudio(word:Omit<BadAudioWord,'at'>,now=new Date()){
 if(!word.noteId)return Promise.resolve();
 return change(s=>s.badAudio.some(b=>b.noteId===word.noteId)?s:{...s,badAudio:[{...word,at:now.toISOString()},...s.badAudio]});
}
export function removeBadAudio(noteId:string){
 return change(s=>s.badAudio.some(b=>b.noteId===noteId)?{...s,badAudio:s.badAudio.filter(b=>b.noteId!==noteId)}:s);
}
/** 덱 계산에 넘기는 '빼는 노트' 집합. */
export const badAudioNoteIds=(prefs:CommuteRadioPrefs):ReadonlySet<string>=>new Set(prefs.badAudio.map(b=>b.noteId));
/** 테스트용. loaded=false면 다음 구독 때 저장소에서 다시 읽는다. */
export function resetCommuteRadioPrefsForTest(next:Partial<CommuteRadioPrefs>={},loaded=true){state={...DEFAULTS,...next};loading=loaded?Promise.resolve():null;writes=Promise.resolve();emit()}
