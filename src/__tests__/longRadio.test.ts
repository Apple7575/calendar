import {createEmptyCard,State} from 'ts-fsrs';
import {n3Deck} from '../lib/n3Deck';
import {emptyData,encodeCard,mergePublishedDeck} from '../lib/routineModel';
import {longRadioHomeLine,longRadioPlace,previewWords,PREVIEW_MAX,SAMPLE_PROGRAM,type LongProgram} from '../lib/longRadio';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/** BL-124: words to preview before listening = words I got wrong a lot + words I have not learned. */
const now=new Date('2026-11-10T08:00:00+09:00');
const card=(state:State,lapses:number)=>encodeCard({...createEmptyCard(new Date('2026-11-01T00:00:00Z')),state,lapses,reps:state===State.New?0:3,due:now});
function deckWith(spec:Record<string,[State,number]>){
 const d=mergePublishedDeck(emptyData(),n3Deck,now),named=d.words.filter(w=>w.kind!=='sentence').slice(0,Object.keys(spec).length);
 const entries=Object.entries(spec);
 return {...d,words:d.words.map(w=>{const i=named.findIndex(n=>n.id===w.id);return i<0?w:{...w,fields:{...w.fields!,Word:entries[i][0]},card:card(...entries[i][1])};})};
}
const prog=(words:string[]):LongProgram=>({id:'p',title:'t',words:words.map((w,i)=>({word:w,reading:w,meaning:w,firstSentence:i+1})),sentences:words.map((w,i)=>({id:i+1,ja:w}))});

test('many-wrong words come first (most wrong first), then unlearned words in text order; known words are left out',()=>{
 const d=deckWith({通勤:[State.Review,4],混む:[State.Review,1],貯まる:[State.New,0],遅れる:[State.Review,7],急ぐ:[State.New,0]});
 const p=previewWords(d,prog(['通勤','混む','貯まる','遅れる','急ぐ']));
 expect(p.map(x=>[x.word,x.why])).toEqual([['遅れる','weak'],['通勤','weak'],['貯まる','new'],['急ぐ','new']]);
 expect(p[0].lapses).toBe(7);
});

test('only words that are in the deck are judged: a word missing from the deck, or only in an inactive deck, is left out',()=>{
 const d=deckWith({通勤:[State.New,0]});
 expect(previewWords(d,prog(['通勤','未知'])).map(x=>x.word)).toEqual(['通勤']);
 expect(previewWords({...d,decks:d.decks.map(x=>({...x,active:false}))},prog(['通勤']))).toEqual([]);
});

test('the list is capped, has no repeats, and each word points to the sentence where it first appears (by sentence id)',()=>{
 const names=Array.from({length:20},(_,i)=>`語${i}`),d=deckWith(Object.fromEntries(names.map(n=>[n,[State.New,0] as [State,number]])));
 const p=previewWords(d,prog([...names,...names]));
 expect(p).toHaveLength(PREVIEW_MAX);
 expect(p[0].sentence).toBe(0);
 expect(previewWords(d,{...prog(names),words:[{word:'語3',reading:'',meaning:'',firstSentence:9}]})[0].sentence).toBe(8);
});

test('place and home line',()=>{
 expect(longRadioPlace(5,0)).toEqual({place:1,total:5});
 expect(longRadioPlace(5,9)).toEqual({place:5,total:5});
 expect(longRadioPlace(0,0)).toEqual({place:0,total:0});
 expect(longRadioHomeLine(null)).toBeNull();
 expect(longRadioHomeLine(SAMPLE_PROGRAM)).toContain('긴 라디오');
});

test('ep01 is the bundled program: 51 sentences, each with a bundled sound file',()=>{
 const {EP01_PROGRAM,LONG_RADIO_FAKE,longRadioPrograms}=require('../lib/longRadio');
 const {longRadioAudio}=require('../../assets/radio/longRadioAudio');
 expect(LONG_RADIO_FAKE).toBe(false);
 expect(longRadioPrograms()[0]).toEqual(EP01_PROGRAM);
 expect(longRadioPrograms().slice(1).map((p:any)=>[p.id,p.pending,p.sentences.length])).toEqual([['ep02',true,0],['ep03',true,0]]);
 expect(EP01_PROGRAM.sentences).toHaveLength(51);
 expect(EP01_PROGRAM.words).toHaveLength(154);
 const ids=new Set(EP01_PROGRAM.sentences.map((s:any)=>s.id));
 for(const w of EP01_PROGRAM.words!){expect(w.word&&w.reading&&w.meaning).toBeTruthy();expect(ids.has(w.firstSentence)).toBe(true);}
 for(const s of EP01_PROGRAM.sentences){expect(s.ja&&s.reading&&s.ko).toBeTruthy();expect(longRadioAudio[s.audio!]).toBeDefined();}
});
