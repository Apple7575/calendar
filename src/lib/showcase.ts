import {useSyncExternalStore} from 'react';
import {addDays} from './dateUtils';
import type {CalendarEvent} from './eventMerge';
import {BookSession} from './bookStudy';
import type {StudyReservation} from './studyReservation';
import {PublishedDeck} from './japaneseDeck';
import {PROPOSED_MONEY_RATES,recordMoneyExpense,reconcileMoneyRewards,startMoneyRewards} from './moneyRewards';
import {saveGoal,setGoalLinks} from './routineGoals';
import {DEFAULT_MORNING,emptyData,mergePublishedDeck,routineDay,RoutineData,withDay} from './routineModel';

/**
 * BL-39 예시 기록 모드. 포트폴리오 캡처를 개인 기록 없이 찍으려고, 화면만 예시 데이터로 보여 준다.
 * - 켠 상태는 메모리에만 둔다. 앱을 다시 열면 꺼진다(저장하지 않음).
 * - 켜져 있는 동안 RootNavigator는 RoutineProvider 대신 ShowcaseRoutineProvider를 쓴다: 저장·백업·스크린타임·위젯 0.
 */
let on=false;
const listeners=new Set<()=>void>();
export function isShowcase(){return on;}
export function setShowcase(next:boolean){if(on===next)return;on=next;listeners.forEach(l=>l());}
function subscribe(l:()=>void){listeners.add(l);return()=>{listeners.delete(l);};}
export function useShowcase(){return useSyncExternalStore(subscribe,isShowcase,isShowcase);}

/**
 * 예시 모드에서 열 수 있는 화면(읽기 위주, 네이티브·서버를 부르지 않음). 나머지는 "예시 모드에서는 열지 않아요"로 막는다.
 * 큰 타이머(FocusTimer·BookStudy), 잠금·스크린타임(EmergencyUnlock·RoutineScreenTime·ScreenTimeTest·GuidedRoutine),
 * 백업, 말하기(AI 호출), 일기·일정·사진(서버 기록), 설정(계정 이메일·규칙 스위치)은 여기에 없어서 막힌다. 끄기는 위쪽 띠에서 한다.
 */
export const SHOWCASE_ROUTES:ReadonlySet<string>=new Set([
 'Main','GoalDetail','StudyHistory','StudyLog','StudyForecast','StreakDetail','DailyTimeline','MoneyWallet','RoutineHistory','DeckCards',
]);
export const showcaseAllows=(route:string)=>SHOWCASE_ROUTES.has(route);

// 직접 만든 쉬운 단어와 예문(교재 원문 아님). 음성은 없다.
const WORDS:[string,string,string,string,string,string][]=[
 ['勉強','べんきょう','공부','毎日少し勉強します。','まいにち すこし べんきょうします。','매일 조금 공부해요.'],
 ['約束','やくそく','약속','友達と約束しました。','ともだちと やくそくしました。','친구와 약속했어요.'],
 ['習慣','しゅうかん','습관','朝の習慣を作りたいです。','あさの しゅうかんを つくりたいです。','아침 습관을 만들고 싶어요.'],
 ['目標','もくひょう','목표','今月の目標を書きました。','こんげつの もくひょうを かきました。','이번 달 목표를 적었어요.'],
 ['集中','しゅうちゅう','집중','静かな部屋で集中します。','しずかな へやで しゅうちゅうします。','조용한 방에서 집중해요.'],
 ['休憩','きゅうけい','휴식','五分だけ休憩しましょう。','ごふんだけ きゅうけいしましょう。','5분만 쉬어요.'],
 ['復習','ふくしゅう','복습','寝る前に復習します。','ねるまえに ふくしゅうします。','자기 전에 복습해요.'],
 ['準備','じゅんび','준비','明日の準備をしました。','あしたの じゅんびを しました。','내일 준비를 했어요.'],
 ['続ける','つづける','계속하다','毎日続けることが大切です。','まいにち つづけることが たいせつです。','매일 계속하는 게 중요해요.'],
 ['始める','はじめる','시작하다','今日から始めます。','きょうから はじめます。','오늘부터 시작해요.'],
 ['経験','けいけん','경험','いい経験になりました。','いい けいけんに なりました。','좋은 경험이 됐어요.'],
 ['計画','けいかく','계획','週末の計画を立てます。','しゅうまつの けいかくを たてます。','주말 계획을 세워요.'],
];
const DECK:PublishedDeck={schema:'routine.japanese-deck.v1',id:'showcase-words',name:'예시 단어장',revision:'showcase-1',notes:WORDS.map(([Word,Word_Reading,Word_Meaning,Sentence,Sentence_Reading,Sentence_Meaning],i)=>({
 ID:`showcase_${i+1}`,Word,Word_Reading,Word_Meaning,Hint:'',Sentence,Sentence_Reading,Sentence_Meaning,Grammar_Note:'',Card_Level:'N3',Make_Sentence_Card:false,Word_Audio:'',Sentence_Audio:'',Tags:['예시'],
}))};

/** 공부한 날 무늬(30일). 같은 날짜에는 늘 같은 화면이 나오도록 무작위를 쓰지 않는다. 0은 쉰 날. */
const STUDY_MINUTES=[45,30,0,60,25,50,40,35,0,55,30,45,20,65,40,0,50,35,45,30,60,25,0,40,55,35,50,30,45,25];
const SUBJECT_OF=(i:number)=>i%3===0?'영어':'일본어';
// 목표 화면은 메모가 있는 공부만 '공부한 날'로 센다(isGoalLinkedStudyDay).
const NOTE_OF=(i:number)=>i%3===0?'면접 답변 하나를 영어로 소리 내어 연습':'N3 단어 복습하고 예문 3개 읽기';
const at=(key:string,hour:number,minute=0)=>{const [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d,hour,minute);};

/** 오늘을 끝으로 한 30일 예시 기록. 실제 기록에서 아무것도 복사하지 않는다. */
export function showcaseData(now:Date=new Date()):RoutineData{
 const today=routineDay(now),first=addDays(today,-29);
 let data=mergePublishedDeck(emptyData(),DECK,at(first,8));
 const ids=data.words.map(w=>w.id);
 data=startMoneyRewards(data,first,'showcase-wallet',PROPOSED_MONEY_RATES,at(first,7));
 const sessions:BookSession[]=[];
 for(let i=0;i<30;i++){
  const key=addDays(first,i),minutes=STUDY_MINUTES[i],last=i===29,rest=minutes===0;
  // 오늘은 아침만 하고 공부는 아직이라, 화면에 "오늘 할 일"이 남아 보인다.
  const morning=rest?[true,true,false]:[true,true,true];
  const done=last||rest?[]:ids.slice(i%ids.length,i%ids.length+4);
  const before=data;
  data=withDay(data,key,d=>({...d,morningPlan:DEFAULT_MORNING.map(s=>({...s})),morning,paid:{...d.paid,morning:rest?5:10,gym:i%4===1?30:0},complete:done,responses:done.length,studySeconds:done.length*45}));
  data=reconcileMoneyRewards(before,data,key,at(key,21));
  if(!last&&!rest){
   const start=at(key,19,30),seconds=minutes*60;
   sessions.push({id:`showcase-s${i}`,subject:SUBJECT_OF(i),startedAt:start.toISOString(),completedAt:new Date(start.getTime()+seconds*1000).toISOString(),seconds,note:NOTE_OF(i),next:''});
  }
 }
 data={...data,bookSessions:sessions};
 // BL-70(Felix·Mason): 예약 지킴 카드와 "잘 지키는 시간" 버튼이 예시에서도 보이게 하는 예약 줄. 공부는 매일 19:30에 시작하므로
 // 저녁(18~21시)에 고른 예약은 지키고, 낮·아침 예약은 못 지킨 것, "오늘은 끝"과 답 없이 닫은 질문도 섞는다.
 // 지킨 줄에는 rewardedAt을 미리 적어 둬서 예시 데이터가 보상 정산으로 바뀌지 않게 한다(예시 화면 숫자 그대로).
 const ask=(i:number,h:number,m:number)=>at(addDays(first,i),h,m).getTime();
 const rows:StudyReservation[]=[
  {id:'showcase-r1',subject:SUBJECT_OF(3),askedAt:ask(3,19,0),choice:'30m',answeredAt:ask(3,19,0),at:ask(3,19,30),rewardedAt:ask(3,19,30)},
  {id:'showcase-r2',subject:SUBJECT_OF(5),askedAt:ask(5,19,15),choice:'10m',answeredAt:ask(5,19,15),at:ask(5,19,25),rewardedAt:ask(5,19,30)},
  {id:'showcase-r3',subject:SUBJECT_OF(10),askedAt:ask(10,13,0),choice:'30m',answeredAt:ask(10,13,0),at:ask(10,13,30)},
  {id:'showcase-r4',subject:SUBJECT_OF(13),askedAt:ask(13,19,0),choice:'30m',answeredAt:ask(13,19,0),at:ask(13,19,30),rewardedAt:ask(13,19,30)},
  {id:'showcase-r5',subject:SUBJECT_OF(17),askedAt:ask(17,9,0),choice:'10m',answeredAt:ask(17,9,0),at:ask(17,9,10)},
  {id:'showcase-r6',subject:SUBJECT_OF(20),askedAt:ask(20,20,30),choice:'none',answeredAt:ask(20,20,30)},
  {id:'showcase-r7',subject:SUBJECT_OF(24),askedAt:ask(24,19,15),choice:'10m',answeredAt:ask(24,19,15),at:ask(24,19,25),rewardedAt:ask(24,19,30)},
  {id:'showcase-r8',subject:SUBJECT_OF(26),askedAt:ask(26,20,40),closedAt:ask(26,20,41)},
 ];
 data={...data,studyReservations:rows};
 data=recordMoneyExpense(data,'showcase-expense-1',4500,'카페에서 공부',at(addDays(today,-3),15));
 const goalTime=at(first,9);
 data=saveGoal(data,{title:'JLPT N3 합격',why:'일본 회사 면접에서 일본어로 자기소개하려고',dueDate:addDays(today,60),weeklyTargetDays:5},undefined,goalTime);
 data=saveGoal(data,{title:'영어 면접 준비',why:'해외 개발자 면접을 영어로 보려고',dueDate:addDays(today,90),weeklyTargetDays:3},undefined,new Date(goalTime.getTime()+1000));
 const [jp,en]=data.goals!;
 data=setGoalLinks(data,jp.id,{subjects:['일본어'],deckIds:[data.decks[0].id]},goalTime);
 data=setGoalLinks(data,en.id,{subjects:['영어'],deckIds:[]},goalTime);
 return data;
}

/** 오늘 탭 '오늘 일정' 칸의 예시. 실제 일정(Supabase·구글)은 예시 모드에서 부르지 않는다. */
export function showcaseEvents(dateKey:string):CalendarEvent[]{
 const iso=(hour:number,minute=0)=>at(dateKey,hour,minute).toISOString();
 return [
  {id:'showcase-event-1',source:'local',title:'영어 모의 면접 연습',startAt:iso(19,0),endAt:iso(19,30),allDay:false},
  {id:'showcase-event-2',source:'local',title:'N3 단어 복습',startAt:iso(21,0),endAt:iso(21,20),allDay:false},
 ];
}
