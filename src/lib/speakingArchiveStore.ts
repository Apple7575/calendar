import {useEffect,useState} from 'react';
import {addMissingRecords,emptyArchive,exportMarkdown,migrateRecords,parseArchive,type AttemptAudio,type SpeakingArchive} from './speakingArchive';
import type {SpeakingRecord} from './speaking';

/**
 * 말하기 기록 보관함: 앱 문서 폴더의 '말하기 기록' 폴더에 archive.json과 녹음 WAV를 둔다.
 * 파일 앱에서 폴더가 보이고(UIFileSharingEnabled), 거기서 SSD로 옮길 수 있다.
 */
export const ARCHIVE_DIR_NAME='말하기 기록';
const JSON_NAME='archive.json';
const MD_NAME='말하기 기록.md';
const AUDIO_DIR='녹음';

type FS=typeof import('expo-file-system');
const fs=():FS=>require('expo-file-system');
const sharing=():typeof import('expo-sharing')=>require('expo-sharing');

const archiveDir=()=>{const {Directory,Paths}=fs();return new Directory(Paths.document,ARCHIVE_DIR_NAME);};
const ensureDir=(d:{create:(o?:any)=>void})=>{d.create({intermediates:true,idempotent:true});};

let cache:SpeakingArchive|null=null;
let loading:Promise<SpeakingArchive>|null=null;
let broken=false;
let saveBlocked=false; // couldn't back up an unreadable archive.json: never save over it this session
let saveFailed=false;
let recoveredFromBak=false; // archive.json was corrupt and archive.json.bak was used: keep the good .bak until archive.json is rewritten

let queue:Promise<unknown>=Promise.resolve();
const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(l=>{try{l();}catch{}});

export function archiveBroken():boolean{return broken;}
export function archiveSaveBlocked():boolean{return saveBlocked;}
/** true after the last save failed, false after a save succeeds */
export function archiveSaveFailed():boolean{return saveFailed;}

/** copy the unreadable file to a new archive.broken-<time>.json (never overwrites an older backup) */
function backupBroken(src:{copy:(to:any)=>void}):boolean{
 try{
  const {File}=fs(),dir=archiveDir();ensureDir(dir);
  const stamp=Date.now();
  for(let i=0;i<1000;i++){
   const dest=new File(dir,`archive.broken-${stamp}${i?'-'+i:''}.json`);
   if(dest.exists)continue;
   src.copy(dest);return true;
  }
 }catch{}
 return false;
}

export function loadArchive():Promise<SpeakingArchive>{
 if(cache)return Promise.resolve(cache);
 if(!loading)loading=(async()=>{
  let raw:string|null=null,failed=false,src:any=null,bakFile:any=null;
  try{
   const {File}=fs(),dir=archiveDir(),f=new File(dir,JSON_NAME),bak=new File(dir,BAK_NAME);
   bakFile=bak;
   if(f.exists){
    src=f;
    try{raw=await f.text();}catch{failed=true;}
   }else if(bak.exists){ // a save was interrupted between the two moves: recover the previous copy
    src=bak;
    try{raw=await bak.text();}catch{failed=true;}
   }
  }catch{failed=true;}
  let r=failed?{archive:emptyArchive(),broken:true}:parseArchive(raw);
  broken=r.broken;
  if(r.broken){
   saveBlocked=!(src&&backupBroken(src));
   // archive.json unreadable: the previous good copy from the atomic save may still be fine
   if(bakFile&&src!==bakFile){
    try{
     if(bakFile.exists){
      const b=parseArchive(await bakFile.text());
      if(!b.broken){r=b;broken=false;recoveredFromBak=!saveBlocked;if(recoveredFromBak)save(r.archive);} // rewrite archive.json once, so the corrupt file is not backed up again every launch
     }
    }catch{}
   }
   // no usable .bak: start empty but remember that (and when) the unreadable file was set aside
   if(r.broken&&!saveBlocked)r={...r,archive:{...r.archive,recoveredBrokenAt:new Date().toISOString()}};
  }
  if(!cache)cache=r.archive;
  notify();
  return cache;
 })();
 return loading;
}

const BAK_NAME='archive.json.bak';
function save(a:SpeakingArchive):boolean{
 if(saveBlocked){saveFailed=true;return false;}
 try{
  const {File}=fs(),dir=archiveDir();ensureDir(dir);
  const f=new File(dir,JSON_NAME),tmp=new File(dir,JSON_NAME+'.tmp'),bak=new File(dir,BAK_NAME);
  if(tmp.exists)tmp.delete();
  tmp.create();tmp.write(JSON.stringify(a));
  if(recoveredFromBak){ // archive.json is the corrupt file (already backed up): keep the good .bak
   if(f.exists)f.delete();
   tmp.move(new File(dir,JSON_NAME));recoveredFromBak=false;
  }else if(f.exists){
   if(bak.exists)bak.delete();
   f.move(bak);
   try{tmp.move(new File(dir,JSON_NAME));}
   catch(e){try{bak.move(new File(dir,JSON_NAME));}catch{}throw e;}
  }else tmp.move(f);
  saveFailed=false;return true;
 }catch{saveFailed=true;return false;}
}

function runUpdate(fn:(a:SpeakingArchive)=>SpeakingArchive,revertOnFail=false):Promise<{archive:SpeakingArchive;saved:boolean}>{
 const run=queue.then(async()=>{
  const cur=await loadArchive();
  let next=cur;
  try{next=fn(cur);}catch{next=cur;}
  if(next===cur)return {archive:cur,saved:true}; // nothing changed: no rewrite
  const saved=save(next);
  cache=revertOnFail&&!saved?cur:next;notify();
  return {archive:cache,saved};
 });
 queue=run.catch(()=>{});
 return run;
}
export function updateArchive(fn:(a:SpeakingArchive)=>SpeakingArchive):Promise<SpeakingArchive>{
 return runUpdate(fn).then(r=>r.archive);
}

let migrateRun:Promise<void>|null=null;
/**
 * Copies the routine's speakingRecords into the archive once per app run (and once ever: migratedAt).
 * Queued like any update, so a session write that comes later always sees the moved records.
 * Call only after the routine data is ready.
 */
export function ensureSpeakingArchiveMigrated(records:SpeakingRecord[]):Promise<void>{
 if(migrateRun)return migrateRun;
 const run=queue.then(async()=>{
  const cur=await loadArchive();if(cur.migratedAt)return; // no rewrite of a big file on every launch
  const next=migrateRecords(cur,records,new Date().toISOString());
  cache=next;save(next);notify();
 });
 queue=run.catch(()=>{});
 migrateRun=run.catch(()=>{});
 return migrateRun;
}
/** A session write: any routine record the archive is missing goes in first, so a patch by id never lands on nothing. */
export function updateArchiveWith(records:SpeakingRecord[],fn:(a:SpeakingArchive)=>SpeakingArchive):Promise<SpeakingArchive>{
 return updateArchive(a=>fn(addMissingRecords(a,records)));
}

const updateVoid=async(fn:(a:SpeakingArchive)=>SpeakingArchive)=>{await updateArchive(fn);};
export function useSpeakingArchive(){
 const [,setTick]=useState(0);
 useEffect(()=>{
  const l=()=>setTick(t=>t+1);
  listeners.add(l);
  void loadArchive();
  return ()=>{listeners.delete(l);};
 },[]);
 return {archive:cache??EMPTY,ready:cache!==null,update:updateVoid};
}
const EMPTY=emptyArchive();

const DAY=/^\d{4}-\d{2}-\d{2}$/;
const SAFE_ID=/^[A-Za-z0-9_-]{1,80}$/;
/** relative path inside the archive folder -> segments, or null if it could escape */
function segments(file:string):string[]|null{
 if(!file||file.startsWith('/')||file.includes('\\')||file.includes(':'))return null;
 const parts=file.split('/');
 if(parts.some(p=>!p||p==='.'||p==='..'))return null;
 return parts;
}

export async function keepAudio(attemptId:string,day:string,tempUris:string[]):Promise<AttemptAudio[]>{
 if(!SAFE_ID.test(attemptId)||!DAY.test(day))return [];
 const out:AttemptAudio[]=[];
 try{
  const {Directory,File}=fs(),dayDir=new Directory(archiveDir(),AUDIO_DIR,day);
  ensureDir(dayDir);
  for(let i=0;i<tempUris.length;i++){
   try{
    const src=new File(tempUris[i]);if(!src.exists)continue;
    const name=`${attemptId}-${i+1}.wav`,dest=new File(dayDir,name);
    if(dest.exists)dest.delete();
    src.move(dest);
    out.push({file:`${AUDIO_DIR}/${day}/${name}`,bytes:dest.size});
   }catch{}
  }
 }catch{}
 return out;
}

export function audioUri(file:string):string|null{
 const parts=segments(file);if(!parts)return null;
 try{
  const {File}=fs();
  return new File(archiveDir(),...parts).uri;
 }catch{return null;}
}

export async function deleteAudio(attemptId:string):Promise<void>{
 const files:string[][]=[];
 const r=await runUpdate(x=>({...x,attempts:x.attempts.map(y=>{
  if(y.id!==attemptId)return y;
  for(const au of y.audio??[]){
   const parts=segments(au.file);if(!parts||parts[0]!==AUDIO_DIR||parts.length<2)continue;
   files.push(parts);
  }
  const {audio:_a,...rest}=y;return rest;
 })}),true);
 if(!r.saved)throw new Error('기록을 저장하지 못했어요.'); // files stay: the archive still lists them
 const {File}=fs();
 for(const parts of files){try{const f=new File(archiveDir(),...parts);if(f.exists)f.delete();}catch{}}
}

export async function storageUsage(){
 const a=await loadArchive();
 let textBytes=0,freeBytes:number|null=null;
 try{const {File}=fs(),f=new File(archiveDir(),JSON_NAME);if(f.exists)textBytes=f.size;}catch{}
 let audioBytes=0,audioCount=0;
 for(const t of a.attempts)for(const au of t.audio??[]){audioBytes+=au.bytes;audioCount++;}
 try{const v=fs().Paths.availableDiskSpace;if(typeof v==='number'&&Number.isFinite(v))freeBytes=v;}catch{}
 return {textBytes,audioBytes,audioCount,freeBytes};
}

export async function markExported():Promise<void>{
 const at=new Date().toISOString();
 await updateArchive(a=>({...a,lastExportAt:at}));
}

export async function exportArchive():Promise<void>{
 await loadArchive();
 if(broken)throw new Error('기록 파일을 읽지 못해 내보낼 수 없어요. 파일 앱에서 말하기 기록 폴더를 직접 옮겨 주세요.');
 const Sharing=sharing();
 if(!(await Sharing.isAvailableAsync()))throw new Error('이 기기에서는 공유를 사용할 수 없어요.');
 const a=await loadArchive();
 const {File,Paths}=fs(),dir=archiveDir();ensureDir(dir);
 const md=new File(dir,MD_NAME);if(!md.exists)md.create();
 md.write(exportMarkdown(a));
 const copy=new File(Paths.cache,'말하기 기록-archive.json');if(!copy.exists)copy.create();
 copy.write(JSON.stringify(a));
 // iOS shareAsync also resolves when the person cancels the sheet, so lastExportAt can't prove a real export.
 await Sharing.shareAsync(md.uri,{mimeType:'text/markdown',dialogTitle:'말하기 기록 내보내기'});
 // one file per share sheet: the json (full data, re-importable) follows once the first sheet closed
 await Sharing.shareAsync(copy.uri,{mimeType:'application/json',dialogTitle:'말하기 기록 내보내기 (json)'});
 await markExported();
}
