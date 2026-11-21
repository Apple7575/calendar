// 단어 라디오의 듣는 덱(#HC56U). 학습 기록(RoutineData)에서 계산만 한다: 아무것도 저장하지 않고 진도·보상·복습 일정을 건드리지 않는다.
// 덱마다 "어떤 카드를 어떤 순서로"만 정하고, 듣는 순서(단어 → 예문)·거른 단어 빼기는 commuteRadio.radioSteps가 한다.
import {State} from 'ts-fsrs';
import {getDay,type Day,type RoutineData,type Word} from './routineModel';
import {lapseCount} from './lapseWords';
import {radioSteps,radioTodayWords,type RadioContent,type RadioStep} from './commuteRadio';

export const RADIO_DECK_IDS=['today','wrong','recent','stale','favorite'] as const;
export type RadioDeckId=(typeof RADIO_DECK_IDS)[number];
/** 한 덱에 넣는 카드 수의 위(자주 틀린·오래 안 본·즐겨찾기). 몇천 장을 한꺼번에 틀지 않는다. */
export const RADIO_DECK_LIMIT=50;
/** "최근 배운 단어"가 보는 날 수(오늘 포함). */
export const RADIO_RECENT_DAYS=7;
export const RADIO_DECK_LABEL:Record<RadioDeckId,string>={today:'오늘 단어',wrong:'자주 틀린 단어',recent:'최근 배운 단어',stale:'오래 안 본 단어',favorite:'즐겨찾기한 단어'};
export const RADIO_DECK_HINT:Record<RadioDeckId,string>={
 today:'오늘 복습할 단어',
 wrong:`많이 틀린 순서로 ${RADIO_DECK_LIMIT}개까지`,
 recent:`최근 ${RADIO_RECENT_DAYS}일 동안 새로 배운 단어`,
 stale:`본 지 가장 오래된 ${RADIO_DECK_LIMIT}개`,
 favorite:'별표를 눌러 둔 단어',
};

const learned=(w:Word)=>w.card.state!==State.New;
/** key(YYYY-MM-DD)에서 back일 전의 날짜 키. */
export function radioDayBefore(key:string,back:number):string{
 const [y,m,d]=key.split('-').map(Number),at=new Date(y,m-1,d-back);
 return `${at.getFullYear()}-${String(at.getMonth()+1).padStart(2,'0')}-${String(at.getDate()).padStart(2,'0')}`;
}
/** 그날 새로 배운 카드 id: 그날 계획의 새 카드 가운데 끝낸 것 + '새 단어 더 하기'로 끝낸 것. */
function newLearnedOn(day:Day):string[]{
 const review=new Set(day.plan?.reviewIds??[]),done=new Set(day.complete);
 const planned=(day.plan?.ids??[]).filter(id=>!review.has(id)&&done.has(id));
 const extra=[day.additional,...Object.values(day.additionalByDeck??{})].flatMap(p=>p&&p.kind==='new'?[...(p.complete??[]),...(p.completedIds??[])]:[]);
 return [...planned,...extra];
}

/** 덱의 카드(순서 포함). 켜진 덱·숨김·녹음 유무·거른 단어·개수 제한은 radioDeckQueue가 거른다. */
export function radioDeckWords(data:RoutineData,key:string,deck:RadioDeckId):Word[]{
 if(deck==='today')return radioTodayWords(data,key);
 if(deck==='wrong')return data.words.filter(w=>learned(w)&&lapseCount(w)>0).sort((a,b)=>lapseCount(b)-lapseCount(a)||a.card.due.localeCompare(b.card.due)||a.id.localeCompare(b.id));
 if(deck==='stale'){
  const seenAt=(w:Word)=>w.card.last_review??'';
  return data.words.filter(learned).sort((a,b)=>seenAt(a).localeCompare(seenAt(b))||a.id.localeCompare(b.id));
 }
 if(deck==='favorite')return data.words.filter(w=>w.favorite===true);
 // recent: 가까운 날부터, 그날 배운 순서대로. 다시 '새 카드'로 되돌린 것은 뺀다.
 const byId=new Map(data.words.map(w=>[w.id,w])),seen=new Set<string>(),out:Word[]=[];
 for(let back=0;back<RADIO_RECENT_DAYS;back++){
  for(const id of newLearnedOn(getDay(data,radioDayBefore(key,back)))){
   const w=byId.get(id);if(!w||seen.has(id)||!learned(w))continue;seen.add(id);out.push(w);
  }
 }
 return out;
}

/** 그 덱을 틀 때의 듣는 순서. 오늘·최근 배운 단어는 전부, 나머지는 RADIO_DECK_LIMIT장까지. */
export function radioDeckQueue(data:RoutineData,key:string,deck:RadioDeckId,content:RadioContent='both',excluded:ReadonlySet<string>=new Set()):RadioStep[]{
 const limit=deck==='today'||deck==='recent'?Infinity:RADIO_DECK_LIMIT;
 return radioSteps(data,key,radioDeckWords(data,key,deck),content,excluded,limit);
}

/** 덱마다 들을 카드 수(고르는 목록에 보여 준다). 0이면 고를 수 없다. */
export function radioDeckCounts(data:RoutineData,key:string,content:RadioContent='both',excluded:ReadonlySet<string>=new Set()):Record<RadioDeckId,number>{
 const out={} as Record<RadioDeckId,number>;
 for(const deck of RADIO_DECK_IDS)out[deck]=new Set(radioDeckQueue(data,key,deck,content,excluded).map(s=>s.noteId)).size;
 return out;
}
