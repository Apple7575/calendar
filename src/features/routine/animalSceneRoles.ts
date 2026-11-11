import {animalClip,hasAnimalAction} from './animalAssets';
import type {AnimalActionId,AnimalCharacterId} from './animalAssets';

/** Display policy only. Never rewrite the saved companion or infer a reward/penalty result. */
export const VISIBLE_ANIMAL_IDS=[
 'C05','C06','C07','C08','C09','C10','C11','C12','C13','C14','C15','C16','C17',
] as const satisfies readonly AnimalCharacterId[];
export type VisibleAnimalId=typeof VISIBLE_ANIMAL_IDS[number];
export type AnimalSceneKind='learning'|'focus'|'rest'|'recovery'|'penalty'|'start'|'celebration';
export type AnimalFeedbackKind='penalty'|'focus-start'|'focus-rest'|'review-complete';
export type SceneRoleOptions={mode?:'companion'|'scene';reducedMotion?:boolean};
type RoleCandidate={readonly character:VisibleAnimalId;readonly action:AnimalActionId;readonly reason:string};
type SceneRole={readonly label:string;readonly candidates:readonly RoleCandidate[]};

/** A01 entries are intentionally still companions, not promises of unmade scene animations. */
export const ANIMAL_SCENE_ROLES={
 learning:{label:'학습',candidates:[
  {character:'C08',action:'A01',reason:'차분히 살피는 부엉이 · 읽기 동작 없이 기본 대기'},
  {character:'C10',action:'A01',reason:'호기심을 곁들이는 페럿 · 기본 대기'},
 ]},
 focus:{label:'집중',candidates:[
  {character:'C11',action:'A01',reason:'서두르지 않는 거북이 · 공부 동작 없이 기본 대기'},
  {character:'C12',action:'A01',reason:'조용히 곁을 지키는 사슴 · 기본 대기'},
 ]},
 rest:{label:'휴식',candidates:[
  {character:'C15',action:'A45',reason:'코알라 · 현재 등록된 엎드려 쉬기'},
  {character:'C13',action:'A01',reason:'함께 쉬는 늑대 · 휴식 동작 없이 기본 대기'},
 ]},
 recovery:{label:'회복',candidates:[
  {character:'C16',action:'A01',reason:'다시 정리하는 라쿤 · 회복 동작 없이 기본 대기'},
  {character:'C14',action:'A01',reason:'다시 시작을 곁에서 지지하는 사자 · 기본 대기'},
 ]},
 penalty:{label:'차분한 결과 안내',candidates:[
  {character:'C17',action:'A01',reason:'코끼리 · 위협이나 축하 없이 기본 대기'},
 ]},
 start:{label:'시작',candidates:[
  {character:'C05',action:'A02',reason:'검은 고양이 · 현재 등록된 인사'},
  {character:'C06',action:'A01',reason:'시작을 기다리는 강아지 · 인사 동작 없이 기본 대기'},
 ]},
 celebration:{label:'축하',candidates:[
  {character:'C09',action:'A23',reason:'알파카 · 현재 등록된 응원'},
  {character:'C07',action:'A01',reason:'함께 기뻐하는 여우 · 축하 동작 없이 기본 대기'},
 ]},
} as const satisfies Record<AnimalSceneKind,SceneRole>;

// These are existing action IDs. Unavailable actions resolve to the SAME companion's A01.
const COMPANION_ACTIONS:Readonly<Record<AnimalSceneKind,AnimalActionId>>={
 learning:'A17',focus:'A36',rest:'A45',recovery:'A02',penalty:'A01',start:'A02',celebration:'A23',
};
export const FEEDBACK_ANIMAL_SCENES={
 penalty:'penalty','focus-start':'start','focus-rest':'rest','review-complete':'celebration',
} as const satisfies Record<AnimalFeedbackKind,AnimalSceneKind>;

export type SceneRoleResult={
 readonly scene:AnimalSceneKind;
 readonly character:VisibleAnimalId;
 /** Always an actually registered action. Pass this ID, not requestedAction, to the renderer. */
 readonly action:AnimalActionId;
 readonly requestedAction:AnimalActionId;
 readonly actionName:string;
 readonly slug:string;
 readonly usedIdleFallback:boolean;
 readonly remappedCompanion:boolean;
 readonly render:'still'|'once'|'loop';
 readonly frame:number|undefined;
};

export function isVisibleAnimalId(value:unknown):value is VisibleAnimalId{
 return typeof value==='string'&&(VISIBLE_ANIMAL_IDS as readonly string[]).includes(value);
}

/** C01-C04/unknown are remapped at the display boundary only; storage is never imported here. */
export function resolveAnimalSceneRole(
 scene:AnimalSceneKind,
 selected?:string|null,
 options:SceneRoleOptions={},
):SceneRoleResult{
 const companion:VisibleAnimalId=isVisibleAnimalId(selected)?selected:'C05';
 const candidates:readonly RoleCandidate[]=ANIMAL_SCENE_ROLES[scene].candidates;
 const selectedRole=candidates.find(candidate=>candidate.character===companion);
 const sceneRole=selectedRole??candidates[0];
 const useScene=options.mode==='scene';
 const character=useScene?sceneRole.character:companion;
 const requestedAction=useScene?sceneRole.action:selectedRole?.action??COMPANION_ACTIONS[scene];
 const action:AnimalActionId=hasAnimalAction(character,requestedAction)?requestedAction:'A01';
 const clip=animalClip(character,action);
 const still=!!options.reducedMotion||clip.hold_first_frame===true;
 return {
  scene,character,action,requestedAction,actionName:clip.name,slug:clip.slug,
  usedIdleFallback:action!==requestedAction,
  remappedCompanion:selected!=null&&!isVisibleAnimalId(selected),
  render:still?'still':clip.loop?'loop':'once',
  frame:still?clip.poster_frame:undefined,
 };
}

/** Felix owns the event/receipt lifecycle; Vera's leaves pass only their existing kind. */
export function resolveFeedbackAnimal(
 kind:AnimalFeedbackKind,
 selected?:string|null,
 options:SceneRoleOptions={},
):SceneRoleResult{
 return resolveAnimalSceneRole(FEEDBACK_ANIMAL_SCENES[kind],selected,options);
}
