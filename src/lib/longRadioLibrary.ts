export type RadioProgress={sentence:number;positionMs:number;completed:boolean};
type Storage={getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<unknown>};
export const RADIO_LIBRARY_KEY='routine.long-radio.library.v1';
const empty=():RadioProgress=>({sentence:0,positionMs:0,completed:false});
function valid(x:unknown):x is RadioProgress{
 const p=x as RadioProgress;return !!p&&Number.isInteger(p.sentence)&&p.sentence>=0&&Number.isFinite(p.positionMs)&&p.positionMs>=0&&typeof p.completed==='boolean';
}
/** Device-only listening bookmarks. Independent of learning records, backups and rewards. */
export function createRadioLibrary(storage:Storage){
 let entries:Record<string,RadioProgress>={},pending=Promise.resolve(),loaded:Promise<void>|undefined,readable=false;
 const listeners=new Set<()=>void>();let revision=0;
 const notify=()=>{revision++;listeners.forEach(fn=>fn());};
 const load=()=>loaded??(loaded=(async()=>{
  let raw:string|null;
  try{raw=await storage.getItem(RADIO_LIBRARY_KEY);}catch{notify();return;}
  readable=true;
  try{
  const parsed=raw?JSON.parse(raw):null;
  if(parsed?.version===1&&parsed.entries&&typeof parsed.entries==='object')for(const [id,p] of Object.entries(parsed.entries))if(/^ep\d+$/.test(id)&&valid(p))entries[id]=p;
 }catch{/* A damaged bookmark must not block listening. */}notify();
 })().then(()=>{if(!readable)loaded=undefined;}));
 return {load,get:(id:string)=>entries[id]??empty(),snapshot:()=>revision,
  subscribe:(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);};},
  save(id:string,p:RadioProgress){
   const operation=pending.catch(()=>{}).then(async()=>{await load();
    // Listening may open after an I/O error, but an unread library must never be overwritten.
    if(!readable)throw Error('radio progress read failed');
    if(!/^ep\d+$/.test(id)||!valid(p))throw Error('invalid radio progress');
    const next={...entries,[id]:{...p,completed:p.completed||entries[id]?.completed===true}};
    await storage.setItem(RADIO_LIBRARY_KEY,JSON.stringify({version:1,entries:next}));entries=next;notify();
   });pending=operation;return operation;
  }
 };
}
const storage=():Storage=>{const module=require('@react-native-async-storage/async-storage');return module.default??module;};
export const radioLibrary=createRadioLibrary({getItem:key=>storage().getItem(key),setItem:(key,value)=>storage().setItem(key,value)});
