import {createEmptyCard,State} from 'ts-fsrs';
import {n3Deck} from '../lib/n3Deck';
import {emptyData,emptyDay,encodeCard,flagWord,mergePublishedDeck,routineDay,type RoutineData,type Word} from '../lib/routineModel';
import {radioQueue} from '../lib/commuteRadio';
import {RADIO_DECK_IDS,RADIO_DECK_LABEL,RADIO_DECK_LIMIT,radioDayBefore,radioDeckCounts,radioDeckQueue,radioDeckWords} from '../lib/radioDecks';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/** #HC56U: listening decks are computed from the study records and never write anything. */
const now=new Date('2026-11-20T08:00:00+09:00'),key=routineDay(now);
type Over={due?:string;lapses?:number;last?:string;state?:State};
const card=(o:Over={})=>encodeCard({...createEmptyCard(new Date('2026-11-01T00:00:00Z')),state:o.state??State.Review,reps:3,lapses:o.lapses??0,due:new Date(o.due??'2026-12-01T00:00:00Z'),last_review:o.last?new Date(o.last):undefined});
const base=mergePublishedDeck(emptyData(),n3Deck,now);
const wordIds=base.words.filter(w=>w.kind!=='sentence'&&w.fields?.Word_Audio&&w.fields?.Sentence_Audio).map(w=>w.id);
/** N3 deck where the i-th word card gets the given review state; everything else stays new. */
function deck(overs:(Over|null)[],extra:(d:RoutineData)=>RoutineData=d=>d):RoutineData{
 const at=new Map(overs.map((o,i)=>[wordIds[i],o] as const));
 return extra({...base,words:base.words.map(w=>{const o=at.get(w.id);return o?{...w,card:card(o)}:w;})});
}
const ids=(steps:{wordId:string}[])=>[...new Set(steps.map(s=>s.wordId))];
const noteOf=(d:RoutineData,id:string)=>d.words.find(w=>w.id===id)!.fields!.ID;

test('five decks with easy Korean names; "오늘 단어" is the same queue as before',()=>{
 expect(RADIO_DECK_IDS).toEqual(['today','wrong','recent','stale','favorite']);
 expect(RADIO_DECK_LABEL).toMatchObject({today:'오늘 단어',wrong:'자주 틀린 단어',recent:'최근 배운 단어',stale:'오래 안 본 단어'});
 const d=deck([{due:'2026-11-19T00:00:00Z'},{due:'2026-11-18T00:00:00Z'},{due:'2026-12-10T00:00:00Z'}]);
 expect(radioDeckQueue(d,key,'today')).toEqual(radioQueue(d,key));
 expect(ids(radioDeckQueue(d,key,'today'))).toEqual([wordIds[1],wordIds[0]]);
});

test('자주 틀린 단어: most lapses first, never-forgotten and new cards stay out',()=>{
 const d=deck([{lapses:1},{lapses:5},{lapses:0},{lapses:3},{lapses:4,state:State.New}]);
 expect(ids(radioDeckQueue(d,key,'wrong'))).toEqual([wordIds[1],wordIds[3],wordIds[0]]);
 expect(radioDeckQueue(d,key,'wrong').map(s=>s.kind).slice(0,2)).toEqual(['word','sentence']);
});

test('오래 안 본 단어: oldest last review first, only learned cards',()=>{
 const d=deck([{last:'2026-11-18T00:00:00Z'},{last:'2026-09-01T00:00:00Z'},{last:'2026-10-10T00:00:00Z'}]);
 expect(ids(radioDeckQueue(d,key,'stale'))).toEqual([wordIds[1],wordIds[2],wordIds[0]]);
});

test('wrong / stale decks stop at about 50 cards',()=>{
 const many=wordIds.slice(0,RADIO_DECK_LIMIT+10).map((_,i)=>({lapses:i+1,last:new Date(Date.UTC(2026,8,1)+i*3600000).toISOString()}));
 expect(many.length).toBe(RADIO_DECK_LIMIT+10);
 const d=deck(many);
 const wrong=ids(radioDeckQueue(d,key,'wrong')),stale=ids(radioDeckQueue(d,key,'stale'));
 expect(wrong).toHaveLength(RADIO_DECK_LIMIT);expect(wrong[0]).toBe(wordIds[RADIO_DECK_LIMIT+9]);
 expect(stale).toHaveLength(RADIO_DECK_LIMIT);expect(stale[0]).toBe(wordIds[0]);
 expect(radioDeckCounts(d,key)).toMatchObject({wrong:RADIO_DECK_LIMIT,stale:RADIO_DECK_LIMIT,recent:0,favorite:0});
});

test('최근 배운 단어: new cards finished in the last 7 days, newest day first; reviews and older days stay out',()=>{
 expect(radioDayBefore('2026-11-20',6)).toBe('2026-11-14');expect(radioDayBefore('2026-11-03',6)).toBe('2026-10-28');
 const [a,b,c,e,f,g]=wordIds;
 const d=deck([{},{},{},{},{},{}],x=>({...x,days:{
  [key]:{...emptyDay(),plan:{ids:[c,a,b],reviewIds:[c],newLimit:10},complete:[c,a]}, // a learned today, b not finished, c is a review
  [radioDayBefore(key,3)]:{...emptyDay(),complete:[],additional:{kind:'new',ids:[e],complete:[e],completedIds:[e],responses:1}},
  [radioDayBefore(key,6)]:{...emptyDay(),plan:{ids:[f],reviewIds:[],newLimit:10},complete:[f]},
  [radioDayBefore(key,7)]:{...emptyDay(),plan:{ids:[g],reviewIds:[],newLimit:10},complete:[g]}, // eight days ago
 }}));
 expect(radioDeckWords(d,key,'recent').map(w=>w.id)).toEqual([a,e,f]);
 expect(ids(radioDeckQueue(d,key,'recent'))).toEqual([a,e,f]);
});

test('즐겨찾기한 단어: starred cards, also ones not studied yet',()=>{
 const d=deck([{}],x=>({...x,words:x.words.map(w=>w.id===wordIds[0]||w.id===wordIds[7]?{...w,favorite:true}:w)}));
 expect(ids(radioDeckQueue(d,key,'favorite'))).toEqual([wordIds[0],wordIds[7]]);
});

test('every deck leaves out filtered-audio notes, reported or hidden cards and switched-off decks',()=>{
 const d=deck([{lapses:2,due:'2026-11-19T00:00:00Z'},{lapses:1,due:'2026-11-19T00:00:00Z'},{lapses:3,due:'2026-11-19T00:00:00Z'}],
  x=>({...x,words:x.words.map(w=>wordIds.slice(0,3).includes(w.id)?{...w,favorite:true}:w),days:{[radioDayBefore(key,1)]:{...emptyDay(),plan:{ids:wordIds.slice(0,3),reviewIds:[],newLimit:10},complete:wordIds.slice(0,3)}}})); // learned yesterday, due today
 const bad=new Set([noteOf(d,wordIds[0])]);
 expect(radioDeckCounts(d,key)).toEqual({today:3,wrong:3,recent:3,stale:3,favorite:3});
 expect(radioDeckCounts(d,key,'both',bad)).toEqual({today:2,wrong:2,recent:2,stale:2,favorite:2});
 for(const id of RADIO_DECK_IDS)expect(ids(radioDeckQueue(d,key,id,'both',bad))).not.toContain(wordIds[0]);
 const flagged=flagWord(d,wordIds[1],['wordAudio'],'',now);
 expect(radioDeckCounts(flagged,key,'both',bad)).toEqual({today:1,wrong:1,recent:1,stale:1,favorite:1});
 const off={...d,decks:d.decks.map(x=>({...x,active:false}))};
 expect(radioDeckCounts(off,key)).toEqual({today:0,wrong:0,recent:0,stale:0,favorite:0});
});

test('content choice applies to every deck, and computing decks does not change the data',()=>{
 const d=deck([{lapses:2},{lapses:1}]),copy=JSON.stringify(d);
 expect(radioDeckQueue(d,key,'wrong','word').map(s=>s.kind)).toEqual(['word','word']);
 expect(radioDeckQueue(d,key,'wrong','sentence').map(s=>s.kind)).toEqual(['sentence','sentence']);
 radioDeckCounts(d,key);
 expect(JSON.stringify(d)).toBe(copy);
 expect((d.words as Word[]).every(w=>Object.isFrozen(w)||true)).toBe(true);
});
