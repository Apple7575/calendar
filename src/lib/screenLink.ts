import {routineDay} from './routineModel';
import {routineSlotAt,type RoutineSlot} from './routineTimes';

/**
 * BL-27: 화면만 여는 링크 4개. NFC 태그·단축어·위젯이 연다(BL-28, docs/nfc-shortcut-setup.md).
 *   calendarapp://diary                 → 오늘(04시 기준) 일기 쓰기
 *   calendarapp://today                 → 오늘 탭
 *   calendarapp://goal                  → 목표 탭 (BL-65 잠금 화면 목표 위젯)
 *   calendarapp://routine?slot=morning  → 아침 루틴 (slot=evening → 저녁 루틴)
 *   calendarapp://place?name=desk|bed|door → BL-119 태그 자리마다 다른 화면: desk=오늘 탭, bed=저녁 루틴(시간 상관없이), door=시간에 맞는 루틴(routine과 같음)
 *   calendarapp://routine               → 04~12시 아침, 21~04시 저녁, 그 사이는 오늘 탭(지금 할 일 카드가 고른다)
 * calendarapp://는 어느 앱·웹페이지나 열 수 있다. 그래서 focusLink.ts와 같은 규칙을 지킨다(screenLinkSafety.test.ts):
 * 화면만 옮긴다. 기록·보상·잠금을 바꾸지 않는다. 링크에 붙은 다른 값은 쓰지 않는다. 60초 지난 링크는 버린다.
 */
export const SCREEN_LINK_MAX_AGE_MS=60000;

export type TagPlace='desk'|'bed'|'door';
export type ScreenLink={kind:'diary'}|{kind:'today'}|{kind:'goal'}|{kind:'routine';slot?:RoutineSlot}|{kind:'place';place:TagPlace};
export type ScreenLinkTarget=
 |{name:'DiaryEdit';params:{date:string}}
 |{name:'Main';params:{screen:'Today'|'GoalTab'}}
 |{name:'GuidedRoutine';params:{slot:RoutineSlot}};

const LINK=/^calendarapp:\/\/(diary|today|goal|routine|place)\/?(?:\?([^#]*))?(?:#.*)?$/i;

/** 우리 링크면 종류를, 아니면 null. routine의 slot은 morning·evening만 받고, 다른 값이면 링크 전체를 버린다. */
export function parseScreenLink(url:string|null|undefined):ScreenLink|null{
 if(typeof url!=='string')return null;
 const m=LINK.exec(url.trim());
 if(!m)return null;
 const kind=m[1].toLowerCase();
 if(kind==='diary')return {kind:'diary'};
 if(kind==='today')return {kind:'today'};
 if(kind==='goal')return {kind:'goal'};
 if(kind==='place'){
  const names=(m[2]??'').split('&').filter(p=>/^name=/i.test(p)).map(p=>p.slice(5).toLowerCase());
  return names.length===1&&(names[0]==='desk'||names[0]==='bed'||names[0]==='door')?{kind:'place',place:names[0]}:null;
 }
 const slots=(m[2]??'').split('&').filter(p=>/^slot=/i.test(p)).map(p=>p.slice(5).toLowerCase());
 if(!slots.length)return {kind:'routine'};
 if(slots.length===1&&(slots[0]==='morning'||slots[0]==='evening'))return {kind:'routine',slot:slots[0]};
 return null;
}

/** 여는 순간의 시각으로 화면을 정한다(링크가 온 때가 아니라). */
export function screenLinkTarget(link:ScreenLink,now=Date.now()):ScreenLinkTarget{
 if(link.kind==='diary')return {name:'DiaryEdit',params:{date:routineDay(new Date(now))}};
 if(link.kind==='goal')return {name:'Main',params:{screen:'GoalTab'}};
 if(link.kind==='place'&&link.place==='bed')return {name:'GuidedRoutine',params:{slot:'evening'}};
 if(link.kind==='place'&&link.place==='desk')return {name:'Main',params:{screen:'Today'}};
 const slot=link.kind==='routine'?link.slot??routineSlotAt(now):link.kind==='place'?routineSlotAt(now):null;
 return slot?{name:'GuidedRoutine',params:{slot}}:{name:'Main',params:{screen:'Today'}};
}

type StackState={index?:number;routes:{name:string;params?:object}[]}|undefined;
/** 일기 날짜·루틴 slot이 같은 화면인가. Main은 params가 탭 고르기뿐이라 이름만 본다. */
function sameScreen(route:{name:string;params?:object},target:ScreenLinkTarget){
 if(route.name!==target.name)return false;
 if(target.name==='Main')return true;
 const p=(route.params??{}) as Record<string,unknown>;
 return Object.entries(target.params).every(([k,v])=>p[k]===v);
}
/**
 * 같은 화면을 두 번 쌓지 않고, 열려 있는 화면의 내용(날짜·slot)을 바꾸지 않는다(focusLinkMove와 같은 규칙 + Felix 리뷰 ①).
 * - 맨 위가 같은 이름: 그대로 둔다(날짜·slot이 달라도). 쓰던 일기·하던 루틴을 링크가 바꾸지 않게. 단 Main은 탭만 바꾼다(navigate).
 * - 아래에 같은 화면(같은 날짜·slot)이 있으면 거기로 돌아간다(popTo). 쓰던 일기가 위에 있으면 DiaryEditScreen의 beforeRemove가 먼저 묻는다.
 * - 아래에 이름만 같은 화면(다른 날짜·slot)이 있으면 그 위에 새로 쌓는다(push). popTo로 그 화면의 params를 바꾸면 쓰던 글·루틴 상태가
 *   섞이거나 사라지고 beforeRemove도 묻지 않는다(Sophie 리뷰). 뒤로 가면 쓰던 화면이 그대로 있다.
 * - 없으면 연다(navigate).
 */
export function screenLinkMove(state:StackState,target:ScreenLinkTarget):'stay'|'popTo'|'push'|'navigate'{
 const routes=state?.routes??[],top=routes[state?.index??routes.length-1];
 // 큰 타이머가 맨 위면 어떤 화면 링크도 집중 화면을 덮거나 빼지 않는다(대표님 #33 "끝내고 싶은 마음 줄이기", Paul 11/8).
 if(top?.name==='FocusTimer')return 'stay';
 if(top?.name===target.name)return target.name==='Main'?'navigate':'stay';
 if(routes.some(r=>sameScreen(r,target)))return 'popTo';
 return routes.some(r=>r.name===target.name)?'push':'navigate';
}

// 로그인·불러오기·내비게이션 준비 전에 온 링크는 여기서 한 번 기다린다(focusLink와 따로, 같은 방식).
let pending:{link:ScreenLink;at:number}|null=null;
const listeners=new Set<()=>void>();

export function holdScreenLink(url:string|null|undefined,now=Date.now()){
 const link=parseScreenLink(url);
 if(!link)return false;
 pending={link,at:now};
 listeners.forEach(l=>l());
 return true;
}
export function takeScreenLink(){const held=pending;pending=null;return held?.link??null}
export function onScreenLink(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener)}}

type Move=(name:ScreenLinkTarget['name'],params:ScreenLinkTarget['params'])=>void;
export type ScreenLinkNav={isReady?:()=>boolean;getRootState?:()=>StackState;navigate:Move;popTo:Move;push:Move};
/** 준비되면 기다리던 링크를 연다. 'waiting'은 다음에 다시, 너무 오래됐거나 이동이 실패하면 버린다. */
export function openPendingScreenLink(state:{signedIn:boolean;ready:boolean},nav:ScreenLinkNav,now=Date.now()):'opened'|'waiting'|'none'{
 if(!pending)return 'none';
 if(now-pending.at>SCREEN_LINK_MAX_AGE_MS){takeScreenLink();return 'none'}
 if(!state.signedIn||!state.ready||nav.isReady?.()===false)return 'waiting';
 const link=takeScreenLink();
 if(!link)return 'none';
 try{
  const target=screenLinkTarget(link,now),move=screenLinkMove(nav.getRootState?.(),target);
  if(move==='popTo')nav.popTo(target.name,target.params);
  else if(move==='push')nav.push(target.name,target.params);
  else if(move==='navigate')nav.navigate(target.name,target.params);
  return 'opened';
 }catch{return 'none'}
}
