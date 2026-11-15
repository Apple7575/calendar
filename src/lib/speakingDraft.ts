import AsyncStorage from '@react-native-async-storage/async-storage';

/** A spoken answer waiting to be sent. Kept on the phone until the save has gone through, so a closed screen or a crash never loses it. */
export type StoredDraft={kind:'answer'|'followUp';heard:string;text:string;seconds:number;audio:string[];topicId?:string;question?:string;recordId?:string;customTopic?:string};
const KEY='speaking.draft.v1';
let cache:StoredDraft|null|undefined;
const ok=(v:unknown):v is StoredDraft=>{
 const d=v as StoredDraft|null;
 return !!d&&typeof d==='object'&&(d.kind==='answer'||d.kind==='followUp')&&typeof d.heard==='string'&&typeof d.text==='string'&&typeof d.seconds==='number'&&Array.isArray(d.audio)&&d.audio.every(a=>typeof a==='string');
};
export async function saveDraft(d:StoredDraft):Promise<void>{cache=d;try{await AsyncStorage.setItem(KEY,JSON.stringify(d))}catch{}}
export async function clearDraft():Promise<void>{cache=null;try{await AsyncStorage.removeItem(KEY)}catch{}}
export async function loadDraft():Promise<StoredDraft|null>{
 if(cache!==undefined)return cache;
 try{const raw=await AsyncStorage.getItem(KEY);const v=raw?JSON.parse(raw):null;cache=ok(v)?v:null}catch{cache=null}
 return cache;
}
/** test hook: forget the in-memory copy */
export const resetDraftCache=()=>{cache=undefined};
