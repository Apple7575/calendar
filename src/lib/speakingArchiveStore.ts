import {useEffect,useState} from 'react';
import {emptyArchive,exportMarkdown,parseArchive,type AttemptAudio,type SpeakingArchive} from './speakingArchive';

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
let queue:Promise<unknown>=Promise.resolve();
const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(l=>{try{l();}catch{}});

export function archiveBroken():boolean{return broken;}

export function loadArchive():Promise<SpeakingArchive>{
 if(cache)return Promise.resolve(cache);
 if(!loading)loading=(async()=>{
  let raw:string|null=null;
  try{
   const {File}=fs(),f=new File(archiveDir(),JSON_NAME);
   if(f.exists)raw=await f.text();
  }catch{raw=null;}
  const r=parseArchive(raw);
  broken=r.broken;
  if(r.broken&&raw!==null){ // keep the unreadable file so it is not lost when we save over it
   try{const {File}=fs();new File(archiveDir(),'archive.broken.json').write(raw);}catch{}
  }
  if(!cache)cache=r.archive;
  notify();
  return cache;
 })();
 return loading;
}

function save(a:SpeakingArchive){
 try{
  const {File}=fs(),dir=archiveDir();ensureDir(dir);
  const f=new File(dir,JSON_NAME);if(!f.exists)f.create();
  f.write(JSON.stringify(a));
 }catch{}
}

export function updateArchive(fn:(a:SpeakingArchive)=>SpeakingArchive):Promise<SpeakingArchive>{
 const run=queue.then(async()=>{
  const cur=await loadArchive();
  let next=cur;
  try{next=fn(cur);}catch{next=cur;}
  cache=next;save(next);notify();
  return next;
 });
 queue=run.catch(()=>{});
 return run;
}

export function useSpeakingArchive(){
 const [,setTick]=useState(0);
 useEffect(()=>{
  const l=()=>setTick(t=>t+1);
  listeners.add(l);
  void loadArchive();
  return ()=>{listeners.delete(l);};
 },[]);
 return {archive:cache??EMPTY,ready:cache!==null,update:async(fn:(a:SpeakingArchive)=>SpeakingArchive)=>{await updateArchive(fn);}};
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
 const a=await loadArchive();
 const t=a.attempts.find(x=>x.id===attemptId);
 if(t?.audio){
  const {File}=fs();
  for(const au of t.audio){
   const parts=segments(au.file);if(!parts)continue;
   try{const f=new File(archiveDir(),...parts);if(f.exists)f.delete();}catch{}
  }
 }
 await updateArchive(x=>({...x,attempts:x.attempts.map(y=>{if(y.id!==attemptId)return y;const {audio:_a,...rest}=y;return rest;})}));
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
 const Sharing=sharing();
 if(!(await Sharing.isAvailableAsync()))throw new Error('이 기기에서는 공유를 사용할 수 없어요.');
 const a=await loadArchive();
 const {File,Paths}=fs(),dir=archiveDir();ensureDir(dir);
 const md=new File(dir,MD_NAME);if(!md.exists)md.create();
 md.write(exportMarkdown(a));
 const copy=new File(Paths.cache,'말하기 기록-archive.json');if(!copy.exists)copy.create();
 copy.write(JSON.stringify(a));
 await Sharing.shareAsync(md.uri,{mimeType:'text/markdown',dialogTitle:'말하기 기록 내보내기'});
 await markExported();
}
