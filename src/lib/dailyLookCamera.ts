import type {DailyLookCapture,DailyLookRole} from './dailyLookModel';
export type DailyLookCameraResult={kind:'taken';photo:DailyLookCapture}|{kind:'cancelled'|'unsupported'|'failed'}|{kind:'denied';canAskAgain:boolean};
export type DailyLookCameraPorts={supported:()=>boolean;permission:()=>Promise<{granted:boolean;canAskAgain:boolean}>;request:()=>Promise<{granted:boolean;canAskAgain:boolean}>;take:(role:DailyLookRole)=>Promise<{uri:string;width:number;height:number}|null>;seal:(uri:string)=>Promise<{uri:string;hash:string}>;uuid:()=>string;now:()=>Date};
/** Only a fresh camera result enters this pipeline. No photo-library or evaluation port exists. */
export async function captureDailyLook(role:DailyLookRole,ports:DailyLookCameraPorts,current:()=>boolean):Promise<DailyLookCameraResult>{
  if(!ports.supported())return {kind:'unsupported'};
  try{
    if(!current())return {kind:'cancelled'};
    let permission=await ports.permission();if(!current())return {kind:'cancelled'};
    if(!permission.granted&&permission.canAskAgain){permission=await ports.request();if(!current())return {kind:'cancelled'};}
    if(!permission.granted)return {kind:'denied',canAskAgain:permission.canAskAgain};
    const taken=await ports.take(role);if(!current()||!taken)return {kind:'cancelled'};
    const sealed=await ports.seal(taken.uri);if(!current())return {kind:'cancelled'};
    return {kind:'taken',photo:{...taken,...sealed,captureId:ports.uuid(),capturedAt:ports.now().toISOString()}};
  }catch{return {kind:current()?'failed':'cancelled'};}
}
