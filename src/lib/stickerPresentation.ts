import type {AnimalCharacterId} from '../features/routine/animalAssets';
/** Presentation aliases only. Date/sticker history and exported model IDs stay unchanged. */
const aliases:Record<string,{id:AnimalCharacterId;name:string}>={otter:{id:'C06',name:'강아지'},cat:{id:'C05',name:'검은 고양이'},bear:{id:'C09',name:'알파카'},hedgehog:{id:'C15',name:'코알라'}};
export const stickerPresentation=(animal:string)=>aliases[animal]??aliases.cat;
