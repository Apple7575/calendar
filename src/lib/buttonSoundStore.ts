export const BUTTON_SOUNDS = [
  {id:'soft-click',name:'소프트 클릭'},
  {id:'wood-tap',name:'나무 톡'},
  {id:'soft-pop',name:'말랑 팝'},
  {id:'paper-tick',name:'종이 틱'},
  {id:'glass-soft',name:'유리 한 점'},
  {id:'low-tap',name:'낮은 탭'},
  {id:'tiny-bubble',name:'작은 방울'},
  {id:'two-note',name:'두 음 톡톡'},
] as const;
export type ButtonSoundId = typeof BUTTON_SOUNDS[number]['id'];
export type ButtonSoundVolume = 'veryQuiet'|'quiet';
export type ButtonSoundPreference = Readonly<{soundId:ButtonSoundId|null;volume:ButtonSoundVolume}>;
export const OFF_BUTTON_SOUND:ButtonSoundPreference = Object.freeze({soundId:null,volume:'quiet'});
type Snapshot = Readonly<{loaded:boolean;error:string|null;preference:ButtonSoundPreference}>;
const INITIAL:Snapshot = Object.freeze({loaded:false,error:null,preference:OFF_BUTTON_SOUND});
export function validButtonSound(value:unknown):value is ButtonSoundPreference {
  if(!value||typeof value!=='object')return false;
  const p=value as ButtonSoundPreference;
  return (p.soundId===null||BUTTON_SOUNDS.some(s=>s.id===p.soundId))&&(p.volume==='quiet'||p.volume==='veryQuiet');
}
type Storage = {getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<void>};

/** Device-local, account-scoped; deliberately excluded from RoutineData, cloud and backup. */
export function createButtonSoundStore(storage:Storage) {
  type Entry={snapshot:Snapshot;load?:Promise<void>;generation:number;scope:number;writes:Promise<void>;listeners:Set<()=>void>};
  const entries=new Map<string,Entry>();
  const entry=(account:string)=>{
    let value=entries.get(account);
    if(!value){value={snapshot:INITIAL,generation:0,scope:0,writes:Promise.resolve(),listeners:new Set()};entries.set(account,value)}
    return value;
  };
  const key=(account:string)=>`routine.button-sound.v1.${encodeURIComponent(account)}`;
  const publish=(e:Entry,snapshot:Snapshot)=>{e.snapshot=snapshot;e.listeners.forEach(fn=>fn())};
  const load=(account:string):Promise<void>=>{
    if(!account)return Promise.resolve();
    const e=entry(account);
    if(e.snapshot.loaded&&!e.snapshot.error)return Promise.resolve();
    if(e.load)return e.load;
    const generation=e.generation;
    return e.load=(async()=>{
      try {
        const raw=await storage.getItem(key(account));
        let parsed:unknown;try{parsed=raw?JSON.parse(raw):null}catch{parsed=null}
        if(e.generation===generation)publish(e,{loaded:true,error:null,preference:validButtonSound(parsed)?Object.freeze({soundId:parsed.soundId,volume:parsed.volume}):OFF_BUTTON_SOUND});
      } catch {
        if(e.generation===generation)publish(e,{loaded:true,error:'버튼 소리 설정을 읽지 못했어요. 다시 시도해 주세요.',preference:OFF_BUTTON_SOUND});
      }
    })().finally(()=>{if(e.generation===generation)e.load=undefined});
  };
  const invalidate=(account:string)=>{if(account){const e=entry(account);e.generation++;e.load=undefined;publish(e,INITIAL)}};
  return {
    read:(account:string):Snapshot=>account?entry(account).snapshot:INITIAL,
    subscribe:(account:string,listener:()=>void)=>{const e=entry(account);e.listeners.add(listener);return()=>{e.listeners.delete(listener)}},
    load,
    invalidate,
    openScope:(account:string)=>{
      const e=entry(account),scope=++e.scope;
      invalidate(account);
      const generation=e.generation;
      // A previous save already in flight can finish on disk; read only after it settles.
      const ready=e.writes.catch(()=>{}).then(()=>e.generation===generation?load(account):undefined);
      return {ready,close:()=>{if(e.scope===scope){e.scope++;invalidate(account)}}};
    },
    save:(account:string,preference:ButtonSoundPreference):Promise<void>=>{
      if(!account||!validButtonSound(preference))return Promise.reject(new Error('계정과 소리 선택을 확인해 주세요.'));
      const e=entry(account),next=Object.freeze({soundId:preference.soundId,volume:preference.volume}),generation=e.generation;
      if(e.snapshot.error)return Promise.reject(new Error(e.snapshot.error));
      const operation=e.writes.catch(()=>{}).then(async()=>{
        await load(account);
        if(e.generation!==generation)throw new Error('계정이 바뀌었어요. 다시 설정해 주세요.');
        if(e.snapshot.error)throw new Error(e.snapshot.error);
        await storage.setItem(key(account),JSON.stringify(next));
        if(e.generation===generation)publish(e,{loaded:true,error:null,preference:next});
      });
      e.writes=operation;return operation;
    },
  };
}
