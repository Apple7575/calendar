// 잠자기 타이머(스펙 5): 15/30/45/60분 또는 회차 끝. 한 번 거는 setTimeout은 화면이 꺼지면 늦거나 안 올 수 있어서,
// 끝 시각(until)을 적어 두고 플레이어 상태가 바뀔 때마다(소리가 나는 동안 약 0.25초마다) 지금 시각과 비교한다. 보조로 10초 간격 확인도 둔다.
import {useCallback,useEffect,useRef,useState} from 'react';

export const SLEEP_MINUTES=[15,30,45,60] as const;
export type SleepTimer={kind:'off'}|{kind:'time';minutes:number;until:number}|{kind:'end'};
export const SLEEP_OFF:SleepTimer={kind:'off'};
export const SLEEP_CHECK_MS=10000;

export const sleepAfter=(minutes:number,now=Date.now()):SleepTimer=>({kind:'time',minutes,until:now+minutes*60000});
export const sleepAtEnd=():SleepTimer=>({kind:'end'});
/** 시간이 다 됐는지(회차 끝 타이머는 회차가 끝날 때 따로 본다). */
export const sleepDue=(t:SleepTimer,now=Date.now())=>t.kind==='time'&&now>=t.until;
/** 회차가 끝났을 때 다음 회차로 넘어가도 되는지: 회차 끝 타이머면 멈춘다. */
export const sleepAllowsNext=(t:SleepTimer)=>t.kind!=='end';
/** 버튼 값: "꺼짐" / "12분 남음" / "회차 끝". */
export function sleepLabel(t:SleepTimer,now=Date.now()):string{
 if(t.kind==='off')return '꺼짐';
 if(t.kind==='end')return '회차 끝';
 return `${Math.max(1,Math.ceil((t.until-now)/60000))}분 남음`;
}

/**
 * 잠자기 상태와 확인. `tick`이 바뀔 때마다(플레이어 상태 스냅숏) 시각을 비교하고, 다 되면 한 번만 onDue를 부른 뒤 끈다.
 * active=false(재생 안 함)면 확인만 쉰다.
 */
export function useSleepTimer(onDue:()=>void,tick:unknown,active:boolean){
 const [timer,setTimer]=useState<SleepTimer>(SLEEP_OFF),due=useRef(onDue);due.current=onDue;
 const now=useRef(timer);now.current=timer;
 const check=useCallback(()=>{if(sleepDue(now.current)){now.current=SLEEP_OFF;setTimer(SLEEP_OFF);due.current()}},[]);
 useEffect(()=>{if(active)check()},[tick,active,check]);
 useEffect(()=>{if(!active||timer.kind!=='time')return;const id=setInterval(check,SLEEP_CHECK_MS);return()=>clearInterval(id)},[active,timer,check]);
 return [timer,setTimer] as const;
}
