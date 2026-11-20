import {createEmptyCard,State} from 'ts-fsrs';
import {n3Deck} from '../lib/n3Deck';
import {emptyData,encodeCard,flagWord,mergePublishedDeck,planStudy,routineDay,type RoutineData} from '../lib/routineModel';
import {RADIO_GAP_MS,radioCanStart,radioHomeLine,radioNotes,radioQueue} from '../lib/commuteRadio';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/** BL-77 (decision #53 A, stage 1): today's review cards, Japanese recordings only, word then example. */
const now=new Date('2026-11-09T08:00:00+09:00'),key=routineDay(now);
const reviewCard=(dueIso:string)=>encodeCard({...createEmptyCard(new Date('2026-11-01T00:00:00Z')),state:State.Review,reps:3,due:new Date(dueIso)});
/** N3 deck with the first `n` word cards due today (in this order) and everything else new. */
function due(n:number,extra:(d:RoutineData)=>RoutineData=d=>d):RoutineData{
 const d=mergePublishedDeck(emptyData(),n3Deck,now);
 const words=d.words.filter(w=>w.kind!=='sentence').slice(0,n).map(w=>w.id);
 return extra({...d,words:d.words.map(w=>{const i=words.indexOf(w.id);return i<0?w:{...w,card:reviewCard(new Date(now.getTime()-(n-i)*60000).toISOString())};})});
}

test('word then example for each review card due today, oldest due first',()=>{
 const q=radioQueue(due(2),key);
 expect(q.map(s=>s.kind)).toEqual(['word','sentence','word','sentence']);
 expect(q[0].noteId).toBe(q[1].noteId);
 expect(q[0].noteId).not.toBe(q[2].noteId);
 expect(RADIO_GAP_MS).toBe(200);
});

test('new cards are not played (they are not learned yet)',()=>{
 expect(radioQueue(due(0),key)).toEqual([]);
});

test('today\'s planned review list is used once the day is planned, so cards answered today stay in',()=>{
 let d=planStudy(due(3),key);
 const answered=d.days[key].plan!.reviewIds[0];
 d={...d,words:d.words.map(w=>w.id===answered?{...w,card:reviewCard('2026-11-20T00:00:00Z')}:w)};
 expect(radioQueue(d,key).filter(s=>s.kind==='word')).toHaveLength(3);
});

test('a card marked 확인 필요 or hidden is skipped',()=>{
 const d=due(2),first=d.words.filter(w=>w.kind!=='sentence')[0].id;
 expect(radioQueue(flagWord(d,first,['audio'],'',now),key).filter(s=>s.kind==='word')).toHaveLength(1);
});

test('a note is played once even when its sentence card is due too',()=>{
 const d=due(1),word=d.words.filter(w=>w.kind!=='sentence')[0],sentence=d.words.find(w=>w.kind==='sentence'&&w.fields?.ID===word.fields?.ID);
 const both={...d,words:d.words.map(w=>w.id===sentence?.id?{...w,card:reviewCard(new Date(now.getTime()-30000).toISOString())}:w)};
 expect(radioQueue(both,key).map(s=>s.kind)).toEqual(['word','sentence']);
});

test('the radio does not start while a focus timer runs (the focus sound would overlap)',()=>{
 const d=due(1);
 expect(radioCanStart(d)).toBe(true);
 expect(radioCanStart({...d,bookTimer:{id:'t',subject:'수학',startedAt:now.toISOString(),phase:'focus',endsAt:0,remaining:60,running:true}})).toBe(false);
 expect(radioCanStart({...d,bookTimer:{id:'t',subject:'수학',startedAt:now.toISOString(),phase:'idle',endsAt:0,remaining:0,running:false}})).toBe(true);
});

test('study home line: "듣기 · 오늘 복습 N장" counts cards, and hides with nothing to hear',()=>{
 expect(radioHomeLine(due(3),key)).toBe('듣기 · 오늘 복습 3장');
 expect(radioHomeLine(due(0),key)).toBeNull();
});

test('the player gets each queued note by its ID',()=>{
 const d=due(2),q=radioQueue(d,key),notes=radioNotes(d,q);
 expect([...notes.keys()]).toEqual([q[0].noteId,q[2].noteId]);
 expect(notes.get(q[0].noteId)?.ID).toBe(q[0].noteId);
});

test('word-only and sentence-only keep original card order and expose only stored Korean text',()=>{
 const data=due(2),before=JSON.stringify(data),both=radioQueue(data,key);
 expect(radioQueue(data,key,'word')).toEqual(both.filter(s=>s.kind==='word'));
 expect(radioQueue(data,key,'sentence')).toEqual(both.filter(s=>s.kind==='sentence'));
 const fields=data.words.find(w=>w.id===both[0].wordId)!.fields!;
 expect(both[0]).toMatchObject({wordMeaning:fields.Word_Meaning,sentence:fields.Sentence,sentenceMeaning:fields.Sentence_Meaning});
 expect(JSON.stringify(data)).toBe(before);
});

test('#JHKTB: notes filtered for bad audio are left out of the queue and the home line',()=>{
 const d=due(2),q=radioQueue(d,key),bad=new Set([q[0].noteId]);
 expect(radioQueue(d,key,'both',bad).map(s=>s.noteId)).toEqual([q[2].noteId,q[2].noteId]);
 expect(radioHomeLine(d,key,bad)).toBe('듣기 · 오늘 복습 1장');
 expect(radioHomeLine(d,key,new Set(q.map(s=>s.noteId)))).toBeNull();
});
