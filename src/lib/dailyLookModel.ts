import { routineDay } from './routineModel';

export type DailyLookRole = 'face'|'outfit';
export type DailyLookCapture = {captureId:string;uri:string;hash:string;width:number;height:number;capturedAt:string};
export type DailyLookDraft = {id:string;day:string;face:DailyLookCapture;outfit:DailyLookCapture};
export type DailyLookPhoto = Omit<DailyLookCapture,'uri'> & {fileName:string};
export type DailyLookSession = {id:string;day:string;createdAt:string;face:DailyLookPhoto;outfit:DailyLookPhoto;duplicateCheck:'exact_bytes_clear';assessment:'not_requested';reward:'not_configured'};
export type DailyLookData = {version:1;sessions:DailyLookSession[]};
/** Future policy is deliberately separate; this feature never calls a reward writer. */
export interface ApprovedDailyLookRewardPort {onApprovedSession(sessionId:string,approvalId:string):Promise<void>}
export const DAILY_LOOK_ROLES:DailyLookRole[]=['face','outfit'];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HASH=/^[0-9a-f]{64}$/;
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const FILE=/^([0-9a-f-]{36})-(face|outfit)-([0-9a-f-]{36})\.jpg$/;
export function dailyLookScope(accountId:string):string {
  if(typeof accountId!=='string'||!accountId.trim()||accountId.length>60) throw new Error('invalid scope');
  return 'u'+Array.from({length:accountId.length},(_,i)=>accountId.charCodeAt(i).toString(16).padStart(4,'0')).join('');
}
export function dailyLookKey(scope:string){assertScope(scope);return `routine.daily-look.v1.${scope}`;}
export function assertScope(scope:string){if(!/^u(?:[0-9a-f]{4}){1,60}$/.test(scope))throw new Error('invalid scope');}
export function validId(value:unknown):value is string{return typeof value==='string'&&UUID.test(value);}
function record(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==='object'&&!Array.isArray(value);}
function iso(value:unknown):value is string{return typeof value==='string'&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;}
function day(value:unknown):value is string {
  if(typeof value!=='string'||!DAY.test(value))return false;
  const date=new Date(`${value}T12:00:00`);return Number.isFinite(date.getTime())&&routineDay(date)===value;
}
function photo(value:unknown,id:string,role:DailyLookRole,sessionDay:string):value is DailyLookPhoto {
  if(!record(value))return false;
  const match=typeof value.fileName==='string'?FILE.exec(value.fileName):null;
  return !!match&&match[1]===id&&match[2]===role&&validId(match[3])&&validId(value.captureId)&&
    typeof value.hash==='string'&&HASH.test(value.hash)&&typeof value.width==='number'&&Number.isInteger(value.width)&&value.width>0&&value.width<=40000&&
    typeof value.height==='number'&&Number.isInteger(value.height)&&value.height>0&&value.height<=40000&&
    iso(value.capturedAt)&&routineDay(new Date(value.capturedAt))===sessionDay&&!('uri' in value);
}
export function parseDailyLook(raw:string|null):DailyLookData {
  if(raw===null)return {version:1,sessions:[]};
  if(raw.length>4_000_000)throw new Error('oversize metadata');
  const data:unknown=JSON.parse(raw);
  if(!record(data)||data.version!==1||!Array.isArray(data.sessions)||data.sessions.length>5000)throw new Error('invalid metadata');
  const ids=new Set<string>(),days=new Set<string>(),captures=new Set<string>(),hashes=new Set<string>();
  for(const s of data.sessions){
    if(!record(s)||!validId(s.id)||!day(s.day)||!iso(s.createdAt)||routineDay(new Date(s.createdAt))!==s.day||
      s.duplicateCheck!=='exact_bytes_clear'||s.assessment!=='not_requested'||s.reward!=='not_configured'||
      !photo(s.face,s.id,'face',s.day)||!photo(s.outfit,s.id,'outfit',s.day)||ids.has(s.id)||days.has(s.day))throw new Error('invalid session');
    ids.add(s.id);days.add(s.day);
    for(const p of [s.face,s.outfit]){
      if(captures.has(p.captureId)||hashes.has(p.hash))throw new Error('duplicate metadata');
      captures.add(p.captureId);hashes.add(p.hash);
    }
  }
  return data as DailyLookData;
}
export function validateDraft(draft:DailyLookDraft,now:Date):void {
  if(!validId(draft.id)||!day(draft.day)||routineDay(now)!==draft.day)throw new Error('day changed');
  for(const role of DAILY_LOOK_ROLES){
    const p=draft[role];const fileName=`${draft.id}-${role}-${draft.id}.jpg`;
    // Validate persisted shape without retaining the temporary camera URI.
    const {uri,...rest}=p??{};
    if(!p||typeof uri!=='string'||!uri||!photo({...rest,fileName},draft.id,role,draft.day))throw new Error('invalid capture');
    if(Date.parse(p.capturedAt)>now.getTime())throw new Error('future capture');
  }
  if(draft.face.captureId===draft.outfit.captureId)throw new Error('same capture');
}
export function photoFileName(id:string,role:DailyLookRole,storageId:string){
  if(!validId(id)||!validId(storageId))throw new Error('invalid id');return `${id}-${role}-${storageId}.jpg`;
}
export function assertDailyLookPhoto(id:string,role:DailyLookRole,value:DailyLookPhoto){
  if(!validId(id)||!iso(value.capturedAt)||!photo(value,id,role,routineDay(new Date(value.capturedAt))))throw new Error('invalid photo reference');
}
