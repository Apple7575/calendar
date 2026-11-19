import AsyncStorage from '@react-native-async-storage/async-storage';
import {useEffect,useState} from 'react';
import {emptyState,LIMITS,newId,parseCreatorState,type CreatorPrefs,type CreatorScript,type CreatorState,type CreatorTake} from './creatorModel';

/**
 * 유튜버 연습 저장: 이 폰의 자기 키 하나(루틴 데이터·서버와 따로). 대본과 촬영 기록만, 영상은 사진 앱에만 있다.
 * 읽을 수 없는 값(깨졌거나 새 앱이 쓴 값)이면 이번 실행 동안 덮어쓰지 않는다.
 */
export const CREATOR_KEY='creator.state.v1';
/** 시범 때 대본 배열만 두던 키. 있으면 한 번 옮긴다. */
export const CREATOR_LEGACY_KEY='creator.scripts.v0';

let state:CreatorState=emptyState(),loaded=false,blocked=false,loading:Promise<CreatorState>|null=null;
let queue:Promise<unknown>=Promise.resolve();
const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(l=>{try{l()}catch{}});

export function loadCreator():Promise<CreatorState>{
 if(loaded)return Promise.resolve(state);
 return loading??(loading=(async()=>{
  try{
   let raw=await AsyncStorage.getItem(CREATOR_KEY),migrated=false;
   if(raw===null){const old=await AsyncStorage.getItem(CREATOR_LEGACY_KEY).catch(()=>null);if(old!==null){raw=old;migrated=true}}
   const r=parseCreatorState(raw);state=r.state;blocked=!r.readable;
   if(migrated&&r.readable){await AsyncStorage.setItem(CREATOR_KEY,JSON.stringify(state));await AsyncStorage.removeItem(CREATOR_LEGACY_KEY).catch(()=>{})}
  }catch{state=emptyState()}
  loaded=true;notify();return state;
 })());
}
export const creatorState=()=>state;
export const creatorBlocked=()=>blocked;
/** 테스트용. */
export function resetCreatorStore(){state=emptyState();loaded=false;blocked=false;loading=null;queue=Promise.resolve();notify()}

/** 바꾸기는 줄 세워 한 번에 하나씩. 저장에 실패하면 화면 값도 그대로 둔다(throw). */
export function updateCreator(fn:(s:CreatorState)=>CreatorState):Promise<CreatorState>{
 const run=queue.then(async()=>{
  await loadCreator();
  if(blocked)throw new Error('저장된 유튜버 연습 기록을 읽지 못해서 지금은 저장하지 않아요. 앱을 다시 켜 주세요.');
  const next=fn(state);
  next.scripts=next.scripts.slice(0,LIMITS.scripts);next.takes=next.takes.slice(0,LIMITS.takes);
  await AsyncStorage.setItem(CREATOR_KEY,JSON.stringify(next));
  state=next;notify();return state;
 });
 queue=run.catch(()=>{});
 return run;
}

export function useCreator():{state:CreatorState;ready:boolean}{
 const [,bump]=useState(0);
 useEffect(()=>{const l=()=>bump(n=>n+1);listeners.add(l);void loadCreator();return()=>{listeners.delete(l)}},[]);
 return {state,ready:loaded};
}

// ── 자주 쓰는 바꾸기 ──
export async function saveScript(script:CreatorScript):Promise<CreatorScript>{
 const now=new Date().toISOString(),next={...script,updatedAt:now};
 await updateCreator(s=>({...s,scripts:[next,...s.scripts.filter(x=>x.id!==next.id)]}));
 return next;
}
export function deleteScript(id:string){return updateCreator(s=>({...s,scripts:s.scripts.filter(x=>x.id!==id)}))}
export function addTake(take:Omit<CreatorTake,'id'|'n'>):Promise<CreatorTake>{
 let made!:CreatorTake;
 return updateCreator(s=>{
  const n=s.takes.filter(t=>t.scriptId===take.scriptId).reduce((m,t)=>Math.max(m,t.n),0)+1;
  made={...take,id:newId('t'),n};
  return {...s,takes:[made,...s.takes]};
 }).then(()=>made);
}
export function patchTake(id:string,patch:Partial<Pick<CreatorTake,'upload'|'photosCleared'>>&{clearUpload?:boolean}){
 return updateCreator(s=>({...s,takes:s.takes.map(t=>{
  if(t.id!==id)return t;
  const {clearUpload,...rest}=patch,next={...t,...rest};
  if(clearUpload)delete next.upload;
  return next;
 })}));
}
export function setPrefs(patch:Partial<CreatorPrefs>){return updateCreator(s=>({...s,prefs:{...s.prefs,...patch}}))}
