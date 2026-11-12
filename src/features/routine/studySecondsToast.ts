import {getDay,routineDay,type RoutineData} from '../../lib/routineModel';

export type StudySecondsReceipt=Readonly<{day:string;wordId:string;reviewId:string;reps:number;seconds:number;afterTotal:number;eventKey:string;text:string}>;
/** Read an already-computed transaction. Never predicts or grants a reward. */
export function captureStudySecondsReceipt(before:RoutineData,after:RoutineData,day:string,wordId:string):StudySecondsReceipt|null{
 const a=getDay(before,day).gradeBonus,b=getDay(after,day).gradeBonus;
 const seconds=(b?.seconds??0)-(a?.seconds??0);
 if(!Number.isSafeInteger(seconds)||seconds<=0||a?.ids.includes(wordId)||!b?.ids.includes(wordId))return null;
 const event=after.reviewHistory?.at(-1);
 if(!event||event.wordId!==wordId||event.day!==day||event.voidedAt||before.reviewHistory?.some(e=>e.id===event.id)||event.after.reps<=event.before.reps)return null;
 return {day,wordId,reviewId:event.id,reps:event.after.reps,seconds,afterTotal:b.seconds,eventKey:`study-grade:${event.id}:${event.after.reps}`,text:`+${seconds}초 적립`};
}
export function confirmStudySecondsReceipt(receipt:StudySecondsReceipt|null,saved:RoutineData,day:string):StudySecondsReceipt|null{
 if(!receipt||receipt.day!==day)return null;
 const bonus=getDay(saved,day).gradeBonus,event=saved.reviewHistory?.find(e=>e.id===receipt.reviewId);
 return bonus&&bonus.seconds>=receipt.afterTotal&&bonus.ids.includes(receipt.wordId)&&event&&!event.voidedAt&&event.day===day&&event.wordId===receipt.wordId&&event.after.reps===receipt.reps?receipt:null;
}
type Boundary={account:string;day:string;focused:boolean;foreground:boolean};
export function createStudySecondsBoundary(){
 let current:Boundary|null=null,generation=0;
 const live=()=>!!current?.focused&&!!current.foreground;
 return {
  update:(next:Boundary)=>{if(!current||Object.keys(next).some(k=>next[k as keyof Boundary]!==current![k as keyof Boundary]))generation++;current=next},
  capture:()=>live()?generation:null,
  isCurrent:(ticket:number|null,day:string)=>ticket!==null&&ticket===generation&&live()&&current?.day===day,
  dispose:()=>{generation++;current=null},
 };
}
export const studySecondsWordStepTitle=(minutes:number,receipt:StudySecondsReceipt)=>`보상 구간 달성! +${minutes}분 · 채점 ${receipt.text}`;
export const studySecondsCompletionDetail=(detail:string,receipt:StudySecondsReceipt|null)=>receipt?`${detail} · 채점 ${receipt.text}`:detail;
// Export the day reader for the leaf's delayed save callback; it must use the clock at acknowledgement.
export const currentStudyToastDay=()=>routineDay(new Date());
