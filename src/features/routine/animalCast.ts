import {displayAnimalId} from './animalPresentation';
import {hasAnimalAction,type AnimalActionId,type AnimalCharacterId} from './animalAssets';
import type {AssignableScene,FriendCast,FriendScene} from '../../lib/animalPreference';
export const animalRoles:Record<AnimalCharacterId,{label:string;pose:AnimalActionId}>={
 C01:{label:'아침 루틴',pose:'A04'},
 C02:{label:'단어 학습',pose:'A17'},
 C03:{label:'집중 · 운동',pose:'A36'},
 C04:{label:'저녁 · 일기',pose:'A45'},
 C05:{label:'홈 친구',pose:'A02'},
 C06:{label:'기본 대기',pose:'A01'},
 C07:{label:'기본 대기',pose:'A01'},
 C08:{label:'기본 대기',pose:'A01'},
 C09:{label:'인사 친구',pose:'A01'},
 C10:{label:'기본 대기',pose:'A01'},
 C11:{label:'기본 대기',pose:'A01'},
 C12:{label:'기본 대기',pose:'A01'},
 C13:{label:'기본 대기',pose:'A01'},
 C14:{label:'기본 대기',pose:'A01'},
 C15:{label:'인사 친구',pose:'A01'},
 C16:{label:'기본 대기',pose:'A01'},
 C17:{label:'기본 대기',pose:'A01'},
};
/** Keep the approved black-cat reference fit unchanged. */
export const BLACK_CAT_FIT={scale:.75,moveDown:.088};
/** Retired C01-C04 are scene role tokens (아침·학습·집중·저녁); saved records keep their original IDs. */
export function sceneFriend(character:AnimalCharacterId,_action:AnimalActionId):AnimalCharacterId{return character;}
/** Every activity keeps the given companion; absent clips use its own idle. */
export function characterForAction(_action:AnimalActionId,companion:AnimalCharacterId):AnimalCharacterId{return displayAnimalId(companion);}

export const SCENE_TOKENS:Partial<Record<AnimalCharacterId,AssignableScene>>={C01:'morning',C02:'study',C03:'focus',C04:'evening'};
/** The friend that has every scene motion. Auto picks fall back to it so poses stay. */
export const MOTION_FRIEND:AnimalCharacterId='C05';
/** 자동(골고루): each scene's own designed friend. Guided routines and focus need step motions only the black cat has; study uses the owl and rewards the alpaca (animalSceneRoles). */
export const AUTO_SCENE_FRIENDS:Record<AssignableScene,AnimalCharacterId>={morning:'C05',evening:'C05',study:'C08',focus:'C05',reward:'C09'};
/**
 * Scene friend for one moment. Home is the main friend. An assigned friend is always shown
 * (a missing motion plays that friend's own idle); an automatic friend without the motion
 * hands it to the scene's motion friend so the scene keeps its pose.
 */
export function resolveSceneFriend(scene:FriendScene,action:AnimalActionId,cast:FriendCast):AnimalCharacterId{
 if(scene==='home')return displayAnimalId(cast.main);
 const assigned=cast.scenes[scene];
 if(assigned&&Number(assigned.slice(1))>=5)return assigned;
 const auto=AUTO_SCENE_FRIENDS[scene];
 return hasAnimalAction(auto,action)?auto:MOTION_FRIEND;
}
/** Callers pass a scene, a role token (C01-C04), a fixed friend, or nothing (home friend). */
export function resolveFriend(ref:{character?:AnimalCharacterId;scene?:FriendScene},action:AnimalActionId,cast:FriendCast):AnimalCharacterId{
 const scene=ref.scene??(ref.character?SCENE_TOKENS[ref.character]:'home');
 return scene?resolveSceneFriend(scene,action,cast):ref.character!;
}
