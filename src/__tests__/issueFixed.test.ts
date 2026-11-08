import rawN3 from '../../assets/decks/n3-vocabulary.json';
import { applyN3TextFixes, n3Deck } from '../lib/n3Deck';
import { canStudyWord, emptyData, flagWord, getDay, mergePublishedDeck, planStudy, routineDay, type RoutineData } from '../lib/routineModel';
import { validatePublishedDeck, type PublishedDeck } from '../lib/japaneseDeck';
import { fixedNotice, fixedWords, markFixedSeen } from '../lib/issueFixed';
import { openSavedData } from '../lib/safeLoad';

jest.mock('../lib/supabase', () => ({ supabase: {} }));

/** BL-30 (decision #20): a card marked "확인 필요" tells the lead when a reviewed fix reached it. */
const now = new Date(2026, 10, 9, 9), later = new Date(2026, 10, 10, 9);
const wordId = (id: string) => `pc:${n3Deck.id}:${encodeURIComponent(id)}:word`;
const published = validatePublishedDeck(rawN3);
// The lead's phone may still hold the old text (a cloud copy at another revision).
const oldCopy: PublishedDeck = { ...published, revision: '20261030_n3_corpus_c7c5d61d54cc' };
const KA = 'n3_hk_p020_025'; // 割る: Word and Sentence fixed in S2-20
const base = () => mergePublishedDeck(emptyData(), oldCopy, now);
const flag = (d: RoutineData, id: string, cats: Parameters<typeof flagWord>[2], note = '') => flagWord(d, wordId(id), cats, note, now);
const word = (d: RoutineData, id = KA) => d.words.find(w => w.id === wordId(id))!;

test('a flagged card that gets a fix shows what changed, and its text report is closed', () => {
  const d = flag(base(), KA, ['meaning', 'example'], '한자가 이상해요');
  const was = word(d).fields!;
  const next = applyN3TextFixes(d, later);
  const w = word(next);
  expect(w.issue).toBeUndefined();
  expect(w.fixed).toMatchObject({ at: later.toISOString(), issue: { categories: ['meaning', 'example'], note: '한자가 이상해요' } });
  expect(w.fixed!.changes.map(c => c.field).sort()).toEqual(Object.keys(w.fields!).filter(k => (w.fields as any)[k] !== (was as any)[k]).sort());
  for (const c of w.fixed!.changes) expect(c).toEqual({ field: c.field, from: (was as any)[c.field], to: (w.fields as any)[c.field] });
  expect(fixedNotice(w)).toMatchObject({ unseen: true });
});

test('an audio report stays open when only the text was fixed', () => {
  const d = flag(base(), KA, ['wordAudio', 'example'], '소리가 끊겨요');
  const w = word(applyN3TextFixes(d, later));
  expect(w.issue).toMatchObject({ categories: ['wordAudio'], note: '소리가 끊겨요' });
  expect(w.fixed!.issue.categories).toEqual(['example']);
});

test('cards nobody flagged are fixed quietly, as before', () => {
  const next = applyN3TextFixes(base(), later);
  expect(word(next).fixed).toBeUndefined();
  expect(fixedWords(next)).toEqual([]);
});

test('a second run changes nothing and a flagged card already fixed gets no notice', () => {
  const fixed = applyN3TextFixes(base(), now);
  const flagged = flag(fixed, KA, ['example']);
  expect(applyN3TextFixes(flagged, later)).toBe(flagged);
  const once = applyN3TextFixes(flag(base(), KA, ['example']), later);
  expect(applyN3TextFixes(once, later)).toBe(once);
});

test('seeing the notice keeps the record and hides the line', () => {
  const d = applyN3TextFixes(flag(base(), KA, ['example']), later);
  const seen = markFixedSeen(d, wordId(KA), later);
  expect(fixedNotice(word(seen))).toMatchObject({ unseen: false });
  expect(word(seen).fixed!.seenAt).toBe(later.toISOString());
  expect(markFixedSeen(seen, wordId(KA), later)).toBe(seen);
  expect(markFixedSeen(seen, 'nope', later)).toBe(seen);
});

test('the fixed list shows fixed cards, newest first', () => {
  let d = flag(flag(base(), KA, ['example']), 'n3_hk_p020_018', ['meaning']);
  d = applyN3TextFixes(d, later);
  expect(fixedWords(d).map(w => w.fields!.ID).sort()).toEqual([KA, 'n3_hk_p020_018'].sort());
});

test('a broken notice is read as none, and never blocks opening the record', () => {
  const d = applyN3TextFixes(flag(base(), KA, ['example']), later);
  const broken = { ...d, words: d.words.map(w => w.id === wordId(KA) ? { ...w, fixed: { at: 1 } as any } : w) };
  expect(fixedNotice(word(broken))).toBeNull();
  expect(openSavedData(broken, later).words).toHaveLength(d.words.length);
});

test('a card whose report is closed comes back to study, today too',()=>{
  let d = planStudy(base(), routineDay(later));
  const k = routineDay(later), plan = getDay(d, k).plan!;
  d = { ...d, days: { ...d.days, [k]: { ...getDay(d, k), plan: { ...plan, ids: [...plan.ids, wordId(KA)] } } } };
  d = flagWord(d, wordId(KA), ['example'], '', later);
  expect(getDay(d, routineDay(later)).excludedStudyIds ?? []).toContain(wordId(KA));
  const next = applyN3TextFixes(d, later);
  expect(canStudyWord(word(next), routineDay(later))).toBe(true);
  expect(getDay(next, routineDay(later)).excludedStudyIds ?? []).not.toContain(wordId(KA));
});

test('a card that still has an audio report stays out of study',()=>{
  const next = applyN3TextFixes(flag(base(), KA, ['wordAudio', 'example']), later);
  expect(canStudyWord(word(next), routineDay(later))).toBe(false);
});

test('a report closes only when a field of its kind changed (Grace a)',()=>{
  const MEANING_ONLY = 'n3_hk_p020_019'; // only Word_Meaning is fixed
  const example = applyN3TextFixes(flag(base(), MEANING_ONLY, ['example'], '예문이 이상해요'), later);
  expect(word(example, MEANING_ONLY).issue).toMatchObject({ categories: ['example'], note: '예문이 이상해요' });
  expect(word(example, MEANING_ONLY).fixed).toBeUndefined();
  const both = word(applyN3TextFixes(flag(base(), MEANING_ONLY, ['meaning', 'example']), later), MEANING_ONLY);
  expect(both.issue!.categories).toEqual(['example']);
  expect(both.fixed!.issue.categories).toEqual(['meaning']);
  const other = word(applyN3TextFixes(flag(base(), MEANING_ONLY, ['other'], '뭔가 이상'), later), MEANING_ONLY);
  expect(other.issue).toBeUndefined();
  expect(other.fixed!.issue.categories).toEqual(['other']);
});

test('the notice says what was reported (decision: Paul, option 나)',()=>{
  const w = word(applyN3TextFixes(flag(base(), KA, ['meaning', 'example'], '한자가 이상해요'), later));
  expect(fixedNotice(w)!.report).toBe('단어 뜻·읽기 · 예문 내용·번역 — 한자가 이상해요');
  const plain = word(applyN3TextFixes(flag(base(), KA, ['example']), later));
  expect(fixedNotice(plain)!.report).toBe('예문 내용·번역');
});
