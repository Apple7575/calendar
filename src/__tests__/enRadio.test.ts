jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import {EN_PREP,EN_PROGRAMS,EN_ROWS} from '../lib/enRadio';
import {longRadioPrograms,n2SentenceById,prepWordsFor} from '../lib/longRadio';
import {collectionOf,episodeTag,radioCollections,radioTranscriptMatches} from '../features/routine/radioPodcast';
import {radioGlyphs,snapToWord} from '../features/routine/LongRadioTranscriptRow';

// 대표님 11/13: 영어 긴 라디오 B2 · C1 · C2 각 5편.
test('15 English episodes, 5 per level, one sentence per row with Korean and an audio key',()=>{
 expect(EN_PROGRAMS).toHaveLength(15);
 for(const level of ['B2','C1','C2'])expect(EN_PROGRAMS.filter(p=>p.level===level)).toHaveLength(5);
 for(const p of EN_PROGRAMS){
  expect(p.lang).toBe('en');expect(p.unit).toBe('문장');expect(p.sentences.length).toBeGreaterThanOrEqual(30);
  expect(new Set(p.sentences.map(s=>s.id)).size).toBe(p.sentences.length);
  for(const s of p.sentences){
   expect(s.ja.trim()).toMatch(/[.?!]["”’)]*$/);expect(s.ja).not.toMatch(/[.?!]\s+[A-Z]/);expect(s.ko?.trim()).toBeTruthy();
   expect(s.audio).toMatch(new RegExp(`^${p.id}/s\\d{3}$`));
  }
  for(const w of p.words??[]){const line=p.sentences.find(s=>s.id===w.firstSentence);expect(line?.ja.toLowerCase()).toContain(w.word.toLowerCase())}
 }
});

test('English episodes are in the long radio list, grouped by level, and their prep words resolve to their sentences',()=>{
 const all=longRadioPrograms();
 expect(all.filter(p=>p.lang==='en')).toHaveLength(15);
 const cols=radioCollections(all);
 for(const id of ['en-b2','en-c1','en-c2'])expect(cols.find(c=>c.id===id)?.episodes).toHaveLength(5);
 expect(cols.find(c=>c.id==='original')?.episodes.some(p=>p.lang==='en')).toBe(false);
 const p=EN_PROGRAMS.find(x=>x.id==='en-c1-03')!;
 expect(collectionOf(p)).toBe('en-c1');expect(episodeTag(p)).toBe('영어 C1 · EN-C1-03');
 const prep=prepWordsFor('en-c1-03');expect(prep.length).toBeGreaterThanOrEqual(6);
 for(const w of prep){const row=n2SentenceById('en-c1-03',w.sentenceId);expect(row?.ja.toLowerCase()).toContain(w.word.toLowerCase());expect(w.audio.word).toMatch(/^en-prep\/en-c1-03\/w\d\d$/)}
 expect(EN_ROWS['en-b2-01'][0].n).toBe(1);expect(EN_PREP['en-b2-01'][0].reading).toBe('');
});

test('English drag picks grow to whole words; Japanese picks stay as dragged; shadowing compares case-insensitively',()=>{
 const g=radioGlyphs('I love radio shows.');
 const [a,b]=snapToWord(g,9,10);expect(g.slice(a,b+1).map(x=>x.ch).join('')).toBe('radio');
 const j=radioGlyphs('静かな図書館');expect(snapToWord(j,1,2)).toEqual([1,2]);
 expect(radioTranscriptMatches('Hi everyone, welcome back.','hi everyone welcome back')).toBe(true);
});
