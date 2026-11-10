import {Grade,Rating} from 'ts-fsrs';
import type {Day,RoutineData} from './routineModel';
import type {ReviewEvent} from './studyHistory';
import {isMyWordId} from './myWordsId';

/**
 * 버튼별 초 보상 (BL-26, 대표님 결정 #29, 2026-11-08): 다시·어려움 0초, 좋음 1초, 쉬움 2초를 바로 준다.
 * 같은 카드는 하루에 한 번만 센다(같은 날 다시 나와도 또 주지 않는다). 초는 60초마다 시간 지갑 1분이 된다.
 * 10장마다 +5분(wordRewards)·rounds·paid.words·bonus.words·돈은 건드리지 않는다. Day.gradeBonus만 쓴다.
 */
export type GradeBonus={seconds:number;ids:string[]};
export const GRADE_SECONDS:Record<Grade,number>={[Rating.Again]:0,[Rating.Hard]:0,[Rating.Good]:1,[Rating.Easy]:2} as Record<Grade,number>;

/**
 * 끄기 스위치. 기기 스위치(featureSwitches 'wordGrade')는 앱이 RoutineProvider에서 연결한다.
 * 이 파일은 기기 저장소를 직접 읽지 않는다(테스트와 백업 검사에서 네이티브 모듈 없이 돌게).
 * 끄면 새 초만 멈추고, 이미 받은 초와 10장 보상은 그대로다.
 */
let gradeOn:()=>boolean=()=>true;
export function connectGradeSwitch(fn:()=>boolean){gradeOn=fn;}

export const gradeBonusSeconds=(day:Day|undefined)=>day?.gradeBonus?.seconds??0;
/** 지갑에 들어가는 분. day.gradeBonus를 직접 읽는다(timeWalletRows 테스트가 earned()가 읽는 칸을 소스에서 찾는다). */
export const gradeBonusMinutes=(day:Day|undefined)=>Math.floor((day?.gradeBonus?.seconds??0)/60);

/** 이 카드를 이 버튼으로 답하면 지금 실제로 붙는 초. 0초 버튼·오늘 이미 센 카드·스위치 꺼짐이면 0. 버튼 글자(BL-115)와 지급(applyGradeBonus)이 같은 값을 쓴다. */
export function gradeRewardSeconds(day:Day,id:string,grade:Grade):number{
 const seconds=GRADE_SECONDS[grade]??0;
 if(!seconds||isMyWordId(id)||day.gradeBonus?.ids.includes(id))return 0; // BL-91: own words are study-only
 try{if(!gradeOn())return 0;}catch{return 0;}
 return seconds;
}

/** 답 하나에 붙는 초. 0초 버튼이거나 오늘 이미 센 카드면 그대로 둔다. */
export function applyGradeBonus(day:Day,id:string,grade:Grade):Day{
 const seconds=gradeRewardSeconds(day,id,grade),bonus=day.gradeBonus;
 if(!seconds)return day;
 return {...day,gradeBonus:{seconds:(bonus?.seconds??0)+seconds,ids:[...(bonus?.ids??[]),id]}};
}

/** 저장 기록 검사. 모양이 틀리면 그 날의 이 칸만 따로 보관된다(safeLoad가 하루의 칸마다 나눈다). */
export function validateGradeBonus(v:unknown):void{
 if(v===undefined)return;
 const b=v as GradeBonus;
 if(!b||!Number.isSafeInteger(b.seconds)||b.seconds<0||b.seconds>2*100000||!Array.isArray(b.ids)||b.ids.length>100000||b.ids.some(id=>typeof id!=='string'))throw new Error('단어 초 보상 기록을 확인해 주세요.');
}

/**
 * 정직도: 좋음·쉬움을 누른 카드가 그 카드의 다음 복습(다른 날, 되돌리지 않은 답)에서도 좋음 이상인 비율.
 * 체크만 하면 좋음·쉬움 뒤에 자주 틀려서 낮아진다. 다음 복습이 아직 없는 답은 세지 않는다.
 */
export function wordHonesty(history:Pick<ReviewEvent,'wordId'|'day'|'grade'|'voidedAt'>[],range:{from?:string;to?:string}={}){
 const live=history.filter(e=>!e.voidedAt),byWord=new Map<string,typeof live>();
 for(const e of live){const list=byWord.get(e.wordId)??[];list.push(e);byWord.set(e.wordId,list);}
 let checked=0,honest=0;
 for(const list of byWord.values())list.forEach((e,i)=>{
  if(e.grade!==Rating.Good&&e.grade!==Rating.Easy)return;
  if(range.from&&e.day<range.from||range.to&&e.day>range.to)return;
  const next=list.slice(i+1).find(n=>n.day>e.day);if(!next)return;
  checked++;if(next.grade>=Rating.Good)honest++;
 });
 return {checked,honest,rate:checked?honest/checked:null};
}
export const honestyOf=(data:RoutineData,range?:{from?:string;to?:string})=>wordHonesty(data.reviewHistory??[],range);
