import {createDailyLookStore} from '../../lib/dailyLookStore';
import {dailyLookScope,parseDailyLook,photoFileName,type DailyLookRole} from '../../lib/dailyLookModel';
import {routineDay} from '../../lib/routineModel';
import type {DailyLookRuntime} from './DailyLookExperience';

export type DailyLookFixtureState='empty'|'permission_denied'|'save_failed'|'saved';
/** Root's private RN harness only. No native imports, accounts, storage, camera or reward calls. */
export function createDailyLookFixture(state:DailyLookFixtureState,photoUris:Record<DailyLookRole,string>){
 const time=new Date(2026,10,12,12),day=routineDay(time),stamp=time.toISOString();let serial=100,raw:string|null=null,failWrite=state==='save_failed';
 const uuid=(n:number)=>`20000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
 const events:{captures:DailyLookRole[];copies:number;writeAttempts:number;writes:number}={captures:[],copies:0,writeAttempts:0,writes:0};
 if(state==='saved'){
   const id=uuid(1),photo=(role:DailyLookRole,n:number)=>({fileName:photoFileName(id,role,uuid(n)),captureId:uuid(n+10),capturedAt:stamp,hash:(role==='face'?'a':'b').repeat(64),width:300,height:400});
   raw=JSON.stringify({version:1,sessions:[{id,day,createdAt:stamp,face:photo('face',2),outfit:photo('outfit',3),duplicateCheck:'exact_bytes_clear',assessment:'not_requested',reward:'not_configured'}]});parseDailyLook(raw);
 }
 const store=createDailyLookStore({read:async()=>raw,write:async(_key,value)=>{events.writeAttempts++;if(failWrite){failWrite=false;throw new Error('synthetic disk failure');}raw=value;events.writes++;},copy:async()=>{events.copies++;},uuid:()=>uuid(serial++),now:()=>new Date(time)});
 const runtime:DailyLookRuntime={owner:store.owner('daily-look-fixture-only'),uuid:()=>uuid(serial++),now:()=>new Date(time),supported:true,
   capture:async(role,current)=>{events.captures.push(role);if(!current())return {kind:'cancelled'};if(state==='permission_denied')return {kind:'denied',canAskAgain:false};return {kind:'taken',photo:{captureId:uuid(serial++),uri:photoUris[role],hash:(role==='face'?'a':'b').repeat(64),width:300,height:400,capturedAt:stamp}};},
   photoUri:(scope,_id,role)=>{if(scope!==dailyLookScope('daily-look-fixture-only'))throw new Error('fixture scope mismatch');return photoUris[role];}
 };
 return {runtime,day,events,preview:true as const};
}
