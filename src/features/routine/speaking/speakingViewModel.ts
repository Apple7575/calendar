import {dayRewards,speakingStepChars,speakingToday} from '../../../lib/speaking';
import type {RoutineData} from '../../../lib/routineModel';
import type {AttemptScores} from '../../../lib/speakingArchive';

/** 오늘 말한 글자 전체(이미 받은 칸 + 지금 칸 + 말하는 중). 보상 공식은 speakingToday 그대로. */
export function todayChars(data:RoutineData,dayKey:string,saying=0){
 const {chars,steps}=dayRewards(data.days[dayKey]);
 let total=chars+saying;for(let i=0;i<steps;i++)total+=speakingStepChars(i);
 return total;
}
/**
 * 보상 막대 칸들: 받은 칸(가득) · 이번에 받을 칸(가득) · 지금 칸(채운 만큼) · 다음 칸(빈칸). 칸 하나는 500자, 다음은 1,000자… 계단.
 * 너무 많아지지 않게 앞의 가득 찬 칸은 마지막 3개만 보인다.
 */
export function rewardCells(data:RoutineData,dayKey:string,saying=0){
 const next=speakingToday(data,dayKey,saying),full=next.steps+next.upcomingSteps,done=next.required-next.moreChars;
 const cells=[...Array(Math.min(full,3)).fill(1),next.required?done/next.required:0,0];
 return {cells,today:todayChars(data,dayKey,saying),moreChars:next.moreChars,upcomingSteps:next.upcomingSteps,minutes:next.minutes};
}

const SENTENCE=/(?<=[.?!。？！])\s+/;
const LINE=90;
/**
 * 받아 적힌 글을 지금 문장과 지난 문장 두 개로 나눈다(말하는 중 화면: 지금 문장이 위쪽 1/3, 지난 문장은 흐리게).
 * 끝맺음 부호가 없는 긴 글은 LINE 자쯤에서 띄어쓰기로 잘라 지금 줄을 짧게 둔다.
 */
export function liveLines(text:string):{past:string[];current:string}{
 const parts=text.trim().split(SENTENCE).filter(Boolean);
 let current=parts.pop()??'';const past=[...parts];
 while(current.length>LINE){
  const cut=current.lastIndexOf(' ',current.length-Math.floor(LINE/2));
  if(cut<=0)break;
  past.push(current.slice(0,cut));current=current.slice(cut+1);
 }
 return {past:past.slice(-2),current};
}

const isLetter=(ch:string)=>!/[\s\p{P}\p{S}]/u.test(ch);
/**
 * 따라 읽기 노래방: 원문에서 어디까지 읽었는지(문자 위치). 들린 글자를 앞에서부터 원문 글자와 맞춰 나간다.
 * 잘못 들린 글자는 건너뛰고(몇 글자 앞까지 찾아봄), 맞으면 그 자리까지 읽은 것으로 본다. %는 기존 readAloudMatch를 쓴다.
 */
export function readUpTo(source:string,heard:string,lookAhead=6):number{
 const src=Array.from(source),idx:number[]=[],s:string[]=[];
 // 11/18 "[내 경험: …]" 칸 글자는 맞추지 않는다(내 이야기로 바꿔 말하는 자리). 칸을 지나 다음 글자가 맞으면 칸도 지나간다.
 const slots:[number,number][]=[];const re=/\[[^\]\n]{0,300}\]|［[^］\n]{0,300}］/g;let m:RegExpExecArray|null;
 while((m=re.exec(source)))slots.push([m.index,m.index+m[0].length]);
 let pos=0;
 for(let i=0;i<src.length;i++){if(isLetter(src[i])&&!slots.some(([a,b])=>pos>=a&&pos<b)){idx.push(pos);s.push(src[i].toLowerCase())}pos+=src[i].length}
 const h=Array.from(heard).filter(isLetter).map(c=>c.toLowerCase());
 let at=0,last=-1;
 for(const ch of h){
  for(let k=at;k<Math.min(s.length,at+lookAhead);k++)if(s[k]===ch){last=k;at=k+1;break}
  if(at>=s.length)break;
 }
 if(last<0)return 0;
 // 읽은 글자 뒤에 붙은 부호까지 함께 칠한다.
 let end=idx[last]+Array.from(source.slice(idx[last]))[0].length;
 while(end<source.length&&!isLetter(source[end])&&!/\s/.test(source[end]))end++;
 return end;
}

export type ScoreDelta={now:number;diff:number|null};
/** 점수 동그라미 셋: 이번 점수와 지난번 대비(▲/▼/그대로). 지난 점수가 없으면 diff null. */
export function scoreDeltas(now:AttemptScores,before?:AttemptScores):Record<keyof AttemptScores,ScoreDelta>{
 const one=(k:keyof AttemptScores)=>({now:now[k],diff:before?now[k]-before[k]:null});
 return {content:one('content'),structure:one('structure'),delivery:one('delivery')};
}
export const deltaLabel=(d:number|null)=>d===null?'':d>0?'▲'+d:d<0?'▼'+(-d):'그대로';

/** 회차 줄 점수 한 줄: "2회 · 내용 3→4 · 구조 3 · 전달력 3→4". 점수가 없으면 글자 수. */
export function scoreTrail(count:number,first?:AttemptScores,last?:AttemptScores,chars?:number){
 const parts=[count+'회'];
 if(first&&last){for(const [k,n] of [['content','내용'],['structure','구조'],['delivery','전달력']] as const)parts.push(n+' '+(first[k]===last[k]||count<2?last[k]:first[k]+'→'+last[k]))}
 else if(chars!==undefined)parts.push(chars.toLocaleString('ko-KR')+'자');
 return parts.join(' · ');
}
/** 날짜 짧게: 오늘 / 어제 / 11/13. */
export function shortDay(day:string,today:string){
 if(day===today)return '오늘';
 const t=Date.parse(today+'T00:00:00Z'),d=Date.parse(day+'T00:00:00Z');
 if(Number.isFinite(t)&&Number.isFinite(d)&&t-d===86400000)return '어제';
 const [,m,dd]=day.split('-');return m&&dd?Number(m)+'/'+Number(dd):day;
}

export type QuestionSummary={count:number;first?:AttemptScores;last?:AttemptScores;lastAt:string;lastDay:string;lastChars:number};
/** 질문마다 답한 횟수, 처음·최근 점수, 마지막으로 답한 때. */
export function questionSummaries(attempts:readonly {topicId:string;question:string;at:string;day:string;answerChars:number;scores?:AttemptScores}[],keyOf:(topicId:string,question:string)=>string){
 const out:Record<string,QuestionSummary>={};
 const sorted=[...attempts].sort((x,y)=>x.at<y.at?-1:x.at>y.at?1:0);
 for(const t of sorted){
  const k=keyOf(t.topicId,t.question),s=out[k]??(out[k]={count:0,lastAt:'',lastDay:'',lastChars:0});
  s.count++;s.lastAt=t.at;s.lastDay=t.day;s.lastChars=t.answerChars;
  if(t.scores){if(!s.first)s.first=t.scores;s.last=t.scores}
 }
 return out;
}
