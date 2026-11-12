// #493XS (11/12): 오늘 일정이 있으면 홈에서 한 번, 일정 하나씩 넘겨 보는 창으로 알린다.
// 화면 표시 전용이다. 일정·보상·기록을 바꾸지 않는다. "오늘 봤음"만 기기 안 표시용 키에 남긴다.
import {formatTime} from './dateUtils';
import type {CalendarEvent} from './eventMerge';

const SEEN_PREFIX='home.todaySchedule.seen.v1';

/** 계정과 04시 기준 날짜마다 한 번. 계정을 모르면 'local'로 둔다(로그인 전 기기 한 대). */
export function todayScheduleSeenKey(accountId:string|undefined,dayKey:string){return `${SEEN_PREFIX}:${accountId||'local'}:${dayKey}`;}

/** 종일 일정 먼저, 그다음 시작 시각 순. 같은 일정이 두 번 오면 한 번만 보여 준다. */
export function todaySchedulePages(events:readonly CalendarEvent[]):CalendarEvent[]{
 const seen=new Set<string>(),out:CalendarEvent[]=[];
 for(const e of events){if(!e?.id||seen.has(e.id))continue;seen.add(e.id);out.push(e);}
 return out.sort((a,b)=>a.allDay!==b.allDay?(a.allDay?-1:1):a.startAt.localeCompare(b.startAt));
}

/** '종일' 또는 '19:00–19:30'. 끝이 시작과 같거나 없으면 시작만. */
export function todayScheduleTime(e:CalendarEvent){
 if(e.allDay)return '종일';
 const start=formatTime(e.startAt),end=e.endAt?formatTime(e.endAt):'';
 return end&&end!==start&&!Number.isNaN(Date.parse(e.endAt))?`${start}–${end}`:start;
}

/** 일정 설명의 첫 줄(장소·메모). 일정 자료에 장소 칸이 따로 없어서 설명 첫 줄을 쓴다. */
export function todayScheduleNote(e:CalendarEvent){
 const line=(e.description??'').split(/\r?\n/).map(s=>s.trim()).find(Boolean);
 return line?line.slice(0,80):null;
}

export type TodayScheduleGate={ready:boolean;focused:boolean;count:number;seen:boolean|undefined;busy:boolean};
/** 띄울 때: 기록이 준비됐고, 오늘 탭을 보고 있고, 일정이 있고, 오늘 아직 안 봤고, 다른 창·축하가 없을 때. */
export function shouldShowTodaySchedule(g:TodayScheduleGate){return g.ready&&g.focused&&g.count>0&&g.seen===false&&!g.busy;}
