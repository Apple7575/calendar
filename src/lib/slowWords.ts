import {Rating} from 'ts-fsrs';
import type {RoutineData,Word} from './routineModel';
import type {ReviewEvent} from './studyHistory';

export const SLOW_WORD_MIN_SAMPLES=5;
export const SLOW_WORD_RATIO=2;
export type SlowWordRow={word:Word;seconds:number;averageSeconds:number;samples:number;ratio:number;at:string};

/** Idea #90: derived, read-only view. No grading, scheduling, reward or storage writes. */
export function slowWords(data:RoutineData):{rows:SlowWordRow[];eligibleDecks:number}{
 const decks=new Set(data.decks.filter(d=>d.active).map(d=>d.id));
 const words=new Map(data.words.filter(w=>w.active!==false&&w.kind!=='sentence'&&decks.has(w.deckId)).map(w=>[w.id,w]));
 const latest=new Map<string,ReviewEvent>();
 const baseline=new Map<string,{total:number;count:number}>();
 for(const event of data.reviewHistory??[]){
  const word=words.get(event.wordId);
  if(!word||word.deckId!==event.deckId||event.voidedAt||event.phase!=='review'||!Number.isFinite(Date.parse(event.at)))continue;
  const previous=latest.get(event.wordId);
  // The later array item breaks equal timestamps, matching append-only answer history.
  if(!previous||Date.parse(event.at)>=Date.parse(previous.at))latest.set(event.wordId,event);
  if((event.grade!==Rating.Good&&event.grade!==Rating.Easy)||!validSeconds(event.seconds))continue;
  const value=baseline.get(event.deckId)??{total:0,count:0};
  baseline.set(event.deckId,{total:value.total+event.seconds,count:value.count+1});
 }
 const rows:SlowWordRow[]=[];
 for(const [id,event] of latest){
  const sample=baseline.get(event.deckId);
  if(!sample||sample.count<SLOW_WORD_MIN_SAMPLES||!validSeconds(event.seconds)||(event.grade!==Rating.Good&&event.grade!==Rating.Easy))continue;
  const averageSeconds=sample.total/sample.count;
  if(event.seconds<averageSeconds*SLOW_WORD_RATIO)continue;
  rows.push({word:words.get(id)!,seconds:event.seconds,averageSeconds,samples:sample.count,ratio:event.seconds/averageSeconds,at:event.at});
 }
 rows.sort((a,b)=>b.ratio-a.ratio||b.seconds-a.seconds||a.word.id.localeCompare(b.word.id));
 return {rows,eligibleDecks:[...baseline.values()].filter(s=>s.count>=SLOW_WORD_MIN_SAMPLES).length};
}
function validSeconds(seconds:number):boolean{return Number.isFinite(seconds)&&seconds>0&&seconds<=120;}
