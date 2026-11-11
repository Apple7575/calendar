import {animalCharacters,type AnimalCharacterId} from './animalAssets';
import measuredFit from '../../../assets/animals/runtime/display-fit.json';

/** Runtime and saved-history IDs remain intact; only the current display cast changes. */
export const displayAnimalCharacters=animalCharacters.filter(character=>Number(character.id.slice(1))>=5);
export const displayAnimalId=(id:AnimalCharacterId):AnimalCharacterId=>Number(id.slice(1))<5?'C05':id;
export const activityAnimalId=(id:AnimalCharacterId,selected:AnimalCharacterId):AnimalCharacterId=>Number(id.slice(1))<5?displayAnimalId(selected):id;
export function animalDisplayFit(id:AnimalCharacterId){return measuredFit.characters[displayAnimalId(id) as keyof typeof measuredFit.characters];}
/** Keep measured ears/tails inside the existing peek viewport, including fixed-height layouts. */
export function animalPeekLayout(id:AnimalCharacterId,size:number,topCrop:number,fixedHeight?:number){
 const bounds=animalDisplayFit(id).renderedUnionBounds;
 const crop=Math.min(topCrop,Math.max(0,bounds.top/512-.01));
 const visible=bounds.bottom/512-crop+.01;
 const fittedSize=fixedHeight===undefined?size:Math.min(size,fixedHeight/visible);
 return {size:fittedSize,topCrop:crop,height:fixedHeight??Math.max(size*.44,fittedSize*visible)};
}
