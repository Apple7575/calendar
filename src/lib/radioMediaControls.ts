import {requireOptionalNativeModule} from 'expo';
import {Platform} from 'react-native';

export type RadioMediaCommand='play'|'pause'|'toggle'|'next'|'previous'|'stop';
export type RadioMediaState={status:'idle'|'playing'|'paused';playing:boolean;loading:boolean;title:string;episode:string;index:number;total:number;rate:number};
export type RadioMediaHandlers=Record<Exclude<RadioMediaCommand,'toggle'>,()=>Promise<boolean>>;
type CommandEvent={sessionId:string;commandId:string;command:RadioMediaCommand|'cancel'};
export type RadioMediaNative={sync(payload:string|null):Promise<void>;completeCommand(sessionId:string,commandId:string,success:boolean):Promise<void>;addListener(name:'onCommand',fn:(event:CommandEvent)=>void):{remove():void}};
export type RadioMediaSession={supported:boolean;ready:Promise<void>;update(state:RadioMediaState):void;clear():void};

/** One app-wide owner, independent of screen lifetime. Native commands reach the existing AV engine. */
export function createRadioMediaHub(native:RadioMediaNative|null){
 let generation=0,revision=0,active:RadioMediaSession|null=null,output:Promise<unknown>=Promise.resolve();
 const boot=Math.random().toString(36).slice(2);
 let stopPrevious:(()=>Promise<boolean>)|null=null;
 const send=(payload:string|null)=>{
  const version=++revision;
  output=output.catch(()=>{}).then(()=>{if(version===revision)return native?.sync(payload)}).catch(()=>{});
 };
 return {open(owner:'long-radio'|'commute-radio',handlers:RadioMediaHandlers):RadioMediaSession{
  // Invalidate the previous owner before subscribing. Its retained callback or pending update cannot win back control.
  const previous=active?stopPrevious:null;
  active?.clear();
  let ready=Promise.resolve();
  if(previous){try{ready=previous().then(stopped=>{if(!stopped)throw Error('Previous radio could not stop')})}catch{ready=Promise.reject(Error('Previous radio could not stop'))}}
  // The caller awaits ready before starting audio; failure must prevent overlapping engines.
  void ready.catch(()=>{});
  const epoch=++generation,sessionId=`${owner}:${epoch}:${boot}`;
  // Task R: only the long radio keeps 'next' on during a load (its engine cancels the load). The commute radio keeps the old rule.
  const nextWhileLoading=owner==='long-radio';
  // 긴 라디오의 ⏮은 첫 문장에서도 쓸 수 있다(2초 넘게 들었으면 지금 문장 처음부터). 출근 라디오는 예전 그대로.
  const previousAtStart=owner==='long-radio';
  let state:RadioMediaState|null=null,subscription:{remove():void}|undefined;
  const pending=new Set<string>(),seen=new Set<string>(),requests=new Map<string,string>(),cancelled=new Set<string>();
  const session:RadioMediaSession={supported:!!native,ready,
   update(next){
    if(active!==session)return;
    state=next;
    if(next.status==='idle'||next.total<=0){session.clear();return}
    if(!session.supported)return;
    send(JSON.stringify({sessionId,...next,playing:next.status==='playing'&&next.playing&&!next.loading,
     canPrevious:!next.loading&&(previousAtStart||next.index>0),canNext:(nextWhileLoading||!next.loading)&&next.index+1<next.total}));
    // Task R: 'next' stays on while a sentence loads; pressing it drops that load and moves on.
   },
   clear(){
    if(active!==session)return;
    active=null;try{subscription?.remove()}catch{}subscription=undefined;state=null;send(null);
   },
  };
  active=session;
  stopPrevious=handlers.stop;
  const receive=({sessionId:id,commandId,command:requested}:CommandEvent)=>{
   if(active!==session||id!==sessionId||!state)return;
   if(requested==='cancel'){
    const command=requests.get(commandId);if(!command)return;
    cancelled.add(commandId);requests.delete(commandId);pending.delete(command);
    // Native timed out. Invalidate an unfinished start/seek instead of letting it autoplay later.
    try{void handlers.pause().catch(()=>{})}catch{}
    return;
   }
   if(typeof commandId!=='string'||seen.has(commandId))return;
   seen.add(commandId);
   // Native generates unique request IDs; retain only a bounded replay window.
   if(seen.size>256)seen.delete(seen.values().next().value!);
   const complete=(success:boolean)=>{
    const stillOwned=active===session||(requested==='stop'&&active===null&&generation===epoch);
    try{void native?.completeCommand(id,commandId,stillOwned&&!cancelled.has(commandId)&&success).catch(()=>{})}catch{}
   };
   const command=requested==='toggle'?(state.status==='playing'?'pause':'play'):requested;
   // A second 'next' while one is still loading is allowed: the engine cancels the first (its result is reported false).
   if(!['play','pause','next','previous','stop'].includes(command)||(pending.has(command)&&!(command==='next'&&nextWhileLoading))){complete(false);return}
   if(command==='play'&&state.status!=='paused'){complete(false);return}
   if(command==='pause'&&state.status!=='playing'){complete(false);return}
   if(command==='next'&&nextWhileLoading){if(state.index+1>=state.total){complete(false);return}}
   else if(command==='next'||command==='previous'){
    if(state.loading||pending.has('next')||pending.has('previous')||
     (command==='next'?state.index+1>=state.total:state.index<=0&&!previousAtStart)){complete(false);return}
   }
   // Pause/stop are not queued behind a pending load: they must cancel its engine token immediately.
   pending.add(command);requests.set(commandId,command);
   const finished=()=>{requests.delete(commandId);if(!Array.from(requests.values()).includes(command))pending.delete(command);cancelled.delete(commandId)};
   try{Promise.resolve(handlers[command as keyof RadioMediaHandlers]()).then(success=>complete(success===true),()=>complete(false)).finally(finished)}
   catch{finished();complete(false)}
  };
  try{subscription=native?.addListener('onCommand',receive)}catch{session.supported=false}
  return session;
 }};
}

let hub:ReturnType<typeof createRadioMediaHub>|undefined;
let bridge:RadioMediaNative|null|undefined;
function nativeBridge(){
 if(bridge!==undefined)return bridge;
 try{bridge=Platform.OS==='ios'?requireOptionalNativeModule<RadioMediaNative>('RoutineRadioMedia'):null}catch{bridge=null}
 return bridge;
}
export const radioMediaSupported=()=>!!nativeBridge();
export function createRadioMediaControls(owner:'long-radio'|'commute-radio',handlers:RadioMediaHandlers){
 hub??=createRadioMediaHub(nativeBridge());
 return hub.open(owner,handlers);
}
