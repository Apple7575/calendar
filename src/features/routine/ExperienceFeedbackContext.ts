import {createContext,useContext,useLayoutEffect} from 'react';
import type {ExperienceEvent} from '../../lib/experienceFeedback';
export type ExperienceFeedbackValue={show:(event:ExperienceEvent)=>boolean;dismiss:()=>void;active:boolean;block:(owner:string)=>()=>void};
const nothing=()=>{};
export const ExperienceFeedbackContext=createContext<ExperienceFeedbackValue>({show:()=>false,dismiss:nothing,active:false,block:()=>nothing});
export const useExperienceFeedback=()=>useContext(ExperienceFeedbackContext);
export function useExperienceBlock(blocked:boolean,owner:string){
 const {block}=useExperienceFeedback();
 useLayoutEffect(()=>blocked?block(owner):undefined,[blocked,owner,block]);
}
