import AsyncStorage from '@react-native-async-storage/async-storage';
import {DEFAULT_SPEECH_PROFILE,SPEECH_PROFILES,type SpeechProfile} from './speechOptions';

/**
 * BL-33: 말하기 인식의 "틈" 기록. 설정을 바꾸기 전(v1)과 후(v2)를 실기기에서 비교하려고 남긴다.
 * 말한 글은 남기지 않는다. 시각·횟수·글자 수만. 이 기기 안에만(AsyncStorage), 최근 MAX_ENTRIES개.
 * "이번 빌드 확인" 화면에서 비교용 설정을 고르고, PM에게 보낼 글에 요약 줄이 붙는다.
 */
export type SpeechStats={restarts:number;gapsMs:number[];firstAudioMs:number|null;seconds:number};
/** chars: spoken letters only (speaking.ts spokenChars), so v2's punctuation does not make it look longer (Felix review). */
export type SpeechLogEntry=SpeechStats&{at:string;profile:SpeechProfile;lang:string;chars:number};

const LOG_KEY='speech.gapLog',PROFILE_KEY='speech.profile';
export const MAX_ENTRIES=30;

export async function loadSpeechProfile():Promise<SpeechProfile>{
 try{const v=await AsyncStorage.getItem(PROFILE_KEY);return SPEECH_PROFILES.includes(v as SpeechProfile)?v as SpeechProfile:DEFAULT_SPEECH_PROFILE}catch{return DEFAULT_SPEECH_PROFILE}
}
export async function saveSpeechProfile(profile:SpeechProfile){
 try{await AsyncStorage.setItem(PROFILE_KEY,profile)}catch{}
}

const isEntry=(e:unknown):e is SpeechLogEntry=>{
 const x=e as SpeechLogEntry|null;
 return !!x&&typeof x.at==='string'&&SPEECH_PROFILES.includes(x.profile)&&typeof x.restarts==='number'&&Array.isArray(x.gapsMs)&&x.gapsMs.every(n=>typeof n==='number');
};
export async function loadSpeechLog():Promise<SpeechLogEntry[]>{
 try{const raw=await AsyncStorage.getItem(LOG_KEY);const list=raw?JSON.parse(raw):[];return Array.isArray(list)?list.filter(isEntry):[]}catch{return []}
}
/** 기록은 덤이다. 실패해도 말하기를 막지 않는다. */
export async function saveSpeechLog(entry:SpeechLogEntry){
 try{const list=await loadSpeechLog();await AsyncStorage.setItem(LOG_KEY,JSON.stringify([...list,entry].slice(-MAX_ENTRIES)))}catch{}
}

const avg=(xs:number[])=>xs.length?Math.round(xs.reduce((a,b)=>a+b,0)/xs.length):null;
/** 설정별 요약 한 줄씩. 예) "말하기 v2: 4회 · 3분 10초 · 다시 시작 3번 · 틈 평균 180ms(최대 240ms) · 첫 소리 420ms · 1,020자" */
export function speechLogLines(list:SpeechLogEntry[]):string[]{
 return SPEECH_PROFILES.flatMap(profile=>{
  const rows=list.filter(e=>e.profile===profile);
  if(!rows.length)return [];
  const gaps=rows.flatMap(e=>e.gapsMs),first=rows.map(e=>e.firstAudioMs).filter((n):n is number=>typeof n==='number');
  const seconds=Math.round(rows.reduce((n,e)=>n+e.seconds,0)),chars=rows.reduce((n,e)=>n+e.chars,0);
  const restarts=rows.reduce((n,e)=>n+e.restarts,0),gapAvg=avg(gaps),firstAvg=avg(first);
  return [`말하기 ${profile}: ${rows.length}회 · ${Math.floor(seconds/60)}분 ${seconds%60}초 · 다시 시작 ${restarts}번`
   +` · 틈 ${gapAvg===null?'잴 수 없음':`평균 ${gapAvg}ms(최대 ${Math.max(...gaps)}ms)`}`
   +` · 첫 소리 ${firstAvg===null?'잴 수 없음':`${firstAvg}ms`} · ${chars.toLocaleString('ko-KR')}자`];
 });
}
