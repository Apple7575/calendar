import { supabase } from './supabase';
import { RoutineData } from './routineModel';
import { openSavedData,validateRoutineData } from './safeLoad';
import { repairSavedData } from './commitments';

export type RoutineBackup={schema:'routine.backup.v1';userId:string;createdAt:string;data:RoutineData};
const LIMIT=20*1024*1024;
import {BACKUP_KEEP,backupFingerprint,backupsToDelete} from './routineBackupPolicy';
export {AUTO_BACKUP_EVERY_MS,AUTO_BACKUP_RETRY_MS,BACKUP_KEEP,autoBackupDue,backupFingerprint,backupsToDelete} from './routineBackupPolicy';
export const isCloudAccount=(id?:string)=>!!id&&/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(id);
function checkOwner(input:unknown,userId:string):RoutineBackup{
 const b=input as RoutineBackup;
 if(!b||b.schema!=='routine.backup.v1'||b.userId!==userId||!Number.isFinite(Date.parse(b.createdAt)))throw new Error('같은 계정에서 만든 백업 파일인지 확인해 주세요.');
 return b;
}
/** Refuses a backup with any line that fails a check. Used before uploading; opening a backup goes through openBackup. */
export function validateBackup(input:unknown,userId:string):RoutineBackup{
 const b=checkOwner(input,userId);
 // Known build-50 money entries are repaired first, so restoring a backup made then does not fail (see repairSavedData).
 const d=b.data=b.data?repairSavedData(b.data):b.data;
 validateRoutineData(d);
 return b;
}
/** Opens a backup from the cloud or a file: same owner check, but a broken line is set aside instead of refusing it all (S1-08). */
export function openBackup(input:unknown,userId:string,now=new Date()):RoutineBackup{
 const b=checkOwner(input,userId);
 b.data=openSavedData(b.data,now);
 return validateBackup(b,userId);
}
export function makeBackup(data:RoutineData,userId:string):RoutineBackup{
 return validateBackup({schema:'routine.backup.v1',userId,createdAt:new Date().toISOString(),data},userId);
}
async function requireOwner(userId:string){
 const {data,error}=await supabase.auth.getUser();
 if(error||!data.user||data.user.id!==userId)throw new Error('백업할 계정에 다시 로그인해 주세요.');
}
const bucket=()=>supabase.storage.from('diary-photos');
/** 내 루틴 백업 중 최근 keep개만 남긴다(본인 파일만 지울 수 있는 정책 "diary photos delete own"). 실패해도 백업 자체는 성공으로 둔다. */
export async function pruneRoutineBackups(userId:string,keep=BACKUP_KEEP,protect?:string):Promise<number>{
 const folder=`${userId}/routine-backups`,names:string[]=[];
 for(let offset=0;;offset+=100){
  const {data,error}=await bucket().list(folder,{limit:100,offset,sortBy:{column:'name',order:'desc'}});
  if(error)throw new Error(error.message);
  names.push(...(data??[]).map(f=>f.name));
  if(!data||data.length<100)break;
 }
 const doomed=backupsToDelete(names,keep,protect);
 for(let i=0;i<doomed.length;i+=100){
  const {error}=await bucket().remove(doomed.slice(i,i+100).map(n=>`${folder}/${n}`));
  if(error)throw new Error(error.message);
 }
 return doomed.length;
}
/** 올린 백업이 저장소에 실제로 있고 크기가 맞는지 확인한다. 맞을 때만 오래된 백업을 지운다. */
export async function uploadedIntact(userId:string,name:string,bytes:number):Promise<boolean>{
 const {data,error}=await bucket().list(`${userId}/routine-backups`,{limit:10,search:name});
 if(error)return false;
 const file=data?.find(f=>f.name===name);const size=Number((file?.metadata as {size?:unknown}|null|undefined)?.size);
 return !!file&&Number.isFinite(size)&&size===bytes;
}
export type BackupUploadOptions={/** 이 지문과 내용이 같으면 올리지 않고 null을 돌려준다(자동 백업). */skipIfFingerprint?:string|null;onFingerprint?:(fingerprint:string)=>void};
export async function uploadRoutineBackup(data:RoutineData,userId:string,options:BackupUploadOptions={}):Promise<string|null>{
 await requireOwner(userId);
 const backup=makeBackup(data,userId),body=JSON.stringify(backup);
 // 지문은 createdAt을 뺀 data 부분만 본다(키 순서는 makeBackup이 정한다).
 const fingerprint=backupFingerprint(body.slice(body.indexOf('"data":')));
 if(options.skipIfFingerprint&&options.skipIfFingerprint===fingerprint)return null;
 const bytes=new TextEncoder().encode(body).length;
 if(bytes>LIMIT)throw new Error('20MB 이하의 백업만 지원해요.');
 // Immutable snapshots: never overwrite an earlier recovery point.
 const name=`${Date.now()}-${Math.random().toString(36).slice(2,10)}.json`;
 const {error}=await bucket().upload(`${userId}/routine-backups/${name}`,body,{contentType:'application/json',upsert:false});
 if(error)throw new Error(`백업을 저장하지 못했어요: ${error.message}`);
 options.onFingerprint?.(fingerprint);
 // 새 백업이 확인된 뒤에만 정리한다. 확인이 안 되면 기존 백업은 그대로 둔다. 방금 올린 파일은 어떤 경우에도 지우지 않는다.
 if(await uploadedIntact(userId,name,bytes).catch(()=>false))await pruneRoutineBackups(userId,BACKUP_KEEP,name).catch(()=>{/* 다음 백업 때 다시 정리 */});
 return backup.createdAt;
}
export async function latestRoutineBackup(userId:string):Promise<RoutineBackup|null>{
 await requireOwner(userId);
 const {data,error}=await bucket().list(`${userId}/routine-backups`,{limit:1,sortBy:{column:'name',order:'desc'}});
 if(error)throw new Error(`백업 목록을 받지 못했어요: ${error.message}`);
 const file=data?.find(f=>/^\d+-[a-z0-9]+\.json$/.test(f.name));if(!file)return null;
 const {data:signed,error:signError}=await bucket().createSignedUrl(`${userId}/routine-backups/${file.name}`,60);
 if(signError||!signed?.signedUrl)throw new Error('백업을 읽을 권한이 없어요.');
 const response=await fetch(signed.signedUrl);if(!response.ok)throw new Error('백업을 내려받지 못했어요.');
 const body=await response.text();if(body.length>LIMIT)throw new Error('백업 파일이 너무 커요.');
 return openBackup(JSON.parse(body),userId);
}
