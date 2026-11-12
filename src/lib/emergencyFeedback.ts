import {beginEmergencyUnlock,cancelEmergencyUnlock,EMERGENCY_POLICY,emergencyUnlocks,finishEmergencyUnlock} from './emergencyUnlock';
import type {RoutineData} from './routineModel';
import type {FeedbackSaveOptions} from './experienceFeedback';
type Services={update:(fn:(data:RoutineData)=>RoutineData,options?:FeedbackSaveOptions)=>Promise<void>;open:(id:string,minutes:number,penalty:number)=>Promise<{until:number}>;now:()=>number;nativeConfirmed:boolean};
export type EmergencyFeedbackResult={status:'saved'|'duplicate'|'prepare-failed'|'open-failed'|'recovery-required';message:string;until?:number};
/** UI orchestration only. Same begin/native/finish domain functions, no new charges, automatic retry or changed prices. */
export async function executeEmergencyUnlock(input:{id:string;reason:string;nativeUntil?:number},services:Services):Promise<EmergencyFeedbackResult>{
 const {id,reason,nativeUntil}=input,{update,open,now}=services;
 let penalty:number|undefined;
 try{await update(data=>{const next=beginEmergencyUnlock(data,id,reason,now(),nativeUntil);penalty=next!==data&&next.emergencyPending?.id===id?next.emergencyPending.minutes:undefined;return next})}
 catch{return {status:'prepare-failed',message:'열기 준비를 저장하지 못했어요. 기기 해제는 요청하지 않았어요.'}}
 if(penalty===undefined)return {status:'duplicate',message:'이미 처리한 요청이에요. 다시 열거나 차감하지 않았어요.'};
 let opened:{until:number};
 try{opened=await open(id,EMERGENCY_POLICY.minutes,penalty)}
 catch{
  try{await update(data=>cancelEmergencyUnlock(data,id))}
  catch{return {status:'recovery-required',message:'기기 해제와 앱 기록 상태를 확인하지 못했어요. 새 요청 대신 기기 상태를 다시 확인해 주세요.'}}
  return {status:'open-failed',message:'기기 해제 완료를 확인하지 못했어요. 앱 제한 상태를 확인해 주세요.'};
 }
 try{
  let finalized=false;
  await update(data=>{const next=finishEmergencyUnlock(data,id,opened.until,now());finalized=emergencyUnlocks(next).some(row=>row.id===id);return next},{penaltyReason:'긴급 해제',nativeConfirmed:services.nativeConfirmed});
  if(!finalized)return {status:'recovery-required',message:'기기에서 열렸지만 확정 기록을 찾지 못했어요. 새로 열지 말고 기기 상태와 기록 복구를 확인해 주세요.',until:opened.until};
  return {status:'saved',message:'긴급 해제 결과를 저장했어요.',until:opened.until};
 }catch{
  // The phone already opened. Keep the original pending row for its existing native-log reconciliation.
  return {status:'recovery-required',message:'기기에서 열렸지만 앱 기록 저장을 확인하지 못했어요. 새로 열지 말고 기기 상태와 기록 복구를 확인해 주세요.',until:opened.until};
 }
}
