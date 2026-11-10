// BL-126 얼음·불 화면의 글자와 칸. 기록을 읽기만 하고 저장하지 않는다(시안: team-reports/design/streak-ice-fire A안).
import {addDays,parseDateKey} from './dateUtils';
import {routineStreak,streakRescueNeeds} from './routineActivity';
import type {RoutineData} from './routineModel';
import type {StreakRescue} from './streaks';

export type RescueMode='ice'|'fire';
export type RescueCellState='fire'|'ice'|'double'|'empty';
export type RescueCell={key:string;label:string;role:'past'|'yesterday'|'today';state:RescueCellState;spoken:string};
export type RescueArtId='flameLoop'|'flameIgnite'|'iceFreeze'|'iceIdle'|'iceShatter';

const WEEKDAYS=['일','월','화','수','목','금','토'] as const;
const SPOKEN:Record<RescueCellState,string>={fire:'불',ice:'얼음',double:'2배를 끝내면 이어져요',empty:'기록 없음'};

/** 오늘이 오른쪽 끝인 최근 5일. 월~일 주간 점을 쓰면 월요일에 어제 칸이 없어진다(Diana). */
export function rescueCells(data:RoutineData,today:string,mode:RescueMode):RescueCell[]{
 const streak=routineStreak(data,today),lit=new Set([...streak.completedDays,...streak.bridgedDays]);
 return [4,3,2,1,0].map(ago=>{
  const key=addDays(today,-ago),role=ago===0?'today':ago===1?'yesterday':'past' as RescueCell['role'];
  const state:RescueCellState=mode==='fire'&&ago<2?'fire':ago===0?'double':ago===1?'ice':lit.has(key)?'fire':'empty';
  const label=ago===0?'오늘':ago===1?'어제':WEEKDAYS[parseDateKey(key).getDay()];
  return {key,label,role,state,spoken:`${label} ${SPOKEN[state]}`};
 });
}

export type RescueNeed={id:'morning'|'words'|'focus';label:string;done:number;target:number;met:boolean};
const needLabel=(id:RescueNeed['id'],target:number)=>id==='morning'?'아침 루틴 전체':id==='words'?`아침 단어 ${target}장`:`집중 공부 ${target}분`;
/** 오늘 무엇을 끝내면 되는지. 얼음 화면과 연속 화면, 오늘 탭이 같은 글을 쓴다. */
export function rescueNeeds(data:RoutineData,key:string):RescueNeed[]{
 // 오늘 공부할 단어가 없는 날은 단어 줄이 없다. 판정에서도 이미 채운 것으로 본다.
 return streakRescueNeeds(data,key).filter(n=>n.id!=='words'||n.target>0).map(n=>({...n,label:needLabel(n.id,n.target)}));
}
export const rescueNeedsLine=(needs:RescueNeed[])=>needs.map(n=>n.label).join(' · ');
/** 오늘 탭 한 줄. 끝낸 것은 끝냈다고, 남은 것은 얼마나 했는지 쓴다. */
export const rescueProgressLine=(needs:RescueNeed[])=>needs.map(n=>n.met?`${n.label} 끝`:n.id==='morning'?n.label:n.id==='words'?`아침 단어 ${n.done}/${n.target}장`:`집중 공부 ${n.done}/${n.target}분`).join(' · ');

export function rescueScreenView(data:RoutineData,today:string,mode:RescueMode){
 const {current}=routineStreak(data,today),before=mode==='ice'?current:current-2,after=before+2;
 return {
  mode,before,after,cells:rescueCells(data,today,mode),needs:rescueNeedsLine(rescueNeeds(data,today)),
  title:mode==='ice'?'어제 불이 얼었어요':'얼음을 깼어요!',
  body:mode==='ice'?`오늘 2배를 끝내면 얼음이 깨지고 ${before}일이 이어져요`:`어제도 오늘도 불이 켜졌어요. 연속 ${after}일째예요`,
 };
}

/** 하루에 한 번씩만 뜬다. 이틀 이상 빠졌거나 지킬 숫자가 없으면 rescue가 'none'이라 뜨지 않는다. */
export type RescueShown={ice?:string;fire?:string}|null;
export function rescueScreenDue(rescue:StreakRescue,mode:RescueMode,shown:RescueShown,today:string):boolean{
 return rescue===(mode==='ice'?'open':'done')&&shown?.[mode]!==today;
}
export const parseRescueShown=(raw:string|null):RescueShown=>{
 try{const v=raw?JSON.parse(raw):null;return v&&typeof v==='object'?v as RescueShown:null;}catch{return null;}
};

/** 움직임 시각(ms). README의 표와 같다. 동작 줄이기를 켜면 마지막 모습만 보여 준다. */
export const RESCUE_TIMES={
 ice:{freeze:800,title:1150,idle:1400,button:1500},
 fire:{crack:600,burst:1050,flameIn:1550,spark:1500,todayOn:1860,title:2300,todayLoop:2360,button:2650},
} as const;
export const rescueTicks=(mode:RescueMode)=>[...new Set(Object.values(RESCUE_TIMES[mode]) as number[])].sort((a,b)=>a-b);

/** 오늘 칸의 ×2와 연두 테두리. 불 화면에서는 오늘 불이 켜질 때까지 남는다(Diana). */
export const rescueCellShowsDouble=(mode:RescueMode,cell:Pick<RescueCell,'role'|'state'>,at:number)=>cell.state==='double'||(mode==='fire'&&cell.role==='today'&&at<RESCUE_TIMES.fire.todayOn);

/**
 * 그 시각에 칸 안에서 재생할 그림. 뒤에 오는 것이 위에 그려진다(Rey: 얼음 조각이 앞, 솟는 불이 뒤).
 * 다음 파일로 넘어가는 그림은 첫 프레임에 멈춰 둔다. Rey 파일은 첫 프레임끼리만 이음새가 맞는다.
 */
export function rescueCellArt(mode:RescueMode,cell:Pick<RescueCell,'role'|'state'>,at:number):{id:RescueArtId;loop:boolean;still?:boolean}[]{
 const flame={id:'flameLoop' as const,loop:true},idle={id:'iceIdle' as const,loop:true};
 if(cell.role==='past')return cell.state==='fire'?[flame]:[];
 if(mode==='ice'){
  if(cell.role==='today')return [];
  const t=RESCUE_TIMES.ice;
  return at<t.freeze?[{...flame,still:true}]:at<t.idle?[{id:'iceFreeze',loop:false}]:[idle];
 }
 const t=RESCUE_TIMES.fire,ignite={id:'flameIgnite' as const,loop:false};
 if(cell.role==='today')return at<t.todayOn?[]:at<t.todayLoop?[ignite]:[flame];
 const shatter={id:'iceShatter' as const,loop:false};
 return at<t.crack?[{...idle,still:true}]:at<t.burst?[shatter]:at<t.flameIn?[ignite,shatter]:[flame];
}
