import { Rating } from 'ts-fsrs';
import rawN3 from '../../assets/decks/n3-vocabulary.json';
import s220 from '../../assets/decks/n3-text-fixes/s2-20.json';
import s223 from '../../assets/decks/n3-text-fixes/s2-23.json';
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
const finalText = (fix: { id: string; field: string; to: string }) => s223.fixes.find(f => f.id === fix.id && f.field === fix.field)?.to ?? fix.to;
const fieldKeys = (fixes: { id: string; field: string }[]) => [...new Set(fixes.map(f => `${f.id}.${f.field}`))].sort();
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
    expect(n3Deck.notes.find(n => n.ID === fix.id)![fix.field as 'Word']).toBe(finalText(fix));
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

test('a cloud copy at an unknown revision gets exactly the listed text fields, no audio field, and keeps progress', () => {
  let data = planStudy(mergePublishedDeck(emptyData(), cloudDeck, now), key);
  const waru = wordId('n3_hk_p020_025'), kaisatsu = wordId('n3_hk_p002_001'), tea = wordId('n3_hk_p041_035');
  data = answerWord(data, key, waru, Rating.Good, now, 7);
  data = { ...data, words: data.words.map(w =>
    w.id === kaisatsu ? { ...w, localFields: { Word_Meaning: '내가 고친 뜻' }, fields: { ...w.fields!, Word_Meaning: '내가 고친 뜻' }, back: '내가 고친 뜻' } :
    w.id === tea ? { ...w, memo: { text: '내 메모', updatedAt: now.toISOString() }, suspended: true } : w) };
  const before = data.words.find(w => w.id === waru)!, day = getDay(data, key), history = data.reviewHistory;

  const next = migrateN3Deck(data);
  // Every listed field (13 + 880, one field in both lists) minus the one the user edited themselves.
  const expected = fieldKeys(allFixes.filter(f => !(f.id === 'n3_hk_p002_001' && f.field === 'Word_Meaning')));
  // S2-20 13 + S2-23 881 + BL-37 9, minus a field in two lists twice (one S2-20/S2-23, one S2-23/BL-37) and the user-edited one.
  expect(expected).toHaveLength(13 + 881 + 9 - 1 - 1 - 1);
  expect(changedFields(data, next).sort()).toEqual(expected);
  for (const w of next.words) for (const k of AUDIO) expect(w.fields![k]).toBe(data.words.find(o => o.id === w.id)!.fields![k]);
  expect(next.decks).toEqual(data.decks); // revision untouched
  const after = next.words.find(w => w.id === waru)!;
  expect(after).toMatchObject({ card: before.card, front: '割る', fields: { Sentence: 'リンゴを半分に割る。', Word_Audio: '[sound:n3_hk_p020_025-word-cloud.mp3]' } });
  expect(next.words.find(w => w.id === tea)).toMatchObject({ back: '차를 끓이다, 차를 타다', fields: { Sentence_Meaning: '손님에게 차를 타 드렸어요.' }, memo: { text: '내 메모' }, suspended: true });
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

// S2-23 (decision #7 A): the Korean translation follows the Japanese ending.
const POLITE = /(です|ます|ました|ません|でした|ましょう|ください|でしょう)[かねよ]*$/;
const politeJapanese = (s: string) => POLITE.test(s.replace(/[。！？!?」』）)\s]+$/, ''));
test('polite Japanese reads as 해요 in Korean, plain Japanese as 다', () => {
  for (const note of n3Deck.notes) {
    const ko = note.Sentence_Meaning.trim().replace(/[.!?]+$/, '');
    if (politeJapanese(note.Sentence)) expect([note.ID, /요$/.test(ko)]).toEqual([note.ID, true]);
    else expect([note.ID, /(니다|니까|요|시오)$/.test(ko)]).toEqual([note.ID, false]);
  }
  expect(s223.fixes).toHaveLength(881);
  expect(new Set(s223.fixes.map(f => f.field))).toEqual(new Set(['Sentence_Meaning']));
});

test('ましょう reads as an invitation (같이 ~해요) or a request to everyone (~하도록 해요), not as "I do it"', () => {
  const lets = n3Deck.notes.filter(n => /ましょう[。！!]?$/.test(n.Sentence));
  expect(lets.length).toBeGreaterThanOrEqual(20);
  for (const note of lets) expect([note.ID, /(같이|함께|우리|도록 해요)/.test(note.Sentence_Meaning)]).toEqual([note.ID, true]);
  expect(n3Deck.notes.find(n => n.ID === 'n3_hk_p012_025')!.Sentence_Meaning).toBe('물고기를 포획하는 것은 어려워요.');
});

test('every line of every list applies to the bundled deck: none skipped', () => {
  const notes = new Map(published.notes.map(n => [n.ID, { ...n } as unknown as Record<string, string>]));
  let skipped = 0;
  for (const fix of allFixes) { const n = notes.get(fix.id)!; if (n[fix.field] === fix.from) n[fix.field] = fix.to; else skipped++; }
  expect(skipped).toBe(0);
  // The 22 lines changed after Haruka's review (ましょう 21, 魚 1) end on their reviewed text.
  const reviewed = ['n3_hk_p003_014', 'n3_hk_p012_025', 'n3_hk_p032_038', 'n3_hk_p004_006'];
  for (const id of reviewed) expect(n3Deck.notes.find(n => n.ID === id)!.Sentence_Meaning).toBe(s223.fixes.find(f => f.id === id)!.to);
});
