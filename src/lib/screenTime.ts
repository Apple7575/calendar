import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

export type ScreenTimeStatus = {
  supportsExtendedMorningRewards?:boolean;supportsEveningRoutinePenalty?:boolean;eveningPenaltyFrom?:string;eveningPenaltyByDay?:Record<string,number>;
  supportsPriorityGate?:boolean;priorityRequired?:boolean;priorityComplete?:boolean;
  policyVersion?:number;supportsStudyUndo?:boolean;supportsOrderBonus?:boolean;supportsFreeStudyRewards?:boolean;supportsHandwritingRewards?:boolean;supportsMinuteHandwriting?:boolean;supportsSpeakingRewards?:boolean;supportsContentRewards?:boolean;supportsPromiseRewards?:boolean;supportsEmergencyUnlock?:boolean;emergencyUntil?:number;emergencyLog?:import('./emergencyUnlock').EmergencyNativeEntry[];penaltyMinutes?:number;debtMinutes?:number;noUseDebtSince?:string;supportsProgressiveWordRewards?:boolean;sleepLocked?:boolean;usingRewards?:boolean;focusUntil?:number;
  /** BL-55: the gate (setUseGate / startPass). */
  supportsUseGate?:boolean;useGate?:boolean;passMinutesLeft?:number;
  /** BL-59: the phone knows when a rest earned by study ends (setRestWindow). */
  supportsRestWindow?:boolean;
  supported: boolean;
  authorized: boolean;
  day: string;
  enabled: boolean;
  selectedApps: number;
  selectedCategories: number;
  selectedWebsites: number;
  grantedMinutes: number;
  consumedMinutes: number;
  morningComplete: boolean;
  locked: boolean;
  lastEvent: string;
  lastEventAt: number;
  rewardMode?: boolean;supportsPlayLog?:boolean;playLogSince?:number;playLog?:import('./playLog').PlayNativeRow[];consumedByDay?:Record<string,number>;
  /** 오늘의 영상: minutes watched inside the app, taken from the balance and the carried debt (setVideoUse). */
  supportsVideoUse?:boolean;videoUseMinutes?:number;videoUseByDay?:Record<string,number>;
  /** 씻기 중 유튜브 (11/19): the allow list and the once-a-day wash window (startWashWindow). washUntil is 0 when closed. */
  supportsWashWindow?:boolean;washUntil?:number;washUsedToday?:boolean;washAllowConfigured?:boolean;washAllowApps?:number;washAllowWebsites?:number;
};

type NativeScreenTime = {
  setPriorityGate(day:string,from:string,complete:boolean):Promise<void>;
  setEveningCompletion(day:string,completeByDeadline:boolean):Promise<void>;
  getStatus(): Promise<ScreenTimeStatus | { supported: false }>;
  requestAuthorization(): Promise<void>;
  selectApps(): Promise<void>;
  enable(): Promise<void>;
  completeMorning(): Promise<void>;
  grantTestTime(): Promise<void>;
  disable(): Promise<void>;
  enableRoutineMode(): Promise<void>;
  startEmergencyUnlock(id:string,minutes:number,penalty:number):Promise<{until:number}>;
  startRewardUse():Promise<void>;pauseRewardUse():Promise<void>;setFocusWindow(until:number):Promise<void>;
  setUseGate(on:boolean):Promise<void>;startPass(minutes:number):Promise<void>;setRestWindow(until:number):Promise<void>;
  setVideoUse(day:string,minutes:number):Promise<void>;
  selectWashApps():Promise<void>;startWashWindow(minutes:number):Promise<WashNativeResult>;endWashWindow():Promise<void>;
  syncRewards(day: string, paid: Record<string, number>): Promise<void>;
  adjustStudyRewards(day:string,previous:Record<string,number>,target:Record<string,number>):Promise<void>;
};

const native = Platform.OS === "ios"
  ? requireOptionalNativeModule<NativeScreenTime>("RoutineScreenTime") : null;

export type ScreenTimeAction = Exclude<keyof NativeScreenTime, "startEmergencyUnlock"|"getStatus" | "syncRewards" | "setFocusWindow" | "adjustStudyRewards" | "setPriorityGate" | "setUseGate" | "startPass" | "setRestWindow" | "setVideoUse" | "selectWashApps" | "startWashWindow" | "endWashWindow" | "setEveningCompletion">;

/** 씻기 중 유튜브: why the phone did not open the window. unsupported = no native build with it (or the web). */
export type WashRefusal='used'|'focus'|'notConfigured'|'notConnected'|'invalid'|'unsupported'|'failed';
type WashNativeResult={ok:boolean;reason?:string;until?:number};
export type WashStartResult={ok:true;until:number}|{ok:false;reason:WashRefusal};
const WASH_REASONS:WashRefusal[]=['used','focus','notConfigured','notConnected','invalid'];
export function hasWashWindow():boolean{return !!native&&typeof native.startWashWindow==="function";}
/** Opens only the allowed apps for the minutes asked (the phone caps at 20, once per routine day). Never throws. */
export async function startWashWindow(minutes:number):Promise<WashStartResult>{
  if(!native||typeof native.startWashWindow!=="function")return {ok:false,reason:'unsupported'};
  try{
    const result=await native.startWashWindow(minutes);
    if(result?.ok&&typeof result.until==="number")return {ok:true,until:result.until};
    const reason=WASH_REASONS.find(r=>r===result?.reason);
    return {ok:false,reason:reason??'failed'};
  }catch{return {ok:false,reason:'failed'};}
}
/** Shields the allowed apps again. Older builds without it: nothing to do. */
export async function endWashWindow():Promise<void>{
  if(!native||typeof native.endWashWindow!=="function")return;
  await native.endWashWindow();
}
/** The picker for the apps left open while washing. Works while the limit is on. */
export async function selectWashApps():Promise<void>{
  if(!native||typeof native.selectWashApps!=="function")throw new Error("이 기능이 포함된 새 아이폰 빌드를 설치해 주세요.");
  await native.selectWashApps();
}

/** BL-55: the device switch for the gate. Older builds without it: nothing to do. */
export async function setScreenTimeUseGate(on:boolean):Promise<void>{
  if(!native||typeof native.setUseGate!=="function")return;
  await native.setUseGate(on);
}
/** BL-55: a pass of N minutes of use after the in-app gate. */
export async function startScreenTimePass(minutes:number):Promise<void>{
  if(!native||typeof native.startPass!=="function")throw new Error("이 기능이 포함된 새 아이폰 빌드를 설치해 주세요.");
  await native.startPass(minutes);
}

/** 오늘의 영상: today's in-app video minutes so far (the phone keeps the larger). Older builds without it: nothing to do. */
export async function setScreenTimeVideoUse(day:string,minutes:number):Promise<void>{
  if(!native||typeof native.setVideoUse!=="function")return;
  await ledgerOperation(()=>native.setVideoUse(day,minutes));
}

export function isScreenTimeInstalled(): boolean {
  return native !== null;
}

export async function getScreenTimeStatus(): Promise<ScreenTimeStatus | null> {
  if (!native) return null;
  const result = await native.getStatus();
  return result.supported ? result as ScreenTimeStatus : null;
}

export async function runScreenTimeAction(action: ScreenTimeAction): Promise<void> {
  if (!native) throw new Error("스크린타임 기능이 포함된 새 아이폰 빌드를 설치해 주세요.");
  if (typeof native[action] !== "function") throw new Error("이 기능이 포함된 새 아이폰 빌드를 설치해 주세요.");
  await native[action]();
}

let ledgerQueue:Promise<void>=Promise.resolve();
function ledgerOperation(action:()=>Promise<void>):Promise<void>{const next=ledgerQueue.catch(()=>{}).then(action);ledgerQueue=next;return next;}
function ledgerOperation2<T>(action:()=>Promise<T>):Promise<T>{const next=ledgerQueue.catch(()=>{}).then(action);ledgerQueue=next.then(()=>undefined,()=>undefined);return next;}
export async function syncRoutineRewards(day: string, paid: Record<string, number>): Promise<void> {
  if (!native?.syncRewards) throw new Error("루틴 연결을 지원하는 새 아이폰 빌드가 필요해요.");
  const status=paid.wordDailyCap===0||paid.morning===20?await native.getStatus():null;
  if(paid.wordDailyCap===0&&(!status||!("supportsProgressiveWordRewards" in status)||!status.supportsProgressiveWordRewards))throw new Error("새 단어 보상을 아이폰 사용 시간에 반영하려면 새 빌드를 설치해 주세요. 학습 적립은 저장되어 있어요.");
  const compatible=paid.morning===20&&(!status||!("supportsExtendedMorningRewards" in status)||!status.supportsExtendedMorningRewards)?{...paid,morning:10}:paid;
  await ledgerOperation(()=>native.syncRewards(day, compatible));
}
export async function syncEveningCompletion(day:string,completeByDeadline:boolean):Promise<void>{
 if(!native?.setEveningCompletion)return;
 await ledgerOperation(()=>native.setEveningCompletion(day,completeByDeadline));
}
export async function adjustStudyRewards(day:string,from:Record<string,number>,to:Record<string,number>):Promise<void>{
 if(!native?.adjustStudyRewards)throw new Error('보상까지 채점 취소하려면 새 아이폰 빌드가 필요해요.');
 await ledgerOperation(()=>native.adjustStudyRewards(day,from,to));
}

/** On the web preview nothing is locked, so it just reports the end. */
export async function startEmergencyUnlock(id:string,minutes:number,penalty:number):Promise<{until:number}>{
 if(Platform.OS==='web')return {until:Date.now()+minutes*60000};
 if(!native?.startEmergencyUnlock)throw new Error('긴급 해제를 지원하는 새 빌드가 필요해요.');
 return ledgerOperation2(()=>native.startEmergencyUnlock(id,minutes,penalty));
}
export async function syncFocusWindow(until:number):Promise<void>{
 if(!native?.setFocusWindow)throw new Error('공부 잠금을 지원하는 새 빌드가 필요해요.');
 await native.setFocusWindow(until);
}
/** BL-59: when a rest earned by study ends, 0 for none. Older builds without it: nothing to do. */
export async function syncRestWindow(until:number):Promise<void>{
 if(!native||typeof native.setRestWindow!=="function")return;
 await native.setRestWindow(until);
}
export async function syncPriorityGate(day:string,from:string,complete:boolean):Promise<void>{
 if(!native?.setPriorityGate)throw new Error('중요한 공부 먼저 잠금은 새 아이폰 빌드가 필요해요.');
 await ledgerOperation(()=>native.setPriorityGate(day,from,complete));
}
