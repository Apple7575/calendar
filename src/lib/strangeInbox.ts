import AsyncStorage from '@react-native-async-storage/async-storage';
import {deleteCapture} from './strangeCapture';

/**
 * BL-41 ③: 기기 안 "내가 남긴 이상해요" 목록. 최근 50개, 오래된 것부터 지운다(캡처 파일도).
 * 이 기기 AsyncStorage에만 있다. 우리 Supabase 기록 백업(routine.v1)에는 넣지 않는다.
 * ④ 보내기(BL-01·가입 끄기 뒤) 전에는 state가 'local' 또는 'copied'뿐이다. 'sent'는 그때 쓴다.
 */
export const INBOX_KEY='strange.reports.v1';
export const INBOX_LIMIT=50;
export const NOTE_LIMIT=140;
export type StrangeState='local'|'copied'|'sent';
export type StrangeEntry={
 id:string;at:number;
 /** 누른 곳(twofinger·title·corner·settings·…) */
 where:string;
 /** 그때 화면 route 이름 */
 screen:string|null;
 /** 대표님이 쓴 한 줄(선택, 140자). 대표님 글이라 그대로 둔다. */
 note:string;
 /** BL-31 복사 글(빌드·화면·최근 20개·자동 확인·칸막이 오류) */
 report:string;
 /** cacheDirectory/strange/ 아래 파일 이름. 캡처를 고르지 않았으면 없음. */
 capture?:string;
 state:StrangeState;
 sentAt?:number;card?:string;
};

const listeners=new Set<(list:StrangeEntry[])=>void>();
export function subscribeInbox(fn:(list:StrangeEntry[])=>void){listeners.add(fn);return()=>{listeners.delete(fn);};}
const emit=(list:StrangeEntry[])=>{for(const fn of listeners)fn(list);};

const isEntry=(e:unknown):e is StrangeEntry=>{
 const x=e as StrangeEntry|null;
 return !!x&&typeof x.id==='string'&&typeof x.at==='number'&&typeof x.report==='string'&&typeof x.note==='string'&&['local','copied','sent'].includes(x.state);
};
export async function loadInbox():Promise<StrangeEntry[]>{
 try{const raw=await AsyncStorage.getItem(INBOX_KEY);const list=raw?JSON.parse(raw):[];return Array.isArray(list)?list.filter(isEntry):[];}catch{return [];}
}
async function save(list:StrangeEntry[]){await AsyncStorage.setItem(INBOX_KEY,JSON.stringify(list));emit(list);}

export function newStrangeId(now=Date.now(),rand=Math.random()){return `s-${now.toString(36)}-${Math.floor(rand*1e6).toString(36)}`;}
export const cleanNote=(note:string)=>[...note.replace(/\s+/g,' ').trim()].slice(0,NOTE_LIMIT).join('');

/** 맨 앞(최신)에 더한다. 50개를 넘으면 오래된 것과 그 캡처 파일을 지운다. */
export async function addStrange(entry:StrangeEntry):Promise<StrangeEntry[]>{
 const list=[{...entry,note:cleanNote(entry.note)},...(await loadInbox()).filter(e=>e.id!==entry.id)];
 const keep=list.slice(0,INBOX_LIMIT),drop=list.slice(INBOX_LIMIT);
 await save(keep);
 for(const e of drop)await deleteCapture(e.capture);
 return keep;
}
export async function removeStrange(id:string):Promise<StrangeEntry[]>{
 const list=await loadInbox(),gone=list.find(e=>e.id===id),keep=list.filter(e=>e.id!==id);
 await save(keep);
 await deleteCapture(gone?.capture);
 return keep;
}
/** 복사했다고 표시(보낸 것은 그대로 둔다). */
export async function markCopied(ids:string[]):Promise<StrangeEntry[]>{
 const set=new Set(ids),list=(await loadInbox()).map(e=>set.has(e.id)&&e.state==='local'?{...e,state:'copied' as const}:e);
 await save(list);return list;
}

/** 목록·자세히 화면과 "모두 복사"가 쓰는 한 건의 글: 메모(있으면) + BL-31 복사 글. */
export function entryText(e:StrangeEntry):string{
 return [e.note?`메모: ${e.note}`:null,e.capture?'캡처: 있음(기기에만)':null,e.report].filter(Boolean).join('\n');
}
/** "안 보냄"(아직 복사도 안 한 것) 전부, 오래된 것부터 한 덩어리. 복사함·보냄은 빼서 같은 걸 두 번 보내지 않게 한다. */
export function unsentText(list:StrangeEntry[]):string{
 return list.filter(e=>e.state==='local').slice().reverse().map(entryText).join('\n\n---\n\n');
}

/** 구석 🐞 버튼(결정 #40: 설정에서 켤 때만, 기본 꺼짐), 처음 한 번 안내. */
const CORNER_KEY='strange.corner.v1',HINT_KEY='strange.hint.v1';
const cornerListeners=new Set<(on:boolean)=>void>();
export async function loadCorner(){try{return (await AsyncStorage.getItem(CORNER_KEY))==='on';}catch{return false;}}
export async function setCorner(on:boolean){await AsyncStorage.setItem(CORNER_KEY,on?'on':'off');for(const fn of cornerListeners)fn(on);}
export function subscribeCorner(fn:(on:boolean)=>void){cornerListeners.add(fn);return()=>{cornerListeners.delete(fn);};}
export async function hintSeen(){try{return (await AsyncStorage.getItem(HINT_KEY))==='seen';}catch{return true;}}
export async function markHintSeen(){try{await AsyncStorage.setItem(HINT_KEY,'seen');}catch{/* 다음에 한 번 더 보여도 괜찮다 */}}
