// One sentence = one clip (N2 long radio): data integrity, grouped-clip fallback, resolver, curated pre-listening words.
import n2Radio from '../../assets/radio/n2-programs.json';
import n2Sentences from '../../assets/radio/n2-sentences.json';
import n2Prep from '../../assets/radio/n2-prep-words.json';
import translations from '../../assets/radio/translations/n2-jp-ko-reviewed-20261112.json';
import {n2SentenceAudio} from '../../assets/radio/n2SentenceAudio';
import {N2_PROGRAMS,n2SentenceRows,n2SentenceUnits,prepWordsFor,type LongProgram} from '../lib/longRadio';
import {shadowLines} from '../features/routine/radioPodcast';

const paragraphs=(id:string):LongProgram=>({...(n2Radio.programs.find(p=>p.id===id) as any),unit:'구간'});

test('every reviewed sentence is its own unit with id, ja, ko and a unique clip key',()=>{
 const rows=n2Sentences.programs.flatMap(p=>p.sentences.map(s=>({...s,program:p.id})));
 expect(rows).toHaveLength(375);expect(n2Sentences.count).toBe(375);
 expect(new Set(rows.map(r=>r.id)).size).toBe(375);
 expect(new Set(rows.map(r=>r.audio)).size).toBe(375);
 for(const r of rows){
  expect(r.ja.trim()&&r.ko.trim()).toBeTruthy();
  expect(r.audio).toBe(`${r.program}/s${String(r.n).padStart(3,'0')}`);
  const reviewed=translations.entries.find(e=>e.sentenceId===r.id)!;
  expect(reviewed.ja).toBe(r.ja);expect(reviewed.ko).toBe(r.ko);expect(reviewed.legacyParagraphId).toBe(r.paragraph);
 }
 // the sentences of a paragraph are exactly that paragraph: the grouped clip is always a valid fallback
 for(const p of n2Radio.programs)for(const para of p.sentences)
  expect(n2SentenceRows(p.id).filter(r=>r.paragraph===para.id).map(r=>r.ja).join('')).toBe(para.ja);
});

test('no sentence clips: every program keeps its grouped clips (same as before generation)',()=>{
 for(const p of n2Radio.programs){
  const built=n2SentenceUnits(paragraphs(p.id),n2SentenceRows(p.id),()=>false);
  expect(built.unit).toBe('구간');
  expect(built.sentences.map(s=>[s.id,s.audio])).toEqual(p.sentences.map(s=>[s.id,s.audio]));
 }
});

test('all sentence clips: unit becomes 문장, one item per sentence with its own key',()=>{
 const built=n2SentenceUnits(paragraphs('n2-01'),n2SentenceRows('n2-01'),()=>true,prepWordsFor('n2-01'));
 expect(built.unit).toBe('문장');
 expect(built.sentences).toHaveLength(30);
 expect(built.sentences[2]).toMatchObject({audio:'n2-01/s003',paragraph:1,ja:n2SentenceRows('n2-01')[2].ja,ko:n2SentenceRows('n2-01')[2].ko});
 const ids=new Set(built.sentences.map(s=>String(s.id)));
 for(const w of built.words!)expect(ids.has(String(w.firstSentence))).toBe(true);
 // curated word points at the sentence it appears in
 const w=built.words!.find(x=>x.word==='はかどる')!;
 expect(built.sentences.find(s=>s.id===w.firstSentence)!.ja).toContain('はかどる');
 // shadowing uses one line per sentence with the reviewed Korean
 const lines=shadowLines(built);
 expect(lines).toHaveLength(30);expect(lines.every((l,i)=>l.parentIndex===i&&l.text===built.sentences[i].ja&&!!l.ko)).toBe(true);
});

test('partial clips: a paragraph is split only when all its sentences have clips; others fall back to the grouped clip',()=>{
 const rows=n2SentenceRows('n2-01'),first=new Set(rows.filter(r=>r.paragraph===1).map(r=>r.audio));
 const missingOne=new Set([...first,...rows.filter(r=>r.paragraph===2).slice(1).map(r=>r.audio)]);
 const built=n2SentenceUnits(paragraphs('n2-01'),rows,k=>missingOne.has(k));
 expect(built.unit).toBe('구간');
 const p1=rows.filter(r=>r.paragraph===1).length;
 expect(built.sentences.slice(0,p1).map(s=>s.audio)).toEqual([...first]);
 expect(built.sentences[p1]).toMatchObject({id:2,audio:'n2-01/002'}); // paragraph 2 missed one clip: whole grouped clip, no repeats
 expect(built.sentences).toHaveLength(p1+11);
 // the text heard is still the whole episode, once
 expect(built.sentences.map(s=>s.ja).join('')).toBe(paragraphs('n2-01').sentences.map(s=>s.ja).join(''));
 const lines=shadowLines(built);
 expect(lines.map(l=>l.text).join('')).toBe(rows.map(r=>r.ja).join(''));
});

test('the bundled map decides the shipped programs, and every playable item resolves to a bundled clip',()=>{
 const {longRadioAudio}=require('../../assets/radio/longRadioAudio');
 for(const p of N2_PROGRAMS){
  const all=n2SentenceRows(p.id).every(r=>r.audio in n2SentenceAudio);
  expect(p.unit).toBe(all?'문장':'구간');
  for(const s of p.sentences)expect(longRadioAudio[s.audio!]).toBeDefined();
 }
});

test('resolver uses the sentence clip when present and the grouped clip otherwise',()=>{
 jest.isolateModules(()=>{
  const rows=n2Sentences.programs[0].sentences.filter(r=>r.paragraph===1);
  jest.doMock('../../assets/radio/n2SentenceAudio',()=>({n2SentenceAudio:Object.fromEntries(rows.map((r,i)=>[r.audio,9000+i])),radioPrepAudio:{}}));
  const {N2_PROGRAMS:shipped}=require('../lib/longRadio');
  const {realLongResolver}=require('../lib/longRadioPlayer');
  const {longRadioAudio}=require('../../assets/radio/longRadioAudio');
  const n201=shipped[0];
  expect(realLongResolver(n201.sentences[0])).toEqual({source:9000});
  const grouped=n201.sentences[rows.length];
  expect(grouped.audio).toBe('n2-01/002');
  expect(realLongResolver(grouped)).toEqual({source:longRadioAudio['n2-01/002']});
 });
});

test('curated words: 8-12 per N2 episode, real fields, found in their sentence, unique audio keys',()=>{
 const programs=n2Prep.programs as Record<string,any[]>;
 expect(Object.keys(programs).sort()).toEqual(n2Radio.programs.map(p=>p.id).sort());
 const keys=new Set<string>();
 for(const [id,words] of Object.entries(programs)){
  expect(words.length).toBeGreaterThanOrEqual(8);expect(words.length).toBeLessThanOrEqual(12);
  expect(new Set(words.map(w=>w.word)).size).toBe(words.length);
  for(const w of words){
   for(const f of [w.word,w.reading,w.meaning,w.pos,w.example.ja,w.example.ko])expect(String(f).trim()).toBeTruthy();
   expect(w.reading).toMatch(/^[ぁ-ゟー]+$/); // kana only: the word audio reads this
   const row=n2SentenceRows(id).find(r=>r.id===w.sentenceId)!;
   expect(row.ja).toContain(w.surface);expect(w.audio.sentence).toBe(row.audio);
   for(const k of [w.audio.word,w.audio.example]){expect(k.startsWith(`prep/${id}/`)).toBe(true);expect(keys.has(k)).toBe(false);keys.add(k);}
  }
 }
});
