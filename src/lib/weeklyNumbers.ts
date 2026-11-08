// BL-72 (3차 아이디어 #11, by sophie): 주간 점검 맨 위의 숫자 카드. 지난주와 그 전 주를 숫자 4개로 비교한다.
// 기기 안의 기록만 읽고 합계만 만든다. 저장·보상·보내기는 하지 않는다.
// 공부 시간·시간 보관함은 weeklySummary(주간 점검 아래 칸)와 같은 값이라 두 칸의 숫자가 어긋나지 않는다.
// 예약 지킨 비율은 BL-70(Ethan) reservationKeepRate와 같은 계산을 쓴다. 넘겨받지 못하면 그 칸은 빼고 보여 준다.
import {addDays} from './dateUtils';
import {routineDay,type RoutineData} from './routineModel';
import {weeklySummary} from './weeklyReview';

export type WeeklyNumberId='study'|'keep'|'vault'|'money';
export type WeeklyNumber={
 id:WeeklyNumberId;label:string;
 value:number|null;previous:number|null;
 /** 화면에 쓰는 값과 차이 */
 text:string;delta:string;
 /** 지난주가 그 전 주보다 늘었으면 up. 어느 한쪽이 없으면 null. */
 trend:'up'|'down'|'same'|null;
 hint?:string;
};
export type KeepReader=(data:RoutineData,from:string,to:string,now:number)=>{keptRate:number|null;pending:number};

const minutes=(n:number)=>`${n.toLocaleString('ko-KR')}분`;
const won=(n:number)=>`${n<0?'−':''}${Math.abs(n).toLocaleString('ko-KR')}원`;
const percent=(r:number)=>`${Math.round(r*100)}%`;
const signed=(n:number,unit:(v:number)=>string)=>n===0?'그대로':`${n>0?'+':'−'}${unit(Math.abs(n))}`;
const trendOf=(a:number|null,b:number|null)=>a===null||b===null?null:a>b?'up':a<b?'down':'same';

/** 그 주 마지막 날(일요일)까지 쌓인 돈 잔액. 각 줄의 날(day, 없으면 적힌 시각의 루틴 날)로 나눈다. */
export function balanceAtEnd(data:RoutineData,weekKey:string){
 const end=addDays(weekKey,6);
 return (data.money?.entries??[]).reduce((n,e)=>(e.day??routineDay(new Date(e.at)))<=end&&Number.isFinite(e.amount)?n+e.amount:n,0);
}

/** weekKey: 지난주 월요일. 그 전 주(weekKey-7)와 비교한다. */
export function weeklyNumbers(data:RoutineData,weekKey:string,now=Date.now(),keep?:KeepReader):WeeklyNumber[]{
 const before=addDays(weekKey,-7),a=weeklySummary(data,weekKey,now),b=weeklySummary(data,before,now);
 const out:WeeklyNumber[]=[];
 const add=(id:WeeklyNumberId,label:string,value:number|null,previous:number|null,show:(v:number)=>string,diff:(v:number)=>string,hint?:string)=>
  out.push({id,label,value,previous,text:value===null?'—':show(value),delta:value===null||previous===null?'비교할 기록 없음':signed(value-previous,diff),trend:trendOf(value,previous),...(hint?{hint}:{})});
 add('study','공부 시간',Math.floor(a.studySeconds/60),Math.floor(b.studySeconds/60),minutes,minutes);
 if(keep){
  const k=keep(data,weekKey,addDays(weekKey,6),now),p=keep(data,before,addDays(before,6),now);
  const pts=(r:number|null)=>r===null?null:Math.round(r*100);
  add('keep','예약 지킨 비율',pts(k.keptRate),pts(p.keptRate),v=>percent(v/100),v=>`${v}%p`,k.keptRate===null?'지난주에 시각을 고른 예약이 없어요':k.pending?`아직 시간이 남은 예약 ${k.pending}개는 빼고 셌어요`:undefined);
 }
 add('vault','시간 보관함',a.earnedMinutes-a.penaltyMinutes,b.earnedMinutes-b.penaltyMinutes,minutes,minutes,'받은 시간에서 벌점을 뺀 값이에요');
 add('money','돈 잔액',balanceAtEnd(data,weekKey),balanceAtEnd(data,before),won,won,'일요일 밤까지 쌓인 잔액이에요');
 return out;
}
