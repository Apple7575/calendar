import {Platform} from 'react-native';
import {addDays} from './dateUtils';
import {routineDay,type RoutineData} from './routineModel';

/**
 * BL-81 (#62, Diana design/desk-photo; Sophie's privacy rules 11/9): one photo of tomorrow's desk, taken at night and seen before the first focus.
 * It is one fixed file in the app's documents, so it stays on this phone and in the iPhone's own backup. It never goes into the routine record,
 * our server, the photo library, notifications or widgets. Whether it exists is read from the file: no file shows no photo, and one that comes back from an iPhone restore falls under the same date rule.
 * One rule removes it, used or not: opening the app two routine days after it was taken. On the web it is kept in memory only, for the preview.
 */
export type DeskPhoto={uri:string;takenAt:number};
export type DeskPhotoStage='tonight'|'morning'|'expired';
const FOLDER='desk-photo',NAME='tomorrow.jpg';
const onWeb=()=>Platform.OS==='web';
let webPhoto:DeskPhoto|null=null;

type FS=typeof import('expo-file-system');
const fs=():FS=>require('expo-file-system');
function target(){const {Directory,File,Paths}=fs(),dir=new Directory(Paths.document,FOLDER);return {dir,file:new File(dir,NAME)};}

export function deskPhotoStage(takenDay:string,today:string):DeskPhotoStage{
 if(takenDay===today)return 'tonight';
 return addDays(takenDay,1)===today?'morning':'expired';
}
export const deskPhotoDay=(photo:DeskPhoto)=>routineDay(new Date(photo.takenAt));

/** The file's address carries its time, because the name never changes and a retaken photo must not be drawn from image memory. */
export function readDeskPhoto():DeskPhoto|null{
 if(onWeb())return webPhoto;
 try{const {file}=target();if(!file.exists)return null;const takenAt=file.modificationTime??0;return {uri:`${file.uri}?v=${takenAt}`,takenAt};}catch{return null;}
}
/** Moves a finished picture into place; the earlier photo is replaced. */
export function keepDeskPhoto(takeUri:string,now=Date.now()){
 if(onWeb()){webPhoto={uri:takeUri,takenAt:now};return;}
 const {dir,file}=target(),{File}=fs();
 dir.create({intermediates:true,idempotent:true});
 if(file.exists)file.delete();
 new File(takeUri).move(file);
}
export function deleteDeskPhoto(){
 webPhoto=null;
 if(onWeb())return;
 try{const {file}=target();if(file.exists)file.delete();}catch{}
}
/** The camera and the resize each leave a file in the cache folder; neither may stay. */
export function discardDeskTake(uri:string){
 if(onWeb())return;
 try{const {File}=fs(),f=new File(uri);if(f.exists)f.delete();}catch{}
}
/** Runs when the app opens. */
export function pruneDeskPhoto(today=routineDay()){
 const photo=readDeskPhoto();
 if(photo&&deskPhotoStage(deskPhotoDay(photo),today)==='expired')deleteDeskPhoto();
}

/** True until the first focus of the routine day has started, whether it is still running or already saved. */
export function deskPhotoFirstFocusAhead(data:RoutineData,today:string){
 const startedToday=(iso?:string)=>{const t=iso?Date.parse(iso):NaN;return Number.isFinite(t)&&routineDay(new Date(t))===today;};
 return !startedToday(data.bookTimer?.startedAt)&&!(data.bookSessions??[]).some(s=>startedToday(s.startedAt));
}
