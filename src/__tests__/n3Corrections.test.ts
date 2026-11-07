import { Rating } from 'ts-fsrs';
import rawN3 from '../../assets/decks/n3-vocabulary.json';
import s220 from '../../assets/decks/n3-text-fixes/s2-20.json';
import remote from '../../assets/decks/remoteStudyAudio.json';
import { applyN3TextFixes, mergeStudyDeck, migrateN3Deck, n3Deck } from '../lib/n3Deck';
import { N3_TEXT_FIX_LISTS, TEXT_FIX_FIELDS } from '../lib/n3TextFixes';
import { answerWord, emptyData, getDay, mergePublishedDeck, planStudy, routineDay, type RoutineData } from '../lib/routineModel';
import { resolveStudyAudio } from '../lib/studyAudio';
import { validatePublishedDeck, type PublishedDeck } from '../lib/japaneseDeck';

// S2-20: Haruka's N3 check, laid over any copy of the deck field by field.
const now = new Date(2026, 10, 7, 9), key = routineDay(now);
const wordId = (id: string) => `pc:${n3Deck.id}:${encodeURIComponent(id)}:word`;
const published = validatePublishedDeck(rawN3);
const allFixes = N3_TEXT_FIX_LISTS.flatMap(l => l.fixes);
/** Like the lead's phone: a cloud copy at another revision whose audio paths are all different. */
const cloudDeck: PublishedDeck = {
  ...published, revision: '20261030_n3_corpus_c7c5d61d54cc',
  notes: published.notes.map(n => ({ ...n, Word_Audio: `[sound:${n.ID}-word-cloud.mp3]`, Sentence_Audio: `[sound:${n.ID}-sentence-cloud.mp3]` })),
};
const AUDIO = ['Word_Reading', 'Sentence_Reading', 'Word_Audio', 'Sentence_Audio'] as const;
const changedFields = (a: RoutineData, b: RoutineData) => {
  const before = new Map(a.words.map(w => [w.id, w]));
  return b.words.flatMap(w => Object.keys(w.fields ?? {}).filter(k => (w.fields as any)[k] !== (before.get(w.id)?.fields as any)?.[k]).map(k => `${w.fields!.ID}.${k}`));
};

test('the deck file stays as published; the app copy carries every fix', () => {
  expect(n3Deck.revision).toBe(published.revision);
  expect(n3Deck.notes).toHaveLength(1587);
  for (const fix of s220.fixes) {
    expect(published.notes.find(n => n.ID === fix.id)![fix.field as 'Word']).toBe(fix.from);
    expect(n3Deck.notes.find(n => n.ID === fix.id)![fix.field as 'Word']).toBe(fix.to);
  }
  for (const fix of allFixes) expect(TEXT_FIX_FIELDS).toContain(fix.field);
});

test('kanji spellings that read the same still play the reviewed recordings', () => {
  for (const id of ['n3_hk_p020_025', 'n3_hk_p020_018']) {
    const note = n3Deck.notes.find(n => n.ID === id)!;
    expect(resolveStudyAudio(note, 'word')).not.toBeNull();
    expect(resolveStudyAudio(note, 'sentence')).not.toBeNull();
    const entry = (remote as Record<string, { Word: string; Sentence: string }>)[id];
    if (entry) { expect(entry.Word).toBe(note.Word); expect(entry.Sentence).toBe(note.Sentence); }
  }
});

test('a cloud copy at an unknown revision gets exactly the 13 text fields, no audio field, and keeps progress', () => {
  let data = planStudy(mergePublishedDeck(emptyData(), cloudDeck, now), key);
  const waru = wordId('n3_hk_p020_025'), kaisatsu = wordId('n3_hk_p002_001'), tea = wordId('n3_hk_p041_035');
  data = answerWord(data, key, waru, Rating.Good, now, 7);
  data = { ...data, words: data.words.map(w =>
    w.id === kaisatsu ? { ...w, localFields: { Word_Meaning: '내가 고친 뜻' }, fields: { ...w.fields!, Word_Meaning: '내가 고친 뜻' }, back: '내가 고친 뜻' } :
    w.id === tea ? { ...w, memo: { text: '내 메모', updatedAt: now.toISOString() }, suspended: true } : w) };
  const before = data.words.find(w => w.id === waru)!, day = getDay(data, key), history = data.reviewHistory;

  const next = migrateN3Deck(data);
  // 13 fixes minus the one the user edited themselves.
  expect(changedFields(data, next).sort()).toEqual(s220.fixes.filter(f => f.id !== 'n3_hk_p002_001').map(f => `${f.id}.${f.field}`).sort());
  for (const w of next.words) for (const k of AUDIO) expect(w.fields![k]).toBe(data.words.find(o => o.id === w.id)!.fields![k]);
  expect(next.decks).toEqual(data.decks); // revision untouched
  const after = next.words.find(w => w.id === waru)!;
  expect(after).toMatchObject({ card: before.card, front: '割る', fields: { Sentence: 'リンゴを半分に割る。', Word_Audio: '[sound:n3_hk_p020_025-word-cloud.mp3]' } });
  expect(next.words.find(w => w.id === tea)).toMatchObject({ back: '차를 끓이다, 차를 타다', memo: { text: '내 메모' }, suspended: true });
  expect(next.words.find(w => w.id === kaisatsu)!.back).toBe('내가 고친 뜻');
  expect(getDay(next, key)).toEqual(day);
  expect(next.reviewHistory).toEqual(history);
  // A second run changes nothing.
  expect(migrateN3Deck(next)).toBe(next);
  expect(applyN3TextFixes(next)).toBe(next);
});

test('a newer cloud copy that brings the old text back is fixed again, and its audio paths are kept', () => {
  const fixed = migrateN3Deck(mergePublishedDeck(emptyData(), cloudDeck, now));
  const newer: PublishedDeck = { ...cloudDeck, revision: '20261108_n3_corpus_newer0000', notes: cloudDeck.notes.map(n => ({ ...n, Word_Audio: `[sound:${n.ID}-word-newer.mp3]` })) };
  const next = mergeStudyDeck(fixed, newer);
  const yaburu = next.words.find(w => w.id === wordId('n3_hk_p020_018'))!;
  expect(yaburu).toMatchObject({ front: '破る', fields: { Word_Audio: '[sound:n3_hk_p020_018-word-newer.mp3]' } });
  expect(next.decks.find(d => d.id === `pc:${n3Deck.id}`)!.revision).toBe(newer.revision);
  expect(mergeStudyDeck(next, newer)).toBe(next);
});

test('a fresh install starts from the fixed text', () => {
  const fresh = mergeStudyDeck(emptyData(), cloudDeck);
  expect(fresh.words.find(w => w.id === wordId('n3_hk_p041_034'))!.fields!.Hint).toBe('決まった時間より後であること');
});
