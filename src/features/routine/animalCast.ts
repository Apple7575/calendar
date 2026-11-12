import {displayAnimalId} from './animalPresentation';
import type {AnimalActionId,AnimalCharacterId} from './animalAssets';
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
/** Historical scene IDs are display aliases only; saved records keep their original IDs. */
export function sceneFriend(character:AnimalCharacterId,_action:AnimalActionId):AnimalCharacterId{return displayAnimalId(character);}
/** Every activity keeps the selected current companion; absent clips use its own idle. */
export function characterForAction(_action:AnimalActionId,companion:AnimalCharacterId):AnimalCharacterId{return displayAnimalId(companion);}
