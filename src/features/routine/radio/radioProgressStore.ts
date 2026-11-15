// 긴 라디오 들은 기록. AsyncStorage 'radio.progress.v1' = {회차 id: {pos:이어 들을 문장(0부터), furthest:가장 멀리 간 문장 수, at:ms}}.
// 저장 값은 믿지 않는다(parseRadioProgress로 읽고 자른다). 쓰기는 약 2초에 한 번 모아서, 멈춤·닫기 때는 바로.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSyncExternalStore} from 'react';
import {parseRadioProgress,type RadioProgress} from './radioPodcastModel';

export const RADIO_PROGRESS_KEY='radio.progress.v1';
export const RADIO_PROGRESS_THROTTLE_MS=2000;
let state:RadioProgress={};
let loading:Promise<void>|null=null,timer:ReturnType<typeof setTimeout>|null=null,dirty=false;
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(fn=>fn());

export function loadRadioProgress():Promise<void>{
 if(!loading)loading=(async()=>{
  let saved:RadioProgress={};
  try{const raw=await AsyncStorage.getItem(RADIO_PROGRESS_KEY);saved=raw?parseRadioProgress(JSON.parse(raw)):{}}catch{saved={}}
  // 읽는 동안 새로 들은 기록이 있으면 그것이 이긴다.
  state={...saved,...state};emit();
 })();
 return loading;
}
export const radioProgressState=()=>state;
export function subscribeRadioProgress(fn:()=>void){listeners.add(fn);void loadRadioProgress();return()=>{listeners.delete(fn)}}
export function useRadioProgress(){return useSyncExternalStore(subscribeRadioProgress,radioProgressState,radioProgressState)}

/** 지금 바로 저장(멈춤·닫기·화면 나감). */
export async function flushRadioProgress(){
 if(timer){clearTimeout(timer);timer=null}
 if(!dirty)return;dirty=false;
 try{await AsyncStorage.setItem(RADIO_PROGRESS_KEY,JSON.stringify(state))}catch{dirty=true}
}
function schedule(){dirty=true;if(!timer)timer=setTimeout(()=>{timer=null;void flushRadioProgress()},RADIO_PROGRESS_THROTTLE_MS)}
const clampIndex=(n:number,total:number)=>Number.isFinite(n)?Math.min(Math.max(Math.floor(n),0),Math.max(total-1,0)):0;

/** 플레이어 문장 자리가 바뀔 때: pos = 지금 문장, furthest = max(furthest, 지금+1). 처음부터 다시 들어도 furthest는 줄지 않는다. */
export function recordRadioPosition(id:string,index:number,total:number,now=Date.now()){
 if(!id||!(total>0))return;
 const pos=clampIndex(index,total),old=state[id],furthest=Math.min(Math.max(old?.furthest??0,pos+1),total);
 if(old&&old.pos===pos&&old.furthest===furthest)return;
 state={...state,[id]:{pos,furthest,at:now}};emit();schedule();
}
/** 마지막 문장까지 끝났을 때: 다 들음(furthest = total), 다음엔 처음부터. */
export function markRadioFinished(id:string,total:number,now=Date.now()){
 if(!id||!(total>0))return;
 state={...state,[id]:{pos:0,furthest:total,at:now}};emit();dirty=true;void flushRadioProgress();
}
/** 테스트용 */
export function resetRadioProgressForTest(next:RadioProgress={},loaded=true){if(timer)clearTimeout(timer);timer=null;dirty=false;state=next;loading=loaded?Promise.resolve():null;emit()}
