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
/** Prop scenes the black cat has no clip for. The otter plays them instead of a look-alike (Diana, BL-107). */
const BLACK_CAT_PROP_SCENES:AnimalActionId[]=['A41','A42','A43','A47','A48','A49','A54','A55','A56','A57','A59'];
/** The black cat's art is drawn larger than the others: 0.75× and moved down so it stands where they stand (measured against C04, BL-107). */
export const BLACK_CAT_FIT={scale:.75,moveDown:.088};
/** Motions the black cat really has a clip for (decision #80). Anything else that names the yellow cat, a diary or a bag for example, stays with it. */
const BLACK_CAT_ACTS:AnimalActionId[]=['A01','A02','A03','A04','A05','A06','A07','A08','A09','A10','A15','A16','A17','A21','A22','A23','A24','A25','A27','A28','A30','A31','A32','A33','A35','A45','A46','A50','A60'];
/** Scenes written for the yellow cat use the black cat when it can do the motion. The friend picker and preview name C04 directly and keep it. */
export function sceneFriend(character:AnimalCharacterId,action:AnimalActionId):AnimalCharacterId{return character==='C04'&&BLACK_CAT_ACTS.includes(action)?'C05':character;}
/** Stable activity roles; neutral greetings/garden interactions keep the chosen companion. */
export function characterForAction(action:AnimalActionId,companion:AnimalCharacterId):AnimalCharacterId{
 if((['A04','A11','A12','A13','A14','A15','A16','A19','A25'] as AnimalActionId[]).includes(action))return 'C01';
 if((['A17','A26','A32','A33','A34','A35','A58'] as AnimalActionId[]).includes(action))return 'C02';
 if((['A18','A29','A31','A36','A37','A38'] as AnimalActionId[]).includes(action))return 'C03';
 if((['A05','A20','A30','A39','A40','A44','A45','A51','A52','A53'] as AnimalActionId[]).includes(action))return sceneFriend('C04',action);
 if(companion==='C05'&&BLACK_CAT_PROP_SCENES.includes(action))return 'C03';
 return companion;
}
