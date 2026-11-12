import { assertScope, DAILY_LOOK_ROLES, dailyLookKey, dailyLookScope, parseDailyLook, photoFileName, validateDraft, type DailyLookData, type DailyLookDraft, type DailyLookPhoto, type DailyLookSession } from './dailyLookModel';
export type DailyLookErrorCode='locked'|'read'|'stale'|'day'|'duplicate'|'already_saved'|'save';
export class DailyLookError extends Error {constructor(public readonly code:DailyLookErrorCode){super(code);this.name='DailyLookError';}}
export type DailyLookPorts={read:(key:string)=>Promise<string|null>;write:(key:string,value:string)=>Promise<void>;copy:(scope:string,source:string,fileName:string)=>Promise<void>;uuid:()=>string;now:()=>Date};
// Shared by all owners/repository instances, so remounts and A→B→A cannot fork a key queue.
const queues=new Map<string,Promise<unknown>>();
function queued<T>(key:string,run:()=>Promise<T>):Promise<T>{
  const previous=queues.get(key)??Promise.resolve();const next=previous.catch(()=>undefined).then(run);queues.set(key,next);
  void next.finally(()=>{if(queues.get(key)===next)queues.delete(key);}).catch(()=>undefined);return next;
}
function current(check:()=>boolean){if(!check())throw new DailyLookError('stale');}
export function createDailyLookStore(ports:DailyLookPorts){
  return {owner(accountId:string){
    const scope=dailyLookScope(accountId),key=dailyLookKey(scope);let readable=false;
    async function read():Promise<DailyLookData>{
      try{return parseDailyLook(await ports.read(key));}catch{readable=false;throw new DailyLookError('read');}
    }
    return {scope,key,
      async load(check:()=>boolean){
        readable=false;current(check);const data=await queued(key,read);current(check);readable=true;return data;
      },
      async save(draft:DailyLookDraft,check:()=>boolean):Promise<DailyLookSession>{
        return queued(key,async()=>{
          current(check);if(!readable)throw new DailyLookError('locked');
          try{validateDraft(draft,ports.now());}catch{throw new DailyLookError('day');}
          const data=await read();current(check);
          const existing=data.sessions.find(s=>s.id===draft.id);
          if(existing){
            if(existing.day===draft.day&&DAILY_LOOK_ROLES.every(role=>existing[role].captureId===draft[role].captureId&&existing[role].hash===draft[role].hash))return existing;
            throw new DailyLookError('duplicate');
          }
          if(data.sessions.some(s=>s.day===draft.day))throw new DailyLookError('already_saved');
          const hashes=new Set(data.sessions.flatMap(s=>[s.face.hash,s.outfit.hash]));
          if(draft.face.hash===draft.outfit.hash||hashes.has(draft.face.hash)||hashes.has(draft.outfit.hash))throw new DailyLookError('duplicate');
          const captures=new Set(data.sessions.flatMap(s=>[s.face.captureId,s.outfit.captureId]));
          if(captures.has(draft.face.captureId)||captures.has(draft.outfit.captureId))throw new DailyLookError('duplicate');
          const saved={} as Record<'face'|'outfit',DailyLookPhoto>;
          try{
            assertScope(scope);
            for(const role of DAILY_LOOK_ROLES){
              current(check);const {uri,...photo}=draft[role];const fileName=photoFileName(draft.id,role,ports.uuid());
              await ports.copy(scope,uri,fileName);current(check);saved[role]={...photo,fileName};
            }
            current(check);validateDraft(draft,ports.now());
            const session:DailyLookSession={id:draft.id,day:draft.day,createdAt:ports.now().toISOString(),face:saved.face,outfit:saved.outfit,duplicateCheck:'exact_bytes_clear',assessment:'not_requested',reward:'not_configured'};
            const value=JSON.stringify({version:1,sessions:[...data.sessions,session]});parseDailyLook(value);
            await ports.write(key,value);current(check);return session;
          }catch(error){if(error instanceof DailyLookError)throw error;throw new DailyLookError('save');}
        });
      }
    };
  }};
}
export type DailyLookOwner=ReturnType<ReturnType<typeof createDailyLookStore>['owner']>;
