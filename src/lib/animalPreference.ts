import AsyncStorage from '@react-native-async-storage/async-storage';
import {useEffect,useSyncExternalStore} from 'react';
import type {AnimalCharacterId} from '../features/routine/animalAssets';
import {displayAnimalCharacters,displayAnimalId} from '../features/routine/animalPresentation';

/** Scenes that show a friend. `home` is the main friend saved under the original key. */
export type FriendScene='home'|'morning'|'evening'|'study'|'focus'|'reward';
export type AssignableScene=Exclude<FriendScene,'home'>;
export const FRIEND_SCENES:readonly {id:FriendScene;label:string}[]=[
 {id:'home',label:'홈'},{id:'morning',label:'아침 루틴'},{id:'evening',label:'저녁 루틴'},
 {id:'study',label:'학습'},{id:'focus',label:'집중 · 운동'},{id:'reward',label:'축하 · 보상'},
];
const assignable:readonly AssignableScene[]=['morning','evening','study','focus','reward'];
export type FriendCast={main:AnimalCharacterId;scenes:Partial<Record<AssignableScene,AnimalCharacterId>>};

const choices:readonly string[]=displayAnimalCharacters.map(c=>c.id),key='routine.animal.character.v1',sceneKey='routine.animal.sceneFriends.v1',listeners=new Set<()=>void>();
let cast:FriendCast={main:'C05',scenes:{}},loading:Promise<void>|undefined,writes=Promise.resolve();
const emit=()=>listeners.forEach(fn=>fn());
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)};};
const valid=(value:unknown):value is AnimalCharacterId=>typeof value==='string'&&choices.includes(value);
/** Unknown scenes or friends in storage are ignored, so that scene stays on 자동. */
export function parseSceneFriends(raw:string|null):FriendCast['scenes']{
 try{const value=JSON.parse(raw??'{}'),out:FriendCast['scenes']={};if(value&&typeof value==='object')for(const scene of assignable)if(valid(value[scene]))out[scene]=value[scene];return out;}catch{return {};}
}
export function loadAnimalPreference(){
 return loading??(loading=Promise.all([AsyncStorage.getItem(key),AsyncStorage.getItem(sceneKey)]).then(([value,scenes])=>{
  // A single saved choice from before per-scene friends is the home/main friend only.
  const main=valid(value)||/^C0[1-4]$/.test(value??'')?displayAnimalId(value as AnimalCharacterId):cast.main;
  cast={main,scenes:parseSceneFriends(scenes)};emit();
 }).catch(()=>{}));
}
function queue(work:()=>Promise<void>){const operation=writes.catch(()=>{}).then(async()=>{await loadAnimalPreference();await work();});writes=operation;return operation;}
/** Main (home) friend. Other scenes keep their own friend. */
export function setAnimalCharacter(id:AnimalCharacterId){
 return queue(async()=>{if(!valid(id))throw new Error('캐릭터를 확인해 주세요.');await AsyncStorage.setItem(key,id);cast={...cast,main:id};emit();});
}
/** `null` returns the scene to 자동(골고루). Home has no 자동: it always has a main friend. */
export function setSceneFriend(scene:FriendScene,id:AnimalCharacterId|null){
 if(scene==='home')return setAnimalCharacter(id??'C05');
 return queue(async()=>{
  if(id!==null&&!valid(id))throw new Error('캐릭터를 확인해 주세요.');
  const scenes={...cast.scenes};if(id===null)delete scenes[scene];else scenes[scene]=id;
  await AsyncStorage.setItem(sceneKey,JSON.stringify(scenes));cast={...cast,scenes};emit();
 });
}
const useLoaded=()=>{useEffect(()=>{void loadAnimalPreference()},[]);};
export function useAnimalCharacter(){const value=useSyncExternalStore(subscribe,()=>cast.main,()=>cast.main);useLoaded();return value;}
export function useFriendCast():FriendCast{const value=useSyncExternalStore(subscribe,()=>cast,()=>cast);useLoaded();return value;}
