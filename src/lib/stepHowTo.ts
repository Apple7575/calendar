import type {MorningStep} from './routineModel';
import {DESK_CUTS,type HowToCut} from './stepHowToArt';
/**
 * BL-98 #71: a step that has pictures gets a [방법 보기] link on the guided screen; any other step shows nothing new.
 * The pictures are view-only: nothing here completes a step, pays time, or touches a lock. Matching is by what the
 * lead sees (title) so a routine the lead edited keeps working; '가벼운 정리'(id clean) is the nearest suggested step.
 */
const DESK_TITLES=['책상 한 칸 정리'];
export function stepHowTo(step:Pick<MorningStep,'id'|'title'>|null|undefined):HowToCut[]|null{
 if(!step)return null;
 const title=step.title.trim();
 return DESK_TITLES.includes(title)||step.id==='clean'||title==='가벼운 정리'?DESK_CUTS:null;
}
/** Pictures grow from 96 to 120 when the system text size is 1.3x or more (Diana's big-text sheet). */
export const howToPictureSize=(fontScale:number)=>fontScale>=1.3?120:96;
