import { Rating } from 'ts-fsrs';
import { addDeck, answerAdditionalWord, emptyData, getDay, nextAdditionalWord, planStudy, routineDay, startAdditionalStudy, earned, morningWords } from '../lib/routineModel';
import { addMyWord, startMyWordsStudy } from '../lib/myWords';
import { isMyWordId, MY_DECK_ID } from '../lib/myWordsId';
import { additionalRewardStatus } from '../lib/studyRewards';
import { gradeRewardSeconds } from '../lib/wordGrade';
import { additionalCandidates } from '../lib/routineModel';

const now = new Date(2026, 9, 30, 9), key = routineDay(now);
const base = () => addDeck(emptyData(), 'd', Array.from({ length: 3 }, (_, i) => ({ front: `w${i}`, back: 'm' })), 'd', now);

test('a new word is saved in its own deck, apart from other decks', () => {
  const data = addMyWord(base(), ' 猫 ', ' cat ', now);
  expect(data.decks.map(d => d.id)).toEqual(['d', MY_DECK_ID]);
  const w = data.words.find(x => x.deckId === MY_DECK_ID)!;
  expect([w.front, w.back]).toEqual(['猫', 'cat']);
  expect(data.words.filter(x => x.deckId === 'd')).toHaveLength(3);
  expect(addMyWord(data, '犬', 'dog', now).decks.filter(d => d.id === MY_DECK_ID)).toHaveLength(1);
});
test('empty or repeated words are refused', () => {
  const data = addMyWord(base(), '猫', 'cat', now);
  expect(() => addMyWord(data, '', 'x', now)).toThrow();
  expect(() => addMyWord(data, 'x', '  ', now)).toThrow();
  expect(() => addMyWord(data, '猫', 'again', now)).toThrow();
});
test('own words stay out of the daily plan and its new-card count', () => {
  let data = base(); data.newLimit = 2;
  for (let i = 0; i < 20; i++) data = addMyWord(data, `x${i}`, 'm', now);
  const plan = getDay(planStudy(data, key), key).plan!;
  expect(plan.ids).toHaveLength(2);
  expect(plan.ids.some(id => id.startsWith(MY_DECK_ID))).toBe(false);
});
test('studying own words earns no word reward, no grade bonus and no minutes', () => {
  let data = base();
  for (let i = 0; i < 12; i++) data = addMyWord(data, `x${i}`, 'm', now);
  data = planStudy(data, key);
  const before = earned(getDay(data, key));
  data = startAdditionalStudy(data, key, 'new', 12, now, MY_DECK_ID);
  for (let i = 0; i < 12; i++) data = answerAdditionalWord(data, key, nextAdditionalWord(data, key, now, MY_DECK_ID)!.id, Rating.Easy, now, 1, MY_DECK_ID);
  expect(getDay(data, key).additionalByDeck![MY_DECK_ID].complete).toHaveLength(12);
  expect(earned(getDay(data, key))).toBe(before);
  expect(additionalRewardStatus(data, key)).toMatchObject({ pending: 0, earned: 0 });
  expect(getDay(data, key).gradeBonus).toBeUndefined();
});

test('start-study opens only my own deck: new words first, then review, nothing else', () => {
  let data = base();
  data = addMyWord(addMyWord(data, '猫', 'cat', now), '犬', 'dog', now);
  const started = startMyWordsStudy(data, key, now);
  const plan = getDay(started, key).additionalByDeck![MY_DECK_ID];
  expect(plan.kind).toBe('new');
  expect(plan.ids).toHaveLength(2);
  expect(plan.ids.every(isMyWordId)).toBe(true);
  expect(getDay(started, key).additional).toBeUndefined();
  expect(getDay(started, key).plan).toBeUndefined();
  // calling again while a batch is open resumes it instead of making a second one
  expect(startMyWordsStudy(started, key, now)).toBe(started);
});
test('start-study with no own words says so; with only reviewed words it starts a review batch', () => {
  expect(() => startMyWordsStudy(base(), key, now)).toThrow('내 단어');
  let data = addMyWord(base(), '猫', 'cat', now);
  data = startMyWordsStudy(data, key, now);
  data = answerAdditionalWord(data, key, nextAdditionalWord(data, key, now, MY_DECK_ID)!.id, Rating.Good, now, 1, MY_DECK_ID);
  const later = new Date(2026, 9, 31, 9), laterKey = routineDay(later);
  const again = startMyWordsStudy(data, laterKey, later);
  expect(getDay(again, laterKey).additionalByDeck![MY_DECK_ID].kind).toBe('review');
});
test('start-study keeps the no-reward rule: finishing a batch earns nothing', () => {
  let data = base();
  for (let i = 0; i < 12; i++) data = addMyWord(data, `y${i}`, 'm', now);
  const before = earned(getDay(data, key));
  data = startMyWordsStudy(data, key, now);
  for (let i = 0; i < 12; i++) data = answerAdditionalWord(data, key, nextAdditionalWord(data, key, now, MY_DECK_ID)!.id, Rating.Easy, now, 1, MY_DECK_ID);
  expect(earned(getDay(data, key))).toBe(before);
  expect(additionalRewardStatus(data, key)).toMatchObject({ pending: 0, earned: 0 });
});

test('own words do not count toward the morning words condition', () => {
  let data = base();
  for (let i = 0; i < 12; i++) data = addMyWord(data, `z${i}`, 'm', now);
  const before = morningWords(data, key, 'full');
  data = startMyWordsStudy(data, key, now);
  for (let i = 0; i < 12; i++) data = answerAdditionalWord(data, key, nextAdditionalWord(data, key, now, MY_DECK_ID)!.id, Rating.Easy, now, 1, MY_DECK_ID);
  const after = morningWords(data, key, 'full');
  expect(after.done).toBe(before.done);
  expect(after.available).toBe(before.available);
  expect(after.required).toBe(before.required);
  expect(after.met).toBe(before.met);
});
test('with only own words, the morning words condition is not met by studying them', () => {
  let data = addMyWord(emptyData(), '猫', 'cat', now);
  data = startMyWordsStudy(data, key, now);
  data = answerAdditionalWord(data, key, nextAdditionalWord(data, key, now, MY_DECK_ID)!.id, Rating.Easy, now, 1, MY_DECK_ID);
  expect(morningWords(data, key, 'full')).toMatchObject({ done: 0, available: 0 });
});

test('the grade button shows 0 seconds for an own word (it pays nothing), but still shows them for other decks', () => {
  const data = addMyWord(base(), '猫', 'cat', now);
  const mine = data.words.find(w => w.deckId === MY_DECK_ID)!, other = data.words.find(w => w.deckId === 'd')!;
  expect(gradeRewardSeconds(getDay(data, key), mine.id, Rating.Easy)).toBe(0);
  expect(gradeRewardSeconds(getDay(data, key), other.id, Rating.Easy)).toBeGreaterThan(0);
});
test('general extra study (no deck chosen) never mixes in own words; choosing my deck still finds them', () => {
  let data = addMyWord(base(), '猫', 'cat', now);
  for (const kind of ['new', 'review', 'quick'] as const)
    expect(additionalCandidates(data, key, kind).some(w => isMyWordId(w.id))).toBe(false);
  expect(additionalCandidates(data, key, 'new', MY_DECK_ID)).toHaveLength(1);
  data = startMyWordsStudy(data, key, now);
  data = answerAdditionalWord(data, key, nextAdditionalWord(data, key, now, MY_DECK_ID)!.id, Rating.Good, now, 1, MY_DECK_ID);
  expect(additionalCandidates(data, key, 'review').some(w => isMyWordId(w.id))).toBe(false);
});
test('start-study review batch holds only words that are due, not ones scheduled for later', () => {
  let data = base();
  data = addMyWord(addMyWord(data, '猫', 'cat', now), '犬', 'dog', now);
  data = startMyWordsStudy(data, key, now);
  for (let i = 0; i < 2; i++) data = answerAdditionalWord(data, key, nextAdditionalWord(data, key, now, MY_DECK_ID)!.id, Rating.Good, now, 1, MY_DECK_ID);
  // both are now scheduled for after today: nothing is due
  const later = new Date(2026, 9, 31, 9), laterKey = routineDay(later);
  const farWord = data.words.find(w => w.deckId === MY_DECK_ID)!;
  const far = { ...data, words: data.words.map(w => w.id === farWord.id ? { ...w, card: { ...w.card, due: new Date(2027, 5, 1).toISOString() } } : w) };
  const again = startMyWordsStudy(far, laterKey, later);
  const ids = getDay(again, laterKey).additionalByDeck![MY_DECK_ID].ids;
  expect(ids).not.toContain(farWord.id);
  expect(ids.length).toBeGreaterThan(0);
  const allFar = { ...far, words: far.words.map(w => w.deckId === MY_DECK_ID ? { ...w, card: { ...w.card, due: new Date(2027, 5, 1).toISOString() } } : w) };
  expect(() => startMyWordsStudy(allFar, laterKey, later)).toThrow('복습');
});
