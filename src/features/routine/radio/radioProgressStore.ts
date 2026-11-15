// 긴 라디오 들은 기록. AsyncStorage 'radio.progress.v1' = {회차 id: {pos:이어 들을 문장(0부터), furthest:가장 멀리 간 문장 수, at:ms}}.
// 저장 값은 믿지 않는다(parseRadioProgress로 읽고 자른다). 쓰기는 약 2초에 한 번 모아서, 멈춤·닫기 때는 바로.
// 읽기가 끝나기 전에는 쓰지 않는다. 읽기 자체가 실패하면(getItem 오류) 저장된 기록을 덮어쓰지 않도록, 다음 쓰기 때 다시 읽어 본 뒤에만 쓴다.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSyncExternalStore} from 'react';
import {parseRadioProgress,type EpisodeProgressRecord,type RadioProgress} from './radioPodcastModel';

export const RADIO_PROGRESS_KEY='radio.progress.v1';
export const RADIO_PROGRESS_THROTTLE_MS=2000;
let state:RadioProgress={};
let loading:Promise<void>|null=null,loaded=false,timer:ReturnType<typeof setTimeout>|null=null,dirty=false;
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(fn=>fn());

/** 한 회차의 저장 기록과 메모리 기록을 합친다: furthest는 큰 쪽, pos·at은 더 최근(at 큰 쪽). */
export function mergeRecord(a:EpisodeProgressRecord|undefined,b:EpisodeProgressRecord|undefined):EpisodeProgressRecord|undefined{
 if(!a)return b;if(!b)return a;
 const recent=b.at>=a.at?b:a;
 return {pos:recent.pos,furthest:Math.max(a.furthest,b.furthest),at:recent.at};
}
function mergeAll(saved:RadioProgress,mem:RadioProgress):RadioProgress{
 const out:RadioProgress={...saved};
 for(const [id,rec] of Object.entries(mem))out[id]=mergeRecord(saved[id],rec);
 return out;
}

export function loadRadioProgress():Promise<void>{
 if(!loading)loading=(async()=>{
  let raw:string|null;
  try{raw=await AsyncStorage.getItem(RADIO_PROGRESS_KEY)}catch{loading=null;return} // 읽지 못함: 아직 아무것도 쓰지 않는다
  let saved:RadioProgress={};
  try{saved=raw?parseRadioProgress(JSON.parse(raw)):{}}catch{saved={}} // 깨진 값은 빈 기록으로 본다
  state=mergeAll(saved,state);loaded=true;emit();
 })();
 return loading;
}
export const radioProgressState=()=>state;
export function subscribeRadioProgress(fn:()=>void){listeners.add(fn);void loadRadioProgress();return()=>{listeners.delete(fn)}}
export function useRadioProgress(){return useSyncExternalStore(subscribeRadioProgress,radioProgressState,radioProgressState)}

/** 지금 바로 저장(멈춤·닫기·화면 나감). 읽기가 끝나지 않았으면 먼저 읽고, 읽지 못했으면 쓰지 않는다(dirty는 남긴다). */
export async function flushRadioProgress(){
 if(timer){clearTimeout(timer);timer=null}
 if(!dirty)return;
 if(!loaded){await loadRadioProgress();if(!loaded)return}
 dirty=false;
 try{await AsyncStorage.setItem(RADIO_PROGRESS_KEY,JSON.stringify(state))}catch{dirty=true}
}
function schedule(){dirty=true;if(!timer)timer=setTimeout(()=>{timer=null;void flushRadioProgress()},RADIO_PROGRESS_THROTTLE_MS)}
const clampIndex=(n:number,total:number)=>Number.isFinite(n)?Math.min(Math.max(Math.floor(n),0),Math.max(total-1,0)):0;

/** 플레이어 문장 자리가 바뀔 때: pos = 지금 문장, furthest = max(furthest, min(지금+1, total-1)). 처음부터 다시 들어도 furthest는 줄지 않는다.
 * 마지막 문장에 들어선 것만으로는 다 들음(furthest = total)이 되지 않는다. 다 들음은 markRadioFinished만 만든다. */
export function recordRadioPosition(id:string,index:number,total:number,now=Date.now()){
 if(!id||!(total>0))return;
 const pos=clampIndex(index,total),old=state[id],furthest=Math.max(old?.furthest??0,Math.min(pos+1,total-1));
 if(old&&old.pos===pos&&old.furthest===furthest)return;
 state={...state,[id]:{pos,furthest,at:now}};emit();schedule();
}
/** 마지막 문장까지 끝났을 때(또는 메뉴의 "다 들은 회차로 표시"): 다 들음(furthest = total), 다음엔 처음부터. */
export function markRadioFinished(id:string,total:number,now=Date.now()){
 if(!id||!(total>0))return;
 state={...state,[id]:{pos:0,furthest:total,at:now}};emit();dirty=true;void flushRadioProgress();
}
/** 테스트용 */
export function resetRadioProgressForTest(next:RadioProgress={},isLoaded=true){if(timer)clearTimeout(timer);timer=null;dirty=false;state=next;loaded=isLoaded;loading=isLoaded?Promise.resolve():null;emit()}
