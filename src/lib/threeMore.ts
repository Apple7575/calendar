import type {RoutineData} from './routineModel';
import {routineDay} from './routineModel';
import {focusRunSeconds} from './focusRamp';
import {resumeBookTimer} from './bookStudy';

/**
 * "3분만 더 하고 마치기" (BL-21, 대표님 결정 2026-11-08): 벌점이 붙는 마치기 직전에 하루 한 번 고를 수 있다.
 * 고른 뒤 실제 집중 3분(일시정지 시간 제외)을 채우면 그 타이머는 벌점 없이 마칠 수 있다. 채우기 전에 마치면 원래 벌점 그대로다.
 * 기존 벌점 계산(focusQuitPenalty)은 그대로 두고, 이 기록이 있을 때만 맨 앞에서 면제를 확인한다.
 */
export const THREE_MORE={seconds:180} as const;
export type ThreeMore={day:string;timerId:string;mark:number;at:number};

const ok=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
/** 저장된 값은 믿지 않는다. 모양이 틀리면 없는 것으로 읽고 불러오기를 막지 않는다. */
export function readThreeMore(data:RoutineData):ThreeMore|null{
 const r=(data as {threeMore?:unknown}).threeMore as Partial<ThreeMore>|undefined;
 if(!r||typeof r!=='object'||typeof r.day!=='string'||typeof r.timerId!=='string'||!r.timerId||!ok(r.mark)||!ok(r.at))return null;
 return {day:r.day,timerId:r.timerId,mark:r.mark,at:r.at};
}
const active=(data:RoutineData)=>{const r=readThreeMore(data),t=data.bookTimer;return r&&t&&r.timerId===t.id?r:null;};
export const threeMoreUsedToday=(data:RoutineData,now=Date.now())=>readThreeMore(data)?.day===routineDay(new Date(now));
/** 지금 타이머에 걸린 3분 중 남은 초. 걸려 있지 않으면 null. */
export function threeMoreLeft(data:RoutineData,now=Date.now()):number|null{
 const r=active(data);if(!r)return null;
 return Math.max(0,THREE_MORE.seconds-Math.max(0,focusRunSeconds(data,now)-r.mark));
}
export const threeMoreKept=(data:RoutineData,now=Date.now())=>threeMoreLeft(data,now)===0;
/** 버튼을 보여 줄지. penalty는 지금 마치면 붙는 벌점(focusQuitPenalty 결과)이다. */
export function canOfferThreeMore(data:RoutineData,penalty:unknown,now=Date.now(),enabled=true){
 return enabled&&!!penalty&&data.bookTimer?.phase==='focus'&&!threeMoreUsedToday(data,now);
}
export function startThreeMore(data:RoutineData,penalty:unknown,now=Date.now(),enabled=true):RoutineData{
 if(!canOfferThreeMore(data,penalty,now,enabled))return data;
 return {...data,threeMore:{day:routineDay(new Date(now)),timerId:data.bookTimer!.id,mark:focusRunSeconds(data,now),at:now}};
}
/** 공부 화면에서 고를 때: 기록하고, 멈춰 있던 타이머는 이어서 돌린다. 고르지 못했으면 같은 객체를 돌려준다(화면을 넘기지 않는다). */
export function chooseThreeMore(data:RoutineData,penalty:unknown,now=Date.now(),enabled=true):RoutineData{
 const next=startThreeMore(data,penalty,now,enabled);
 return next!==data&&next.bookTimer?.phase==='focus'&&!next.bookTimer.running?resumeBookTimer(next,now):next;
}
