// 집중 첫 화면(대표님 11/16 승인 시안 1·2)에 보여 줄 줄을 이미 저장된 기록에서만 만든다. 새로 저장하는 것은 없다.
// 계획(focusPlans) 하나가 한 번의 공부 묶음이다: 그 계획부터 다음 계획 전까지의 공부 시간(bookSessions),
// 그 묶음의 필기 글자(handwritingReceipts.focusCycle)와 받은 분(필기 사진·휴식 단계 보상).
import type {RoutineData} from './routineModel';
import {routineDay} from './routineModel';
import {breakPayoutMinutes,focusBreakPayouts} from './focusBreakReward';

const DAY_MS=86400000;
const keyTime=(key:string)=>{const [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d).getTime();};
/** 두 날짜 열쇠(YYYY-MM-DD) 사이의 날 수. */
export const daysBetween=(from:string,to:string)=>Math.round((keyTime(to)-keyTime(from))/DAY_MS);
const sessions=(data:RoutineData)=>(Array.isArray(data.bookSessions)?data.bookSessions:[]).filter(s=>!!s&&typeof s.subject==='string'&&Number.isFinite(Date.parse(s.completedAt))&&Number.isFinite(s.seconds));
const plans=(data:RoutineData)=>(Array.isArray(data.focusPlans)?data.focusPlans:[]).filter(p=>!!p&&typeof p.text==='string'&&Number.isFinite(Date.parse(p.at))).slice().sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));

/** 과목 타일 아래 한 줄: 오늘 N분 · 어제 · N일 전 · 아직 없음. */
export function lastStudiedLabel(data:RoutineData,subject:string,dayKey:string):string{
 const rows=sessions(data).filter(s=>s.subject===subject);
 if(!rows.length)return '아직 없음';
 const today=rows.filter(s=>routineDay(new Date(s.completedAt))===dayKey).reduce((n,s)=>n+s.seconds,0);
 if(today>0)return '오늘 '+Math.max(1,Math.round(today/60))+'분';
 const last=rows.map(s=>routineDay(new Date(s.completedAt))).sort().at(-1)!,gap=daysBetween(last,dayKey);
 return gap<=1?'어제':gap+'일 전';
}
/** 오늘 공부한 분(모든 과목, 저장된 공부만). */
export function todayFocusMinutes(data:RoutineData,dayKey:string):number{
 return Math.round(sessions(data).filter(s=>routineDay(new Date(s.completedAt))===dayKey).reduce((n,s)=>n+s.seconds,0)/60);
}

export type RecentStudy={key:string;at:number;day:string;subject:string;text:string;seconds:number;chars:number;minutes:number;/** 계획으로 쓴 줄이면 그 계획(다시 쓰기에 채운다) */plan?:{subject:string;text:string}};
/**
 * 최근 공부 줄. 계획이 있는 공부는 계획 한 줄을 제목으로, 계획 전(예전) 공부는 남긴 메모(없으면 빈 제목)로.
 * 과목 이름은 기록 그대로라 목록에서 뺀 과목(수능)이나 숨긴 과목의 공부도 나온다.
 */
export function recentStudies(data:RoutineData,limit=5):RecentStudy[]{
 const list=plans(data),rows=sessions(data),receipts=Array.isArray(data.handwritingReceipts)?data.handwritingReceipts:[],payouts=focusBreakPayouts(data);
 const out:RecentStudy[]=[];
 const windows=list.map((p,i)=>({p,from:Date.parse(p.at),to:i+1<list.length?Date.parse(list[i+1].at):Infinity}));
 for(const {p,from,to} of windows){
  const mine=rows.filter(s=>{const t=Date.parse(s.startedAt);return Number.isFinite(t)&&t>=from&&t<to;});
  const own=receipts.filter(r=>r&&r.focusCycle===p.cycleId);
  const minutes=own.filter(r=>r.rewardStatus!=='pending').reduce((n,r)=>n+(Number.isFinite(r.minutes)?r.minutes:0),0)+payouts.filter(b=>b.cycle===p.cycleId).reduce((n,b)=>n+breakPayoutMinutes(b),0)+(p.minutes||0);
  const at=Math.max(from,...mine.map(s=>Date.parse(s.completedAt)));
  out.push({key:'plan:'+p.id,at,day:routineDay(new Date(at)),subject:p.subject,text:p.text,seconds:mine.reduce((n,s)=>n+s.seconds,0),chars:own.reduce((n,r)=>n+(Number.isFinite(r.units)?r.units:0),0),minutes,plan:{subject:p.subject,text:p.text}});
 }
 const first=windows.length?windows[0].from:Infinity;
 for(const s of rows){const t=Date.parse(s.startedAt);if(Number.isFinite(t)&&t>=first)continue;const at=Date.parse(s.completedAt);out.push({key:'session:'+s.id,at,day:routineDay(new Date(at)),subject:s.subject,text:(s.note??'').trim(),seconds:s.seconds,chars:0,minutes:0});}
 return out.sort((a,b)=>b.at-a.at).slice(0,limit);
}
/** 줄 머리글: 어제 · 일본어 · 25분 · 필기 340자 (없는 것은 뺀다). */
export function recentMeta(row:RecentStudy,dayKey:string):string{
 const gap=daysBetween(row.day,dayKey),when=gap<=0?'오늘':gap===1?'어제':row.day.slice(5).replace('-','/').replace(/^0/,'').replace(/\/0/,'/');
 return [when,row.subject,row.seconds>=60?Math.round(row.seconds/60)+'분':row.seconds>0?'1분 안':'',row.chars>0?'필기 '+row.chars.toLocaleString('ko-KR')+'자':''].filter(Boolean).join(' · ');
}
/** 계획 시트 "최근 계획" 칩: 최근 것부터 서로 다른 계획 글 몇 개. */
export function recentPlanTexts(data:RoutineData,limit=5):string[]{
 const seen=new Set<string>(),out:string[]=[];
 for(const p of plans(data).reverse()){const text=p.text.trim();if(!text||seen.has(text))continue;seen.add(text);out.push(text);if(out.length>=limit)break;}
 return out;
}
