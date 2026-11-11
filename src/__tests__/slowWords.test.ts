import {Rating} from 'ts-fsrs';
import type {Grade} from 'ts-fsrs';
import {addDeck,emptyData,RoutineData} from '../lib/routineModel';
import type {ReviewEvent} from '../lib/studyHistory';
import {slowWords} from '../lib/slowWords';

const now=new Date('2026-11-11T09:00:00+09:00');
function seed():RoutineData{return addDeck(emptyData(),'test',Array.from({length:6},(_,i)=>({front:`word${i}`,back:'뜻'})),'d',now);}
function event(data:RoutineData,i:number,seconds:number,grade:Grade=Rating.Good,at=now.toISOString()):ReviewEvent{
 const word=data.words[i];return {id:`${i}:${seconds}:${at}`,wordId:word.id,deckId:word.deckId,day:'2026-11-11',at,grade,seconds,phase:'review',mode:'daily',before:word.card,after:word.card,completed:true};
}
function history(){const data=seed();return {...data,reviewHistory:[...Array.from({length:5},(_,i)=>event(data,i,5)),event(data,5,30,Rating.Easy)]};}

test('collects latest Good/Easy reviews at least twice their own deck average, without writes',()=>{
 const data=history(),before=JSON.stringify(data);
 const result=slowWords(data);
 expect(result.rows.map(r=>r.word.id)).toEqual(['d:5']);
 expect(result.rows[0]).toMatchObject({seconds:30,averageSeconds:55/6,samples:6});
 expect(JSON.stringify(data)).toBe(before);
});
test('needs five correct timed reviews and has no result for old records without history',()=>{
 const data=history();expect(slowWords(seed()).rows).toEqual([]);
 expect(slowWords({...data,reviewHistory:data.reviewHistory.slice(2)}).rows).toEqual([]);
});
test('latest answer wins by timestamp, not array order; a later failure or fast answer clears the row',()=>{
 const data=history(),later='2026-11-12T00:00:00.000Z';
 for(const e of [event(data,5,5,Rating.Good,later),event(data,5,30,Rating.Again,later)]){
  expect(slowWords({...data,reviewHistory:[e,...data.reviewHistory]}).rows).toEqual([]);
 }
});
test('ignores voided records, invalid timing, sentences and missing or inactive decks/cards',()=>{
 const data=history();
 expect(slowWords({...data,reviewHistory:data.reviewHistory.map(e=>e.wordId==='d:5'?{...e,voidedAt:now.toISOString()}:e)}).rows).toEqual([]);
 for(const seconds of [0,-1,NaN,Infinity,121])expect(slowWords({...data,reviewHistory:data.reviewHistory.map(e=>e.wordId==='d:5'?{...e,seconds}:e)}).rows).toEqual([]);
 for(const change of [{active:false},{kind:'sentence' as const}])expect(slowWords({...data,words:data.words.map(w=>w.id==='d:5'?{...w,...change}:w)}).rows).toEqual([]);
 expect(slowWords({...data,decks:[]} ).rows).toEqual([]);
 expect(slowWords({...data,decks:data.decks.map(d=>({...d,active:false}))}).rows).toEqual([]);
});
test('new and learning answers never enter the review baseline',()=>{
 const data=history();
 for(const phase of ['new','learning','relearning'] as const)expect(slowWords({...data,reviewHistory:data.reviewHistory.map(e=>({...e,phase}))}).rows).toEqual([]);
});
test('separates decks and returns each word once',()=>{
 let data:RoutineData=history();data=addDeck(data,'other',[{front:'other',back:'뜻'}],'en',now);
 const extra=event(data,6,120);
 const result=slowWords({...data,reviewHistory:[...data.reviewHistory!,extra]});
 expect(result.rows.map(r=>r.word.id)).toEqual(['d:5']);
});

test('includes exactly twice the mean, and undoing a later fast answer restores the slow preview',()=>{
 const base=seed();
 // Four 3-second answers plus one 8-second answer average exactly four seconds.
 const boundary={...base,reviewHistory:[...Array.from({length:4},(_,i)=>event(base,i,3)),event(base,5,8)]};
 expect(slowWords(boundary).rows[0]).toMatchObject({seconds:8,averageSeconds:4,ratio:2});
 const data=history(),fast=event(data,5,5,Rating.Good,'2026-11-12T00:00:00.000Z');
 expect(slowWords({...data,reviewHistory:[...data.reviewHistory,fast]}).rows).toEqual([]);
 const undone={...fast,voidedAt:'2026-11-12T00:01:00.000Z'};
 expect(slowWords({...data,reviewHistory:[...data.reviewHistory,undone]}).rows.map(r=>r.word.id)).toEqual(['d:5']);
});

test('equal timestamps follow append order and mismatched deck references do not affect the average',()=>{
 const data=history(),fast=event(data,5,5);
 expect(slowWords({...data,reviewHistory:[...data.reviewHistory,fast]}).rows).toEqual([]);
 expect(slowWords({...data,reviewHistory:[fast,...data.reviewHistory]}).rows.map(r=>r.word.id)).toEqual(['d:5']);
 const wrongDeck={...event(data,5,120),deckId:'missing'};
 expect(slowWords({...data,reviewHistory:[...data.reviewHistory,wrongDeck]}).rows.map(r=>r.word.id)).toEqual(['d:5']);
});
