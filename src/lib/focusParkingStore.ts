import AsyncStorage from '@react-native-async-storage/async-storage';
import {PARKING_KEY,parseParking,type ParkingNote} from './focusParking';

// BL-80: kept on this device only (AsyncStorage), never in the routine record or backups — same as the focus noise choice.
let current:ParkingNote[]=[],loaded:Promise<ParkingNote[]>|null=null;
const listeners=new Set<(list:ParkingNote[])=>void>();
export const parkingNotes=()=>current;
export function loadParking():Promise<ParkingNote[]>{
 loaded??=AsyncStorage.getItem(PARKING_KEY).then(parseParking).catch(()=>[] as ParkingNote[]).then(list=>{current=list;listeners.forEach(fn=>fn(list));return list;});
 return loaded;
}
export async function saveParking(list:ParkingNote[]):Promise<void>{
 current=list;loaded=Promise.resolve(list);listeners.forEach(fn=>fn(list));
 await AsyncStorage.setItem(PARKING_KEY,JSON.stringify(list));
}
/** Screens change the list through this: it waits for the saved list first (so nothing is overwritten) and puts the list back if the save fails. */
export async function updateParking(change:(list:ParkingNote[])=>ParkingNote[]):Promise<void>{
 await loadParking();
 const before=current,next=change(before);
 if(next===before)return;
 try{await saveParking(next);}catch(e){current=before;loaded=Promise.resolve(before);listeners.forEach(fn=>fn(before));throw e;}
}
export function subscribeParking(fn:(list:ParkingNote[])=>void):()=>void{listeners.add(fn);return()=>{listeners.delete(fn);};}
