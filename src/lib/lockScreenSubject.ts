import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * BL-45 (Sophie, by felix): hide the subject on the Lock Screen focus card and in the next-study notification (iOS shows
 * notification previews on the Lock Screen). Both then say HIDDEN_SUBJECT (focusActivity.ts).
 * Kept on this device only, like the rest alarm bell; not in rewards or backups. Off by default.
 */
export const HIDE_LOCK_SUBJECT_KEY='focus.lockCard.hideSubject.v1';
let value=false,loaded=false;
const listeners=new Set<(on:boolean)=>void>();
export function hideLockSubject(){return value}
/** Until the saved value is read, nothing that shows a subject outside the app should go out (Sophie review). */
export function hideLockSubjectLoaded(){return loaded}
export async function loadHideLockSubject():Promise<boolean>{
 if(loaded)return value;
 // A switch pressed while this was reading wins (a late read never flips it back).
 try{const raw=await AsyncStorage.getItem(HIDE_LOCK_SUBJECT_KEY);if(loaded)return value;value=raw==='on';}catch{if(loaded)return value;value=false;}
 loaded=true;listeners.forEach(f=>f(value));
 return value;
}
export async function setHideLockSubject(on:boolean){
 value=on;loaded=true;listeners.forEach(f=>f(on));
 try{await AsyncStorage.setItem(HIDE_LOCK_SUBJECT_KEY,on?'on':'off');}catch{}
}
export function onHideLockSubject(f:(on:boolean)=>void){listeners.add(f);return()=>{listeners.delete(f)}}
export function resetHideLockSubjectForTest(){value=false;loaded=false;listeners.clear();}
