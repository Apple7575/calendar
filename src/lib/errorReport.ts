import Constants from 'expo-constants';
import {AppState,type AppStateStatus} from 'react-native';
import type AsyncStorageType from '@react-native-async-storage/async-storage';
import {setFeatureErrorReporter,noteFeatureError,type FeatureErrorKind} from './featureErrors';
import {featureSwitches,switchKeys} from './featureSwitches';

/**
 * 오류 기록 (BL-25 ④, 대표님 결정 #26). 앱이 멈추거나 칸막이가 오류를 잡으면 기기에 한 줄 모아 두고, 나중에 Supabase error_events로 보낸다.
 * **보내기는 아직 꺼져 있다(SEND_ENABLED=false).** BL-01·Supabase 가입 끄기·Sophie 리뷰가 끝난 뒤 대표님 확인을 받고 켠다.
 * 보내는 칸: 시각 · 빌드 번호 · 칸 이름 · 종류 · 오류 이름과 메시지 앞 200자 · 그때 꺼져 있던 스위치 이름.
 * 보내지 않는 것: 일기·단어·목표 글, 사진, 시간·돈 숫자, 위치, 화면에 보이던 글, 최근 화면 이동(trail).
 * 기기에는 최대 20줄. 같은 칸·종류·메시지는 하루 한 번만 남긴다.
 */
export const SEND_ENABLED=false;
export const ERROR_QUEUE_KEY='routine.errors.v1',SESSION_KEY='routine.session.open';
export const MAX_LINES=20,MESSAGE_CHARS=200;
export type ErrorLine={at:string;build:number|null;area:string;kind:FeatureErrorKind;message:string;flags:string[]};
const storage=():typeof AsyncStorageType=>require('@react-native-async-storage/async-storage').default;
const AREA=/^[a-zA-Z][\w.:-]{0,60}$/;

export function installedBuild():number|null{const n=Number(Constants.platform?.ios?.buildNumber);return Number.isSafeInteger(n)&&n>0?n:null;}
/**
 * 오류 이름과 메시지 앞 200자만. 줄바꿈과 겹친 공백은 한 칸, 숫자는 #, 따옴표 안 글자는 …로 줄인다
 * (JSON 오류의 입력 일부나 날짜·금액 같은 값이 섞이지 않게, Sophie 리뷰). 호출 경로(stack)는 넣지 않는다.
 */
export function errorMessage(error:unknown):string{
 const name=error instanceof Error?error.name:typeof error,msg=error instanceof Error?error.message:typeof error==='string'?error:'';
 const text=(name+(msg?': '+msg:'')).replace(/(["'`“‘「])[^"'`”’」]*(["'`”’」])/g,'$1…$2').replace(/\d+(?:[.,]\d+)*/g,'#');
 return text.replace(/\s+/g,' ').trim().slice(0,MESSAGE_CHARS);
}
export function errorLine(area:string,kind:FeatureErrorKind,error:unknown,now=Date.now(),build=installedBuild()):ErrorLine{
 const off=featureSwitches();
 return {at:new Date(now).toISOString(),build,area:AREA.test(area)?area:'unknown',kind,message:errorMessage(error),flags:switchKeys().filter(k=>!off[k])};
}
const sameDay=(a:ErrorLine,b:ErrorLine)=>a.at.slice(0,10)===b.at.slice(0,10)&&a.area===b.area&&a.kind===b.kind&&a.message===b.message;
/** 모아 둔 줄에 하나 더한다(같은 날 같은 오류면 그대로, 최대 20줄은 오래된 것부터 버림). */
export function addLine(lines:ErrorLine[],line:ErrorLine):ErrorLine[]{
 if(lines.some(l=>sameDay(l,line)))return lines;
 return [...lines,line].slice(-MAX_LINES);
}
export function parseLines(raw:string|null):ErrorLine[]{
 try{const v=raw?JSON.parse(raw):[];return Array.isArray(v)?v.filter((l:Partial<ErrorLine>)=>!!l&&typeof l.at==='string'&&typeof l.area==='string'&&typeof l.kind==='string'&&typeof l.message==='string').slice(-MAX_LINES) as ErrorLine[]:[];}catch{return [];}
}
let writes:Promise<void>=Promise.resolve();
export function queueError(area:string,kind:FeatureErrorKind,error:unknown,now=Date.now()){
 const line=errorLine(area,kind,error,now);
 const task=writes.catch(()=>{}).then(async()=>{const s=storage();const lines=parseLines(await s.getItem(ERROR_QUEUE_KEY));const next=addLine(lines,line);if(next!==lines)await s.setItem(ERROR_QUEUE_KEY,JSON.stringify(next));}).catch(()=>{});
 writes=task;return task;
}
export async function queuedErrors(){return parseLines(await storage().getItem(ERROR_QUEUE_KEY));}
/**
 * 모아 둔 줄을 보낸다. 지금은 SEND_ENABLED=false라 아무것도 보내지 않고 0을 돌려준다.
 * send는 테스트와 나중 연결용(Supabase insert). 보낸 줄만 지운다.
 */
export async function flushErrors(send?:(lines:ErrorLine[])=>Promise<boolean>,enabled=SEND_ENABLED):Promise<number>{
 if(!enabled||!send)return 0;
 const lines=await queuedErrors();if(!lines.length)return 0;
 if(!await send(lines).catch(()=>false))return 0;
 const s=storage(),now=parseLines(await s.getItem(ERROR_QUEUE_KEY));
 await s.setItem(ERROR_QUEUE_KEY,JSON.stringify(now.filter(l=>!lines.some(x=>sameDay(x,l)))));
 return lines.length;
}

/** 지난번에 앱이 앞에 있는 채로 끝났으면(뒤로 가며 지우는 표시가 남아 있으면) true. 그 뒤 표시를 새로 쓴다. */
export async function checkUncleanExit(now=Date.now()):Promise<boolean>{
 const s=storage(),was=await s.getItem(SESSION_KEY);
 await s.setItem(SESSION_KEY,String(now));
 return !!was;
}
type GlobalErrorUtils={getGlobalHandler:()=>(e:unknown,fatal?:boolean)=>void;setGlobalHandler:(fn:(e:unknown,fatal?:boolean)=>void)=>void};
let installed=false;
/**
 * App.tsx에서 한 번 부른다. 칸막이 오류 → 기기 줄, 전역 오류(버튼·타이머 콜백 등) → 기기 줄 뒤 원래 처리기,
 * 지난번 비정상 종료 → 'unclean_exit' 한 줄. iOS가 뒤에서 앱을 정리한 것은 표시가 지워진 뒤라 세지 않는다(추정: 모든 줄이 크래시는 아닐 수 있다).
 */
export function installErrorReport(){
 if(installed)return;installed=true;
 setFeatureErrorReporter((area,error,kind)=>{void queueError(area,kind,error);});
 const eu=(globalThis as {ErrorUtils?:GlobalErrorUtils}).ErrorUtils;
 if(eu?.getGlobalHandler&&eu.setGlobalHandler){
  const previous=eu.getGlobalHandler();
  eu.setGlobalHandler((e,fatal)=>{noteFeatureError('global',e,'handler');previous?.(e,fatal);});
 }
 void checkUncleanExit().then(was=>{if(was)noteFeatureError('app','지난번에 앱이 앞에 있는 채로 끝났어요','unclean_exit');}).catch(()=>{});
 AppState.addEventListener('change',(state:AppStateStatus)=>{
  const s=storage();
  if(state==='active')void s.setItem(SESSION_KEY,String(Date.now())).catch(()=>{});
  else void (s as unknown as {removeItem:(k:string)=>Promise<void>}).removeItem(SESSION_KEY).catch(()=>{});
 });
}
/** 테스트 전용 */
export function resetErrorReportForTest(){installed=false;writes=Promise.resolve();}
