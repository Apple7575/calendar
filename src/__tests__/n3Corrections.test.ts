import { Rating } from 'ts-fsrs';
import corrections from '../../scripts/n3-corrections-s2-20.json';
import remote from '../../assets/decks/remoteStudyAudio.json';
import { correctedRevisions, mergeStudyDeck, migrateN3Deck, n3Deck } from '../lib/n3Deck';
import { answerWord, emptyData, getDay, mergePublishedDeck, planStudy, routineDay } from '../lib/routineModel';
import { resolveStudyAudio } from '../lib/studyAudio';
import type { PublishedDeck } from '../lib/japaneseDeck';

// S2-20: Haruka's N3 check. Text fixes that keep every reviewed recording valid.
const now = new Date(2026, 10, 7, 9), key = routineDay(now);
const OLD_REVISION = '20261030_n3_corpus_6433b18ab937';
const wordId = (id: string) => `pc:${n3Deck.id}:${encodeURIComponent(id)}:word`;
/** The deck as build 53 shipped it: the same notes with the old text. */
const oldDeck: PublishedDeck = {
  ...n3Deck, revision: OLD_REVISION,
  notes: n3Deck.notes.map(note => corrections.fixes.filter(f => f.id === note.ID).reduce((n, f) => ({ ...n, [f.field]: f.from }), note)),
};

test('the bundled deck carries every fix under a new revision, and an old copy is recognised', () => {
  expect(n3Deck.notes).toHaveLength(1587);
  expect(n3Deck.revision).not.toBe(OLD_REVISION);
  expect(correctedRevisions.has(OLD_REVISION)).toBe(true);
  for (const fix of corrections.fixes) expect(n3Deck.notes.find(n => n.ID === fix.id)![fix.field as 'Word']).toBe(fix.to);
});

test('kanji spellings that read the same still play the reviewed recordings', () => {
  for (const id of ['n3_hk_p020_025', 'n3_hk_p020_018']) {
    const note = n3Deck.notes.find(n => n.ID === id)!;
    expect(resolveStudyAudio(note, 'word')).not.toBeNull();
    expect(resolveStudyAudio(note, 'sentence')).not.toBeNull();
    const entry = (remote as Record<string, { Word: string; Sentence: string }>)[id];
    if (entry) { expect(entry.Word).toBe(note.Word); expect(entry.Sentence).toBe(note.Sentence); }
  }
  // Readings were not touched: what the recordings say is unchanged.
  for (const fix of corrections.fixes) expect(fix.field).not.toMatch(/Reading|Audio/);
});

test('an installed old copy takes the new text once and keeps progress, plans, notes and own edits', () => {
  let data = planStudy(mergePublishedDeck(emptyData(), oldDeck, now), key);
  const waru = wordId('n3_hk_p020_025'), kaisatsu = wordId('n3_hk_p002_001'), tea = wordId('n3_hk_p041_035');
  data = answerWord(data, key, waru, Rating.Good, now, 7);
  data = { ...data, words: data.words.map(w =>
    w.id === kaisatsu ? { ...w, localFields: { Word_Meaning: '내가 고친 뜻' } } :
    w.id === tea ? { ...w, memo: { text: '내 메모', updatedAt: now.toISOString() }, suspended: true } : w) };
  const before = data.words.find(w => w.id === waru)!, day = getDay(data, key), history = data.reviewHistory;

  const next = migrateN3Deck(data);
  expect(next.decks.find(d => d.id === `pc:${n3Deck.id}`)!.revision).toBe(n3Deck.revision);
  expect(next.words).toHaveLength(data.words.length);
  const after = next.words.find(w => w.id === waru)!;
  expect(after.card).toEqual(before.card);
  expect(after.front).toBe('割る');
  expect(after.fields!.Sentence).toBe('リンゴを半分に割る。');
  expect(next.words.find(w => w.id === tea)).toMatchObject({ back: '차를 끓이다, 차를 타다', memo: { text: '내 메모' }, suspended: true });
  // The user's own edit wins over the corrected text.
  expect(next.words.find(w => w.id === kaisatsu)!.back).toBe('내가 고친 뜻');
  expect(getDay(next, key)).toEqual(day);
  expect(next.reviewHistory).toEqual(history);
  // Once is enough.
  expect(migrateN3Deck(next)).toBe(next);
});

test('receiving the old copy from the cloud does not bring the old text back', () => {
  const current = migrateN3Deck(mergePublishedDeck(emptyData(), oldDeck, now));
  expect(mergeStudyDeck(current, oldDeck)).toBe(current);
  // Someone without N3 yet who receives the old cloud copy gets the corrected deck.
  const fresh = mergeStudyDeck(emptyData(), oldDeck);
  expect(fresh.decks.find(d => d.id === `pc:${n3Deck.id}`)!.revision).toBe(n3Deck.revision);
  expect(fresh.words.find(w => w.id === wordId('n3_hk_p020_018'))!.front).toBe('破る');
});
