import type {RoutineData} from './routineModel';
import {getDay,morningSteps} from './routineModel';
import {eveningRequiredDone,eveningSteps} from './dailyPlan';
import {completedHabitGoal,focusSubject,habitOrderPolicy,type HabitGoal} from './habitOrder';
import {nextPriorityTask,priorityPlan} from './priorityPlan';
import {routineStreak} from './routineActivity';
import {addDays} from './dateUtils';
import {ROUTINE_TIMES,routineSlotAt} from './routineTimes';
import {bookRestOvertime} from './bookTimerTime';

/**
 * 홈 맨 위 '지금 할 일' 카드 (BL-19, 대표님 결정 2026-11-08: 규칙 B, 저녁 21시, 12시 뒤 아침 루틴 내림).
 * 내 실천 순서(orderProgress → habitOrderPolicy)에서 아직 안 한 첫 칸을 고른다. 시간은 저녁 21시와 아침 12시 두 곳에서만 본다.
 * 화면 없는 순수 함수다. 보상·벌점·잠금은 계산하지 않고, 카드가 어느 화면을 열지만 정한다.
 * 캐릭터 짝은 Diana 표(team-reports/design/home-now-card/character-scenes.md)를 따른다.
 */
export type NowKind='focusRun'|'rest'|'morning'|'priority'|'planFocus'|'focus'|'words'|'gym'|'book'|'evening'|'done';
export type NowTarget={screen:'FocusTimer'|'GuidedRoutine'|'PriorityPlan'|'BookStudy'|'Study'|'RoutineWorkout';slot?:'morning'|'evening';day?:string};
export type NowScene='normal'|'firstDay'|'longBreak';
export type NowStep={goal:HabitGoal|'evening';label:string;done:boolean;current:boolean};
export type CharacterId='C01'|'C02'|'C03'|'C04'|'C05';
/** 홈에서 고양이가 나오는 자리의 친구(대표님 BL-107: 노란 고양이 자리에 검은 고양이). 홈 밖의 활동 장면은 노란 고양이 그대로. */
export const HOME_CAT='C05' as const;
/** character가 null이면 친구를 그리지 않는다(집중 타이머 중, 대표님 #37). topCrop은 June 구현 값(친구 머리 위 여백을 지금 고양이와 같게). */
export type NowCard={kind:NowKind;title:string;detail:string;button:string;target?:NowTarget;subject?:string;steps:NowStep[];morningStep?:number;scene:NowScene;character:CharacterId|null;intro:string;loop:string;topCrop:number};

/** 시간 기준은 Ian의 routineTimes와 하나(BL-27): 04~12시 아침, 21~04시 저녁. */
export const NOW_CARD_TIMES=ROUTINE_TIMES;
/** 친구별 머리 위 자르기(June 11/8, character-scenes/README.md). 한 장면 안에서는 바꾸지 않는다. */
export const FRIEND_TOP_CROP:Record<CharacterId,number>={C01:.31,C02:.31,C03:.33,C04:.30,C05:.30};
const NIGHT_TOP_CROP=.37;
/** 마지막 실천 뒤 이만큼 지나 열면 '오래 쉼' 인사(Diana 질문 2, Felix 제안). 끊긴 날 수는 말하지 않는다. */
export const LONG_BREAK_DAYS=3;
const ROTATION:CharacterId[]=['C01','C02','C03',HOME_CAT];

const shortLabel=(goal:HabitGoal|'evening')=>goal==='morning'?'아침':goal==='evening'?'저녁':goal==='words'?'단어':goal==='gym'?'운동':goal==='book'?'손글씨':focusSubject(goal)??goal;
const hourOf=(now:number)=>new Date(now).getHours();
const isEvening=(now:number)=>routineSlotAt(now)==='evening';
const isMorning=(now:number)=>routineSlotAt(now)==='morning';
/** 날짜마다 돌아가는 친구(다 끝남·처음·오래 쉼). 하루 안에서는 바뀌지 않는다. */
export function rotatingCharacter(dayKey:string):CharacterId{const [y,m,d]=dayKey.split('-').map(Number);const n=Math.floor(Date.UTC(y,m-1,d)/86400000);return ROTATION[((n%4)+4)%4];}

function sceneOf(data:RoutineData,dayKey:string,doneToday:boolean,completedDays:string[]):NowScene{
 if(doneToday)return 'normal';
 const before=completedDays.filter(k=>k<dayKey).sort();
 if(!before.length)return Object.keys(data.days??{}).some(k=>k<dayKey)?'longBreak':'firstDay';
 return addDays(before[before.length-1],LONG_BREAK_DAYS)<=dayKey?'longBreak':'normal';
}

export function homeNowCard(data:RoutineData,dayKey:string,now=Date.now()):NowCard{
 const day=getDay(data,dayKey),timer=data.bookTimer;
 const evening=eveningSteps(data,dayKey),eveningDone=evening.length===0||eveningRequiredDone(data,dayKey);
 const morningTotal=morningSteps(data,dayKey).length,morningDone=day.paid.morning>0,morningCount=day.morning.filter(Boolean).length;
 const plan=priorityPlan(data,dayKey),pending=nextPriorityTask(data,dayKey,now);
 const progress=day.orderProgress,policy=habitOrderPolicy(data);
 const ordered=progress?progress.status==='active'||progress.status==='complete':policy.enabled;
 const sequence:HabitGoal[]=progress?.sequence?.length?progress.sequence:policy.sequence;
 const done=(g:HabitGoal)=>completedHabitGoal(data,dayKey,g);
 const {todayDone,completedDays}=routineStreak(data,dayKey),scene=sceneOf(data,dayKey,todayDone||morningCount>0||day.evening?.some(Boolean)===true,completedDays);
 const rotate=rotatingCharacter(dayKey);
 // 카드 내용을 고른다. 위에서부터 처음 맞는 줄.
 let card:Omit<NowCard,'steps'|'scene'|'topCrop'>;
 const priority=():typeof card=>({kind:'priority',title:pending!.subject,detail:pending!.nextAction||pending!.action,button:'지금 시작',subject:pending!.subject,character:HOME_CAT,intro:'A31',loop:'A01'});
 const planFocus=(subject?:string):typeof card=>({kind:'planFocus',title:subject?`${subject} · 첫 공부 준비하기`:'첫 공부 준비하기',detail:'무엇을 할지 한 줄만 정하면 시작 버튼만 누르면 돼요.',button:'준비하기',target:{screen:'PriorityPlan',day:dayKey},subject,character:HOME_CAT,intro:'A32',loop:'A32'});
 const morning=():typeof card=>({kind:'morning',title:'아침 루틴',detail:morningCount?`${morningCount}/${morningTotal} · 이어서 해요`:'작게 시작해도 좋아요',button:morningCount?'이어하기':'아침 루틴 시작',target:{screen:'GuidedRoutine',slot:'morning'},character:'C01',intro:morningCount?(['A11','A12','A13'][Math.min(2,morningCount-1)]):'A04',loop:morningCount?(['A11','A12','A13'][Math.min(2,morningCount-1)]):'A01'});
 // 저녁 루틴까지 마친 밤은 남은 칸을 더 내밀지 않는다.
 // W2-6 (BL-51): at night after the evening routine, steps of my order still left → only the routine is done.
 // In the day branch the routine may be what was skipped (morning after noon), so it keeps '오늘 할 일 끝' (Grace review).
 const doneCard=(night=false):typeof card=>({kind:'done',title:night&&ordered&&sequence.some(g=>!done(g))?'오늘 루틴 끝':'오늘 할 일 끝',detail:'내일 첫 공부도 준비해 둘까요?',button:'내일 준비',target:{screen:'PriorityPlan',day:addDays(dayKey,1)},character:rotate,intro:'A27',loop:'A01'});
 const goalCard=(g:HabitGoal):typeof card=>{
  if(g==='morning')return morning();
  if(g==='words')return {kind:'words',title:'단어 학습',detail:'오늘 단어부터 넘겨요',button:'단어 학습',target:{screen:'Study'},character:'C02',intro:'A17',loop:'A17'};
  if(g==='gym')return {kind:'gym',title:'운동',detail:'헬스장 또는 집에서',button:'운동 기록',target:{screen:'RoutineWorkout'},character:'C03',intro:'A15',loop:'A01'};
  if(g==='book')return {kind:'book',title:'손글씨 공부',detail:'책을 펴고 첫 줄부터',button:'공부 시작',target:{screen:'BookStudy'},character:HOME_CAT,intro:'A31',loop:'A01'};
  const subject=focusSubject(g)!;
  if(pending&&pending.subject===subject)return priority();
  if(!plan)return planFocus(subject);
  return {kind:'focus',title:`${subject} 집중`,detail:'오늘 계획 밖의 과목이에요 · 공부 화면에서 시작해요',button:'공부 화면',target:{screen:'BookStudy'},subject,character:HOME_CAT,intro:'A31',loop:'A01'};
 };
 // 단계 끝 대기(awaitingChoice, 앱은 잠겨 있음)는 집중 중, 저절로 끝난 휴식(restEndedAt)은 쉬는 중으로 본다.
 // 공부 화면·집중 링크와 같은 규칙(focusFlowStage, Grace 리뷰 1).
 const waiting=timer?.awaitingChoice===true,restOver=!!timer&&!waiting&&bookRestOvertime(timer,now)!==null;
 if(timer&&(timer.phase!=='idle'||waiting||restOver)){
  card=timer.phase==='break'||restOver?{kind:'rest',title:'쉬는 중',detail:`${timer.subject} · 쉬고 이어서 해요`,button:'타이머로',target:{screen:'FocusTimer'},subject:timer.subject,character:HOME_CAT,intro:'A39',loop:'A01'}
   // #37: 집중 중에는 카드에 친구를 넣지 않는다(집중 화면에 FocusMascot이 따로 있다).
   :{kind:'focusRun',title:'집중 이어 가기',detail:timer.subject,button:'타이머로',target:{screen:'FocusTimer'},subject:timer.subject,character:null,intro:'',loop:''};
 }else if(isEvening(now)&&!eveningDone){
  card={kind:'evening',title:'저녁 루틴',detail:'오늘을 정리하는 시간이에요',button:'저녁 루틴 시작',target:{screen:'GuidedRoutine',slot:'evening'},character:'C03',intro:hourOf(now)>=22||hourOf(now)<4?'A05':'A51',loop:'A16'};
 }else if(isEvening(now)&&evening.length>0){
  card=doneCard(true);
 }else{
  const next=ordered?sequence.find(g=>!done(g)&&!(g==='morning'&&!isMorning(now))):undefined;
  if(next)card=goalCard(next);
  else if(isMorning(now)&&!morningDone)card=morning();
  else if(pending)card=priority();
  else if(!plan&&!isEvening(now))card=planFocus();
  else card=doneCard();
 }
 // 처음 쓰는 날·오래 쉼은 친구 인사만 바꾼다(카드 내용은 그대로, 집중 중에는 바꾸지 않는다).
 if(scene!=='normal'&&card.kind!=='focusRun'&&card.kind!=='rest')card={...card,character:rotate,intro:scene==='firstDay'?'A02':'A10',loop:'A01'};
 const night=card.kind==='evening'&&card.intro==='A05';
 const currentGoal:HabitGoal|'evening'|undefined=card.kind==='evening'?'evening':card.kind==='morning'?'morning':card.subject?sequence.find(g=>focusSubject(g)===card.subject):card.kind==='words'?'words':card.kind==='gym'?'gym':card.kind==='book'?'book':undefined;
 const steps:NowStep[]=ordered?[...sequence.map(g=>({goal:g,label:shortLabel(g),done:done(g),current:g===currentGoal})),...(evening.length?[{goal:'evening' as const,label:'저녁',done:eveningDone,current:currentGoal==='evening'}]:[])]:[];
 const topCrop=card.character?night?NIGHT_TOP_CROP:FRIEND_TOP_CROP[card.character]:0;
 return {...card,steps,scene,topCrop,...(card.kind==='morning'?{morningStep:morningCount}:{})};
}
