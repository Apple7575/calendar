import {useEffect,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * 11/19 #QW5ZK AI 연결 상태: 말하기가 AI(speaking-coach)를 부른 마지막 결과를 이 폰에만 적어 둔다.
 * 따로 확인 요청을 보내지 않는다(AI 호출 비용이 든다). speakingApi가 실제로 부른 결과만 적는다.
 * message: 실패 때 서버가 준 글(새 서버는 끝에 "(400 invalid_request_error)" 같은 짧은 코드를 붙인다).
 */
export type SpeakingAiResult={at:string;ok:boolean;mode?:string;message?:string;status?:number};
export type SpeakingAiStatus={last?:SpeakingAiResult;lastOkAt?:string};
export const SPEAKING_AI_STATUS_KEY='speaking.ai.status.v1';

let cache:SpeakingAiStatus|undefined;
const listeners=new Set<(s:SpeakingAiStatus)=>void>();
const str=(v:unknown,max:number)=>typeof v==='string'&&v.trim()?v.slice(0,max):undefined;
function clean(v:unknown):SpeakingAiStatus{
 const o=v as any,out:SpeakingAiStatus={};
 if(o&&typeof o==='object'){
  const l=o.last;
  if(l&&typeof l==='object'&&typeof l.at==='string'&&typeof l.ok==='boolean'){
   const mode=str(l.mode,20),message=str(l.message,300);
   out.last={at:l.at,ok:l.ok,...(mode?{mode}:{}),...(message?{message}:{}),...(Number.isInteger(l.status)?{status:l.status}:{})};
  }
  if(typeof o.lastOkAt==='string')out.lastOkAt=o.lastOkAt;
 }
 return out;
}
export async function loadSpeakingAiStatus():Promise<SpeakingAiStatus>{
 if(cache)return cache;
 try{cache=clean(JSON.parse((await AsyncStorage.getItem(SPEAKING_AI_STATUS_KEY))??'null'))}catch{cache={}}
 return cache;
}
/** 한 번의 AI 호출 결과. 저장이 실패해도 말하기는 막지 않는다. */
export function recordSpeakingAi(r:{ok:boolean;mode?:string;message?:string;status?:number},now=Date.now()){
 const at=new Date(now).toISOString(),prev=cache??{};
 const message=r.ok?undefined:str(r.message,300);
 const last:SpeakingAiResult={at,ok:r.ok,...(r.mode?{mode:r.mode}:{}),...(message?{message}:{}),...(!r.ok&&Number.isInteger(r.status)?{status:r.status}:{})};
 cache={last,...(r.ok?{lastOkAt:at}:prev.lastOkAt?{lastOkAt:prev.lastOkAt}:{})};
 const now2=cache;listeners.forEach(l=>l(now2));
 void AsyncStorage.setItem(SPEAKING_AI_STATUS_KEY,JSON.stringify(cache)).catch(()=>{});
}
export function useSpeakingAiStatus():SpeakingAiStatus{
 const [s,set]=useState<SpeakingAiStatus>(cache??{});
 useEffect(()=>{let on=true;void loadSpeakingAiStatus().then(v=>{if(on)set(v)});listeners.add(set);return()=>{on=false;listeners.delete(set)}},[]);
 return s;
}
const MODE_NAME:Record<string,string>={feedback:'답변 코치',model:'모범답안',followup:'되묻는 답 확인',question:'질문 받기',questions:'링크로 질문 만들기'};
const pad=(n:number)=>String(n).padStart(2,'0');
/** "11/19 14:05"(이 폰 시각). */
export function aiStatusTime(iso:string){const d=new Date(iso);return Number.isNaN(d.getTime())?'':(d.getMonth()+1)+'/'+d.getDate()+' '+pad(d.getHours())+':'+pad(d.getMinutes())}
/** 화면에 보일 줄: 머리 한 줄 + 자세히 몇 줄. 있는 그대로만 말한다(마지막 호출 결과이지 지금 상태를 잰 것이 아니다). */
export function aiStatusLines(s:SpeakingAiStatus):{ok:boolean|null;title:string;lines:string[]}{
 const l=s.last;
 if(!l)return {ok:null,title:'아직 AI를 부른 기록이 없어요',lines:['답변을 보내면 그 결과가 여기에 남아요.']};
 const what=l.mode&&MODE_NAME[l.mode]?' · '+MODE_NAME[l.mode]:'';
 if(l.ok)return {ok:true,title:'마지막 연결 성공',lines:[aiStatusTime(l.at)+what]};
 return {ok:false,title:'마지막 연결 실패',lines:[aiStatusTime(l.at)+what,...(l.message?[l.message]:[]),...(l.status&&!(l.message??'').includes(String(l.status))?['상태 코드 '+l.status]:[]),s.lastOkAt?'마지막 성공 '+aiStatusTime(s.lastOkAt):'성공한 기록은 아직 없어요']};
}
/** test hook */
export const resetSpeakingAiStatus=()=>{cache=undefined;listeners.clear()};
