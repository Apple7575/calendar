import {routineDay,withDay,type RoutineData} from './routineModel';

export type EffortStage='partial'|'complete'|'retake';
export type EffortRequest={id:string;day:string;beforeHash:string;afterHash:string};
export type EffortAttempt=EffortRequest&{status:'pending'|'settled'|'canceled';stage?:EffortStage;minutes:0|5|10};
export type EffortPhotos={attempts:EffortAttempt[]};
const HASH=/^[a-f0-9]{64}$/;
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const STAGES=['partial','complete','retake'];

/** A broken deduplication ledger never becomes an empty, payable ledger. */
export function validateEffortPhotos(value:unknown):asserts value is EffortPhotos|undefined{
 if(value===undefined)return;
 const v=value as EffortPhotos;
 if(!v||!Array.isArray(v.attempts)||v.attempts.some(r=>!r||typeof r.id!=='string'||!r.id||!DAY.test(r.day)||!HASH.test(r.beforeHash)||!HASH.test(r.afterHash)||r.beforeHash===r.afterHash||!['pending','settled','canceled'].includes(r.status)||![0,5,10].includes(r.minutes)||(r.status!=='settled'&&r.minutes!==0)||(r.status==='settled'&&!STAGES.includes(r.stage??''))||(r.stage==='retake'&&r.minutes!==0)))throw new Error('청소 사진 기록을 확인해 주세요.');
 if(new Set(v.attempts.map(r=>r.id)).size!==v.attempts.length)throw new Error('청소 사진 시도 기록이 겹쳐요.');
 const hashes=v.attempts.flatMap(r=>[r.beforeHash,r.afterHash]);
 if(new Set(hashes).size!==hashes.length)throw new Error('이미 쓴 청소 사진이에요.');
 const totals=new Map<string,number>();
 for(const r of v.attempts){
  const before=totals.get(r.day)??0,target=r.stage==='complete'?10:r.stage==='partial'?5:0;
  const expected=r.status==='settled'?Math.max(0,target-before):0;
  if(r.minutes!==expected)throw new Error('청소 사진 지급 기록을 확인해 주세요.');
  const total=before+r.minutes;if(total>10)throw new Error('청소 사진 하루 기록을 확인해 주세요.');totals.set(r.day,total);
 }
}
function attempts(data:RoutineData){
 if(data.setAside?.some(r=>r.where.startsWith('effortPhotos')))throw new Error('청소 사진 기록 확인이 필요해요. 추가 지급은 잠시 멈춰요.');
 validateEffortPhotos(data.effortPhotos);return data.effortPhotos?.attempts??[];
}
export function effortPhotoMinutes(data:RoutineData,day:string):number{
 try{return attempts(data).filter(r=>r.day===day).reduce((n,r)=>n+r.minutes,0);}catch{return 0;}
}
export const effortPhotoDayBonus=(day:{bonus?:{effortPhoto?:number}}|undefined)=>[5,10].includes(day?.bonus?.effortPhoto??0)?day!.bonus!.effortPhoto!:0;

/** Save this reservation before the request. Hashes are retained across days; photos and paths are never persisted. */
export function beginEffortPhoto(data:RoutineData,request:EffortRequest,now=Date.now()):RoutineData{
 const rows=attempts(data);
 if(request.day!==routineDay(new Date(now)))throw new Error('새 하루예요. 오늘 사진으로 다시 시작해 주세요.');
 if(effortPhotoMinutes(data,request.day)>=10)throw new Error('오늘 청소 사진 보상 10분을 모두 받았어요.');
 if(rows.some(r=>r.status==='pending'&&r.day===request.day))throw new Error('앞선 사진을 확인하고 있어요.');
 if(rows.some(r=>r.id===request.id||[r.beforeHash,r.afterHash].some(h=>h===request.beforeHash||h===request.afterHash)))throw new Error('이미 쓴 사진이에요. 새로 찍어 주세요.');
 // Yesterday's unfinished calls cannot prevent a fresh day, or be paid by late responses.
 const next={...data,effortPhotos:{attempts:[...rows.map(r=>r.status==='pending'?{...r,status:'canceled' as const}:r),{...request,status:'pending' as const,minutes:0 as const}]}};
 validateEffortPhotos(next.effortPhotos);return next;
}
export function cancelEffortPhoto(data:RoutineData,id:string):RoutineData{
 const rows=attempts(data);
 if(!rows.some(r=>r.id===id&&r.status==='pending'))return data;
 return {...data,effortPhotos:{attempts:rows.map(r=>r.id===id&&r.status==='pending'?{...r,status:'canceled' as const}:r)}};
}
/** An app termination loses the pictures and the request. Keep its hashes, but release its pending slot. */
export function recoverEffortPhotos(data:RoutineData):RoutineData{
 const rows=attempts(data);
 if(!rows.some(r=>r.status==='pending'))return data;
 return {...data,effortPhotos:{attempts:rows.map(r=>r.status==='pending'?{...r,status:'canceled' as const}:r)}};
}
/** Only a stage is accepted. Model-provided amounts, money and text never enter the ledger. */
export function settleEffortPhoto(data:RoutineData,result:{id:string;stage:unknown},now=Date.now()):RoutineData{
 const rows=attempts(data),row=rows.find(r=>r.id===result.id);
 if(!row||row.status!=='pending')return data;
 if(row.day!==routineDay(new Date(now)))return cancelEffortPhoto(data,row.id);
 const stage:EffortStage=result.stage==='partial'||result.stage==='complete'?result.stage:'retake';
 const total=effortPhotoMinutes(data,row.day),target=stage==='complete'?10:stage==='partial'?5:0;
 const minutes=Math.max(0,target-total) as 0|5|10;
 const next={...data,effortPhotos:{attempts:rows.map(r=>r.id===row.id?{...r,status:'settled' as const,stage,minutes}:r)}};
 return withDay(next,row.day,d=>({...d,bonus:{...d.bonus,effortPhoto:total+minutes}}));
}
