// 긴 라디오 듣기 세션: 화면과 상관없이 플레이어 상태를 따라가며
// ① 들은 자리 기록(멈춤·끝나면 바로 저장) ② 회차 끝 처리(다 들음, 자동 다음 회차) ③ 잠자기 타이머를 맡는다.
// 긴 라디오 화면을 나가도 소리가 나는 동안 계속 돈다. 회차 목록(catalog)은 화면이 마지막으로 알려 준 것을 쓴다.
import {useSyncExternalStore} from 'react';
import type {LongProgram} from '../../../lib/longRadio';
import {LONG_RADIO_FAKE} from '../../../lib/longRadio';
import {fakeLongResolver,longRadioState,pauseLongRadio,realLongResolver,setLongRadioMediaTitle,startLongRadio,stopLongRadio,subscribeLongRadio,type LongRadioSnapshot} from '../../../lib/longRadioPlayer';
import type {RadioCollection} from '../radioPodcast';
import {flushRadioProgress,markRadioFinished,radioProgressState,recordRadioPosition} from './radioProgressStore';
import {radioSettingsState} from './radioSettingsStore';
import {nextAfterFinish,resumeIndex} from './radioPodcastModel';
import {SLEEP_CHECK_MS,SLEEP_OFF,sleepAllowsNext,sleepDue,type SleepTimer} from './SleepTimer';

const resolver=LONG_RADIO_FAKE?fakeLongResolver:realLongResolver;
export type RadioSessionState={sleep:SleepTimer;/** 자동 다음 회차로 넘어가는 중인 회차 id(그동안 전체 플레이어를 닫지 않는다) */handoff:string|null};
let state:RadioSessionState={sleep:SLEEP_OFF,handoff:null};
let programs:LongProgram[]=[],collections:RadioCollection[]=[],canStart=true;
let heard:{id:string;total:number}|null=null,stopping=false,unsubscribe:(()=>void)|null=null,ticker:ReturnType<typeof setInterval>|null=null;
const listeners=new Set<()=>void>();
const set=(next:Partial<RadioSessionState>)=>{state={...state,...next};listeners.forEach(fn=>fn());syncTicker()};
/** 플레이어 호출은 플레이어 알림 도중에 하지 않고 다음 차례로 미룬다(다시 들어가기 방지). */
const later=(fn:()=>void)=>{void Promise.resolve().then(fn)};

/** 지금 소리 나는 회차: 문장 음성 경로로 찾는다(화면과 같은 규칙). */
export function activeProgram(list:readonly LongProgram[],snap:Pick<LongRadioSnapshot,'status'|'sentence'>){
 if(snap.status==='idle')return undefined;
 const audio=snap.sentence?.audio;
 return audio?list.find(p=>p.sentences.some(s=>s.audio===audio)):undefined;
}

/** 매 알림마다 모든 회차를 훑지 않게, 찾은 회차를 기억해 두고 지금 문장이 그 회차의 같은 자리면 그대로 쓴다. */
let cached:LongProgram|undefined;
function currentProgram(snap:LongRadioSnapshot){
 if(snap.status==='idle')return undefined;
 const audio=snap.sentence?.audio;
 if(!audio)return undefined;
 if(cached&&cached.sentences[snap.index]?.audio===audio)return cached;
 cached=activeProgram(programs,snap);
 return cached;
}

function checkSleep(snap:LongRadioSnapshot,now=Date.now()){
 if(!sleepDue(state.sleep,now))return;
 set({sleep:SLEEP_OFF});
 if(snap.status==='playing')later(()=>{void pauseLongRadio()});
}
function syncTicker(){
 const want=state.sleep.kind==='time'&&!!unsubscribe;
 if(want&&!ticker)ticker=setInterval(()=>checkSleep(longRadioState()),SLEEP_CHECK_MS);
 if(!want&&ticker){clearInterval(ticker);ticker=null}
}

/** 회차가 끝까지 재생됐을 때: 다 들음, 그리고 잠자기 "회차 끝"이 아니면 반복·자동 다음 회차(들을 수 있을 때). */
function finished(id:string,total:number){
 markRadioFinished(id,total);
 if(!sleepAllowsNext(state.sleep)){set({sleep:SLEEP_OFF});return}
 // 반복(#BWBS4): 한 편 반복 = 같은 회차 처음부터, 목록 반복 = 마지막 회차 다음은 첫 회차(nextAfterFinish).
 const col=collections.find(c=>c.episodes.some(e=>e.id===id)),settings=radioSettingsState(),next=col?nextAfterFinish(col,id,settings):undefined;
 if(!next||!canStart){if(state.sleep.kind!=='off')set({sleep:SLEEP_OFF});return}
 const from=next.id===id||settings.repeat==='all'?0:resumeIndex(next,radioProgressState());
 set({handoff:next.id});
 later(()=>{void startLongRadio(next.sentences,resolver,from).catch(()=>{}).finally(()=>{if(state.handoff===next.id)set({handoff:null})})});
}

function onPlayer(){
 const snap=longRadioState();
 if(snap.status!=='idle'){
  const p=currentProgram(snap);
  checkSleep(snap);
  // 멈춤 감시가 세운 정지(stuck)는 끝난 것으로 보지 않고 잠자기도 끈다.
  if(snap.status==='paused'&&snap.endReason==='stuck'&&state.sleep.kind!=='off')set({sleep:SLEEP_OFF});
  if(!p)return;
  setLongRadioMediaTitle(p.title,p.id);
  recordRadioPosition(p.id,snap.index,p.sentences.length);
  heard={id:p.id,total:p.sentences.length};stopping=false;
  if(snap.status==='paused')void flushRadioProgress();
  return;
 }
 const prev=heard,ours=stopping;heard=null;stopping=false;
 if(!prev)return;
 if(!ours&&snap.endReason==='finished'){finished(prev.id,prev.total);return}
 // ✕·밀어 닫기·플레이어 닫기·공부 타이머 정지·오류: 다 들음 아님, 잠자기도 끈다(나중 재생을 멈추거나 다음 회차를 막지 않게).
 void flushRadioProgress();
 if(state.sleep.kind!=='off')set({sleep:SLEEP_OFF});
}

/** 세션을 켠다(여러 번 불러도 한 번). 긴 라디오 화면과 앱 전체의 LongRadioGuard가 부른다. */
export function ensureRadioSession(){
 if(unsubscribe)return;
 unsubscribe=subscribeLongRadio(onPlayer);syncTicker();onPlayer();
}
/** 화면이 지금 회차 목록과 프로그램 묶음을 알려 준다(링크 라디오 포함). */
export function setRadioSessionCatalog(list:LongProgram[],cols:RadioCollection[]){programs=list;cached=undefined;collections=cols;ensureRadioSession();onPlayer()}
/** 공부 타이머 집중 중이면 false: 자동 다음 회차를 시작하지 않는다. */
export function setRadioSessionCanStart(value:boolean){canStart=value}
/** 우리가 멈춘다(✕·밀어 닫기·플레이어 닫기): 다 들음으로 치지 않는다. */
export async function stopRadioSession(){stopping=true;await stopLongRadio()}
export function setRadioSleep(next:SleepTimer){set({sleep:next})}
/** 탭 막대 미니 플레이어: 지금 소리 나는 회차와 그 프로그램 이름(화면이 마지막으로 알려 준 목록에서 찾는다). 없으면 null. */
export function radioNowPlaying(snap:LongRadioSnapshot=longRadioState()){
 const p=currentProgram(snap);
 return p?{program:p,programName:collections.find(c=>c.episodes.some(e=>e.id===p.id))?.title??'긴 라디오'}:null;
}
export const radioSessionState=()=>state;
function subscribe(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn)}}
export function useRadioSession(){return useSyncExternalStore(subscribe,radioSessionState,radioSessionState)}
/** 테스트용 */
export function resetRadioSessionForTest(){unsubscribe?.();unsubscribe=null;if(ticker)clearInterval(ticker);ticker=null;state={sleep:SLEEP_OFF,handoff:null};programs=[];collections=[];cached=undefined;canStart=true;heard=null;stopping=false;listeners.forEach(fn=>fn())}
