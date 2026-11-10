// BL-87 (4차 아이디어 #68, by sophie): 최근 8주 안의 내 최고 기록 셋. 남과 비교하지 않고 나와만 비교한다.
// 기기 안의 기록만 읽는다. 저장·보상·돈은 건드리지 않는다. 깨도 보상은 없다(보상은 대표님 결정 전).
import {dailyTimeline,durationLabel} from './dailyTimeline';
import {addDays,weekStartOf} from './dateUtils';
import {routineDay,type RoutineData} from './routineModel';
import {startTimes} from './studyReservation';

export type PersonalBests={
 /** 끝난 주 가운데 가장 많이 공부한 주(분). thisWeek은 진행 중인 주. weeks는 비교할 수 있는 끝난 주 수. */
 study:{best:number|null;week:string|null;thisWeek:number;remaining:number|null;broken:boolean;weeks:number};
 /** 끝난 주 안에서 가장 길게 이어서 공부한 날 수. current는 오늘(아직이면 어제)까지 이어진 날 수. */
 streak:{best:number;current:number;broken:boolean};
 /** 하루의 첫 시작 가운데 가장 이른 시각(새벽 4시에 하루가 시작한다). today는 오늘의 첫 시작. */
 earliest:{best:string|null;day:string|null;today:string|null;broken:boolean};
};

const WEEKS=8,DAY_START_MINUTES=4*60,DAY_MINUTES=24*60;
const fromDayStart=(t:number)=>{const d=new Date(t);return (d.getHours()*60+d.getMinutes()-DAY_START_MINUTES+DAY_MINUTES)%DAY_MINUTES;};
const clock=(t:number)=>{const d=new Date(t);return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;};

export function personalBests(data:RoutineData,now=Date.now()):PersonalBests{
 const today=routineDay(new Date(now)),thisWeek=weekStartOf(today),first=addDays(thisWeek,-7*WEEKS);
 const seconds=new Map<string,number>();
 for(let key=first;key<=today;key=addDays(key,1))seconds.set(key,dailyTimeline(data,key,null,now).totals.studySeconds);
 const minutesOf=(week:string)=>{let sum=0;for(let i=0;i<7;i++)sum+=seconds.get(addDays(week,i))??0;return Math.floor(sum/60);};

 let bestMinutes=0,bestWeek:string|null=null,weeks=0;
 for(let week=first;week<thisWeek;week=addDays(week,7)){
  const minutes=minutesOf(week);
  if(minutes>0)weeks++;
  if(minutes>bestMinutes){bestMinutes=minutes;bestWeek=week;}
 }
 const best=bestWeek?bestMinutes:null,done=minutesOf(thisWeek);

 let longest=0,run=0;
 for(let key=first;key<thisWeek;key=addDays(key,1)){run=(seconds.get(key)??0)>0?run+1:0;if(run>longest)longest=run;}
 let current=0;
 for(let key=(seconds.get(today)??0)>0?today:addDays(today,-1);(seconds.get(key)??0)>0;key=addDays(key,-1))current++;

 const firsts=new Map<string,number>();
 for(const t of startTimes(data)){const key=routineDay(new Date(t));if(!firsts.has(key))firsts.set(key,t);}
 let early:{day:string;t:number}|null=null;
 for(const [day,t] of firsts)if(day>=first&&day<thisWeek&&(!early||fromDayStart(t)<fromDayStart(early.t)))early={day,t};
 const started=firsts.get(today);

 return {
  study:{best,week:bestWeek,thisWeek:done,remaining:best===null?null:Math.max(0,best-done),broken:best!==null&&done>best,weeks},
  streak:{best:longest,current,broken:longest>0&&current>longest},
  earliest:{best:early?clock(early.t):null,day:early?.day??null,today:started===undefined?null:clock(started),broken:!!early&&started!==undefined&&fromDayStart(started)<fromDayStart(early.t)},
 };
}

export type PersonalBestLine={left:string;right:string;spoken:string;beaten:boolean};
/** 오늘 탭 한 줄(Diana 시안). 끝난 주가 3주 미만이면 지난주 비교와 같아서, 최고의 절반 전이면 숙제처럼 보여서 숨긴다. */
export function personalBestLine(s:PersonalBests['study']):PersonalBestLine|null{
 if(s.best===null||s.weeks<3||s.thisWeek<s.best/2)return null;
 if(s.broken){const right=`${durationLabel((s.thisWeek-s.best)*60)} 더 했어요`;return {left:'내 최고를 넘었어요',right,spoken:`최근 8주 내 최고를 넘었어요. ${right}`,beaten:true};}
 // 같으면 아직 안 넘은 것이고, 넘으려면 1분이 더 필요하다(Diana).
 const right=`${durationLabel((s.remaining||1)*60)} 남았어요`;
 return {left:'내 최고까지',right,spoken:`최근 8주 내 최고까지 ${right}`,beaten:false};
}
