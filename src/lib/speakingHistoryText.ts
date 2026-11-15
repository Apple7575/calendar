import type {ArchiveAttempt} from './speakingArchive';

/** 1.2 MB / 340 KB / 2.1 GB */
export function sizeLabel(bytes:number):string{
 if(bytes>=1024**3)return (bytes/1024**3).toFixed(1)+' GB';
 if(bytes>=1024**2)return (bytes/1024**2).toFixed(1)+' MB';
 return Math.max(0,Math.round(bytes/1024))+' KB';
}
/** 45초 / 2분 / 2분 5초 */
export function durationLabel(seconds:number):string{
 const s=Math.max(0,Math.round(seconds)),m=Math.floor(s/60),r=s%60;
 return m?m+'분'+(r?' '+r+'초':''):r+'초';
}
export const audioBytes=(t:Pick<ArchiveAttempt,'audio'>)=>(t.audio??[]).reduce((n,a)=>n+a.bytes,0);
/** Seconds of the kept recording; falls back to the speaking time when the pieces carry no length. */
export const audioSeconds=(t:Pick<ArchiveAttempt,'audio'|'seconds'>)=>{const known=(t.audio??[]).every(a=>typeof a.seconds==='number');return known&&t.audio?.length?t.audio.reduce((n,a)=>n+(a.seconds??0),0):t.seconds;};
/** 2:10 (녹음 알약 글) */
export const mmss=(seconds:number)=>{const s=Math.max(0,Math.floor(seconds));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
