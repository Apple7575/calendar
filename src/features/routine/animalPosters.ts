import type {AnimalCharacterId} from './animalAssets';
import {stickerPresentation} from '../../lib/stickerPresentation';
const posters={
C05:require('../../../assets/animals/runtime/display-posters/C05.png'),
C06:require('../../../assets/animals/runtime/display-posters/C06.png'),
C07:require('../../../assets/animals/runtime/display-posters/C07.png'),
C08:require('../../../assets/animals/runtime/display-posters/C08.png'),
C09:require('../../../assets/animals/runtime/display-posters/C09.png'),
C10:require('../../../assets/animals/runtime/display-posters/C10.png'),
C11:require('../../../assets/animals/runtime/display-posters/C11.png'),
C12:require('../../../assets/animals/runtime/display-posters/C12.png'),
C13:require('../../../assets/animals/runtime/display-posters/C13.png'),
C14:require('../../../assets/animals/runtime/display-posters/C14.png'),
C15:require('../../../assets/animals/runtime/display-posters/C15.png'),
C16:require('../../../assets/animals/runtime/display-posters/C16.png'),
C17:require('../../../assets/animals/runtime/display-posters/C17.png'),
};
export const displayPoster=(id:AnimalCharacterId)=>posters[id as keyof typeof posters]??posters.C05;
/** A rendering alias only; recorded sticker/album animal IDs remain unchanged. */
export const legacyStickerDisplayId=(animal:string):AnimalCharacterId=>stickerPresentation(animal).id;
