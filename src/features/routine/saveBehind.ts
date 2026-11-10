import {Alert} from 'react-native';
import type {RoutineData} from '../../lib/routineModel';

type Change=(current:RoutineData)=>RoutineData;
let lastNotice=0;
/** One failed disk write can take several presses back at once; the learner hears about it once. */
export function tellNotSaved(message:string){
 const at=Date.now();
 if(at-lastNotice<2000)return;
 lastNotice=at;
 Alert.alert('저장하지 못했어요',message);
}
/**
 * BL-130: for buttons that pay nothing. The change shows the moment it is pressed and is written behind it.
 * Returns false when it could not start, so the caller stays where it is.
 * If the write fails later the change is already taken back; `undo` restores what only the screen holds.
 * Not for money or rewards: those wait on update unless a decision says otherwise (#78 opened two buttons, with their own checks).
 */
export function saveBehind(updateNow:(fn:Change)=>Promise<void>,fn:Change,what:string,undo?:()=>void):boolean{
 try{
  updateNow(fn).catch(()=>{undo?.();tellNotSaved(`${what} 저장하지 못해 되돌렸어요. 다시 해 주세요.`);});
  return true;
 }catch(e){
  undo?.();
  tellNotSaved(e instanceof Error?e.message:`${what} 저장하지 못했어요. 다시 해 주세요.`);
  return false;
 }
}
