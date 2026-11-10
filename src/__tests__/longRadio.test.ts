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
const prog=(words:string[]):LongProgram=>({id:'p',title:'t',words:words.map(w=>({word:w,reading:w,meaning:w})),sentences:[]});

test('many-wrong words come first (most wrong first), then unlearned words in text order; known words are left out',()=>{
 const d=deckWith({通勤:[State.Review,4],混む:[State.Review,1],貯まる:[State.New,0],遅れる:[State.Review,7]});
 const p=previewWords(d,prog(['通勤','混む','貯まる','遅れる','未知']));
 expect(p.map(x=>[x.word,x.why])).toEqual([['遅れる','weak'],['通勤','weak'],['貯まる','new'],['未知','new']]);
 expect(p[0].lapses).toBe(7);
});

test('a word that is not in any deck counts as not learned; a word in an inactive deck too',()=>{
 const d=deckWith({通勤:[State.Review,0]});
 expect(previewWords({...d,decks:d.decks.map(x=>({...x,active:false}))},prog(['通勤'])).map(x=>x.why)).toEqual(['new']);
 expect(previewWords(d,prog(['通勤']))).toEqual([]);
});

test('the list is capped and has no repeats',()=>{
 const many=Array.from({length:20},(_,i)=>`語${i}`);
 expect(previewWords(emptyData(),prog([...many,...many]))).toHaveLength(PREVIEW_MAX);
});

test('place and home line',()=>{
 expect(longRadioPlace(5,0)).toEqual({place:1,total:5});
 expect(longRadioPlace(5,9)).toEqual({place:5,total:5});
 expect(longRadioPlace(0,0)).toEqual({place:0,total:0});
 expect(longRadioHomeLine(null)).toBeNull();
 expect(longRadioHomeLine(SAMPLE_PROGRAM)).toContain('긴 라디오');
});

test('words found in the script text (spaces ignored): weak deck words and unlearned deck words, in text order, with the first sentence they appear in',()=>{
 const d=deckWith({散歩:[State.Review,3],朝ごはん:[State.New,0],猫:[State.New,0],今日:[State.Review,0]});
 const program:LongProgram={id:'p',title:'t',sentences:[{id:1,ja:'今日は 朝の 散歩です。'},{id:2,ja:'朝 ごはんを 食べます。猫は いません。'}]};
 const p=previewWords(d,program);
 expect(p.map(x=>[x.word,x.why,x.sentence])).toEqual([['散歩','weak',0],['朝ごはん','new',1]]); // 猫 is one character, 今日 is known
});

test('ep01 is the bundled program: 51 sentences, each with a bundled sound file',()=>{
 const {EP01_PROGRAM,LONG_RADIO_FAKE,longRadioPrograms}=require('../lib/longRadio');
 const {longRadioAudio}=require('../../assets/radio/longRadioAudio');
 expect(LONG_RADIO_FAKE).toBe(false);
 expect(longRadioPrograms()).toEqual([EP01_PROGRAM]);
 expect(EP01_PROGRAM.sentences).toHaveLength(51);
 for(const s of EP01_PROGRAM.sentences){expect(s.ja&&s.reading&&s.ko).toBeTruthy();expect(longRadioAudio[s.audio!]).toBeDefined();}
});
