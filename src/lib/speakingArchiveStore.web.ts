import {useEffect,useState} from 'react';
import {emptyArchive,type AttemptAudio,type SpeakingArchive} from './speakingArchive';

// 웹 미리보기: 파일 없이 메모리에만 둔다.
export const ARCHIVE_DIR_NAME='말하기 기록';
let cache:SpeakingArchive=emptyArchive();
let queue:Promise<unknown>=Promise.resolve();
const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(l=>{try{l();}catch{}});

export const archiveBroken=():boolean=>false;
export const loadArchive=():Promise<SpeakingArchive>=>Promise.resolve(cache);
export function updateArchive(fn:(a:SpeakingArchive)=>SpeakingArchive):Promise<SpeakingArchive>{
 const run=queue.then(()=>{try{cache=fn(cache);}catch{}notify();return cache;});
 queue=run.catch(()=>{});
 return run;
}
export function useSpeakingArchive(){
 const [,setTick]=useState(0);
 useEffect(()=>{const l=()=>setTick(t=>t+1);listeners.add(l);return ()=>{listeners.delete(l);};},[]);
 return {archive:cache,ready:true,update:async(fn:(a:SpeakingArchive)=>SpeakingArchive)=>{await updateArchive(fn);}};
}
export const keepAudio=async(_id:string,_day:string,_uris:string[]):Promise<AttemptAudio[]>=>[];
export const audioUri=(_file:string):string|null=>null;
export const deleteAudio=async(_id:string):Promise<void>=>{};
export const storageUsage=async()=>({textBytes:0,audioBytes:0,audioCount:0,freeBytes:null as number|null});
export const markExported=async():Promise<void>=>{};
export const exportArchive=async():Promise<void>=>{throw new Error('웹 미리보기에서는 내보낼 수 없어요.');};
