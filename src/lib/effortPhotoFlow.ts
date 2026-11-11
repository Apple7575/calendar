import {beginEffortPhoto,cancelEffortPhoto,settleEffortPhoto,type EffortStage} from './effortPhoto';
import type {RoutineData} from './routineModel';

/** Memory only. Never put this object in RoutineData, routes, logs or backups. */
export type EffortPhoto={uri:string;hash:string;base64:string};
export type EffortPhotoInput={id:string;day:string;before:EffortPhoto;after:EffortPhoto;scope?:string};
export type EffortPhotoServices={
 update:(fn:(data:RoutineData)=>RoutineData)=>Promise<void>;
 analyze:(input:EffortPhotoInput,signal:AbortSignal)=>Promise<unknown>;
 discard:(photos:EffortPhoto[])=>Promise<void>;
 now:()=>number;
 isCurrent?:()=>boolean;
};
export const EFFORT_TIMEOUT_MS=20000;
export const effortPhotoUnavailable=async():Promise<never>=>{throw new Error('사진 판정 연결을 준비 중이에요. 보상은 아직 지급하지 않았어요.')};

/** One saved reservation → one response → one saved payout. Every exit erases the local pictures. */
export async function runEffortPhoto(input:EffortPhotoInput,services:EffortPhotoServices):Promise<{stage:EffortStage;minutes:number}>{
 const {update,analyze,discard,now}=services,controller=new AbortController();
 let timer:ReturnType<typeof setTimeout>|undefined,reserved=false;
 try{
  await update(data=>beginEffortPhoto(data,{id:input.id,day:input.day,beforeHash:input.before.hash,afterHash:input.after.hash},now()));reserved=true;
  const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('사진 확인이 늦어지고 있어요. 벌점 없이 다시 찍어 주세요.'));},EFFORT_TIMEOUT_MS)});
  const raw=await Promise.race([analyze(input,controller.signal),timeout]);
  if(!raw||typeof raw!=='object'||(raw as {id?:unknown}).id!==input.id)throw new Error('이번 사진의 답을 확인하지 못했어요. 다시 찍어 주세요.');
  const value=(raw as {stage?:unknown}).stage,stage:EffortStage=value==='partial'||value==='complete'?value:'retake';
  let minutes=0,applied:EffortStage='retake';
  await update(data=>{
   if(services.isCurrent&&!services.isCurrent())return cancelEffortPhoto(data,input.id);
   const next=settleEffortPhoto(data,{id:input.id,stage},now());
   const row=next.effortPhotos?.attempts.find(r=>r.id===input.id);
   if(row?.status==='settled'){minutes=row.minutes;applied=row.stage??'retake';}
   return next;
  });
  return {stage:applied,minutes};
 }catch(error){
  if(reserved)await update(data=>cancelEffortPhoto(data,input.id)).catch(()=>{});
  throw error;
 }finally{
  if(timer)clearTimeout(timer);controller.abort();
  await discard([input.before,input.after]);
 }
}
