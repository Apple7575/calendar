// BL-127: invented cards only. Checks the two balancing steps and that reward rules stay as decided (#67).
import { createEmptyCard, Rating, State, type Card } from 'ts-fsrs';
import { additionalCandidates, answerAdditionalWord, answerWord, deferredReviewCount, emptyData, encodeCard, getDay, planStudy, routineDay, scheduler, type RoutineData, type Word } from '../lib/routineModel';
import { balanceAnswer, balanceWindow, deferLimit, deferredIdsOf, LOAD_FLOOR, splitReviewLoad } from '../lib/reviewBalance';
import { addDays } from '../lib/dateUtils';

const switches = { reviewBalance: true };
jest.mock('../lib/featureSwitches', () => ({ ...jest.requireActual('../lib/featureSwitches'), featureSwitches: () => switches }));

const DAY = 86400000;
const today = '2026-11-10', noon = new Date(2026, 10, 10, 12);
const at = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
function review(id: string, dueKey: string, interval: number, state: State = State.Review): Word {
  const due = at(dueKey);
  const card: Card = { ...createEmptyCard(due), state, stability: interval, difficulty: 5, scheduled_days: interval, reps: 3, due, last_review: new Date(due.getTime() - interval * DAY) };
  return { id, deckId: 'd', front: id, back: id, card: encodeCard(card) } as Word;
}
const dataOf = (words: Word[]): RoutineData => ({ ...emptyData(), decks: [{ id: 'd', name: 'd', active: true }], words });
const dueOn = (n: number, key: string, interval: number, prefix = 'c') => Array.from({ length: n }, (_, i) => review(`${prefix}${key}-${i}`, key, interval));
const planOf = (data: RoutineData, key = today) => getDay(planStudy(data, key), key).plan!;

beforeEach(() => { switches.reviewBalance = true; });

describe('balanceWindow follows Anki fuzz ranges', () => {
  it.each([[3, 2, 4], [7, 5, 9], [20, 17, 23], [100, 93, 107]])('interval %i lands on %i to %i days', (interval, lower, upper) => {
    expect(balanceWindow(interval, 0)).toEqual({ lower, upper });
  });
  it('never comes back sooner than the last interval after a pass', () => {
    expect(balanceWindow(12, 11).lower).toBe(12);
    expect(balanceWindow(9, 9)).toEqual({ lower: 9, upper: 9 });
  });
  it('never lands later than FSRS when the interval shrank', () => {
    expect(balanceWindow(10, 12)).toEqual({ lower: 8, upper: 10 });
    expect(balanceWindow(3, 20)).toEqual({ lower: 2, upper: 3 });
  });
});

describe('balanceAnswer', () => {
  const graduating = (interval: number): Card => ({ ...createEmptyCard(noon), state: State.Review, scheduled_days: interval, due: new Date(noon.getTime() + interval * DAY) });
  const self = review('self', today, 8);

  it('moves to the quietest day in range and keeps the time of day', () => {
    const interval = 10, quiet = addDays(today, 11);
    const { lower, upper } = balanceWindow(interval, 8);
    const words = [self];
    for (let n = lower; n <= upper; n++) words.push(...dueOn(addDays(today, n) === quiet ? 1 : 20, addDays(today, n), 10));
    const out = balanceAnswer(dataOf(words), self, graduating(interval));
    expect(routineDay(out.due)).toBe(quiet);
    expect(out.scheduled_days).toBe(11);
    expect(out.due.getHours()).toBe(12);
  });
  it('a Hard answer that shortened the interval stays shortened, even with later days empty', () => {
    const last = review('last', today, 12);
    const crowded = [8, 9, 10].flatMap(n => dueOn(30, addDays(today, n), 10));
    for (const words of [[last], [last, ...crowded]]) {
      const out = balanceAnswer(dataOf(words), last, graduating(10));
      expect(out.scheduled_days).toBeLessThanOrEqual(10);
      expect(routineDay(out.due) <= addDays(today, 10)).toBe(true);
    }
  });
  it('never drifts later when the days are equally quiet', () => {
    const { lower } = balanceWindow(10, 8);
    expect(balanceAnswer(dataOf([self]), self, graduating(10)).scheduled_days).toBe(lower);
  });
  it.each([[2, State.Review], [10, State.Relearning]])('leaves interval %i in state %i alone', (interval, state) => {
    const after = { ...graduating(interval), state: state as State };
    expect(balanceAnswer(dataOf([self]), self, after)).toBe(after);
  });
  it('does nothing when switched off', () => {
    switches.reviewBalance = false;
    const after = graduating(10), words = [self, ...dueOn(9, addDays(today, 10), 10)];
    expect(balanceAnswer(dataOf(words), self, after)).toBe(after);
  });
  it('spreads a same-day batch instead of giving all the same day', () => {
    let data = dataOf(Array.from({ length: 120 }, (_, i) => review(`b${i}`, today, 10)));
    data = planStudy(data, today);
    for (const word of data.words) data = { ...data, words: data.words.map(w => w.id === word.id ? { ...w, card: encodeCard(balanceAnswer(data, w, scheduler.next({ ...w.card, due: new Date(w.card.due), last_review: new Date(w.card.last_review!) }, noon, Rating.Good).card)) } : w) };
    const perDay = new Map<string, number>();
    for (const w of data.words) { const k = routineDay(new Date(w.card.due)); perDay.set(k, (perDay.get(k) ?? 0) + 1); }
    expect(perDay.size).toBeGreaterThan(2);
    expect(Math.max(...perDay.values())).toBeLessThan(120 * 0.6);
  });
});

describe('splitReviewLoad', () => {
  it('moves nothing on an ordinary day, even above a few cards late', () => {
    const data = dataOf([...dueOn(LOAD_FLOOR, today, 30)]);
    expect(planOf(data).deferredIds).toBeUndefined();
    expect(planOf(data).reviewIds).toHaveLength(LOAD_FLOOR);
  });
  it('limits a heavy day to the usual level, or a third of a large backlog', () => {
    const coming = [1, 2, 3, 4, 5, 6].flatMap(n => dueOn(20, addDays(today, n), 30));
    const plan = planOf(dataOf([...dueOn(120, today, 30), ...coming]));
    expect(plan.reviewIds).toHaveLength(Math.ceil((120 + 120) / 7 * 1.3));
    expect(plan.deferredIds).toHaveLength(120 - plan.reviewIds.length);
    expect(planOf(dataOf([...dueOn(300, today, 30), ...coming])).reviewIds).toHaveLength(100);
  });
  it('does not move cards on a day that matches the recent plans', () => {
    let data = dataOf(dueOn(60, today, 30));
    const days = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(n => [addDays(today, -n), { ...getDay(data, today), plan: { ids: [], reviewIds: Array.from({ length: 55 }, (_, i) => `r${i}`), newLimit: 10 } }]));
    data = { ...data, days };
    expect(planOf(data).deferredIds).toBeUndefined();
  });
  it('gives very late cards more days to spread over', () => {
    const late = review('late', addDays(today, -28), 2);
    const rest = dueOn(90, addDays(today, -26), 4, 'r');
    const all = [late, ...rest], data = dataOf(all);
    expect(splitReviewLoad(data, today, all).size).toBe(all.length - Math.ceil(all.length / 3));
    const after = { ...data, days: { [addDays(today, -1)]: { ...getDay(data, today), plan: { ids: [], reviewIds: [], newLimit: 10, deferredIds: all.map(w => w.id) } } } };
    expect(splitReviewLoad(after, today, all).size).toBeGreaterThan(0);
  });
  it('holds back the safest cards: least overdue for their interval, and never short or learning cards', () => {
    const learning = review('learning', today, 0, State.Learning), short = dueOn(9, today, 2, 's'), old = dueOn(10, addDays(today, -10), 20, 'o'), fresh = dueOn(20, today, 30, 'f');
    const all = [learning, ...short, ...old, ...fresh];
    const moved = splitReviewLoad(dataOf(all), today, all);
    expect(moved.size).toBe(all.length - LOAD_FLOOR);
    expect([...moved].every(id => id.startsWith('f'))).toBe(true);
  });
  it('a card waits only as long as its interval allows, even with a day skipped', () => {
    expect([2, 3, 12, 20, 25, 30, 90].map(deferLimit)).toEqual([0, 1, 1, 2, 3, 3, 3]);
    const cards = dueOn(100, today, 10); // limit 1 day
    let data = dataOf(cards);
    data = { ...data, days: { [addDays(today, -2)]: { ...getDay(data, today), plan: { ids: [], reviewIds: [], newLimit: 10, deferredIds: cards.map(w => w.id) } } } };
    expect(planOf(data).deferredIds).toBeUndefined();
  });
  it('a broken saved list counts as nothing', () => {
    const broken = { plan: { ids: [], reviewIds: [], newLimit: 10, deferredIds: 'x' as unknown as string[] } } as never;
    expect(deferredIdsOf(broken)).toEqual([]);
    expect(deferredIdsOf(undefined)).toEqual([]);
  });
  it('plans as before when switched off', () => {
    switches.reviewBalance = false;
    expect(planOf(dataOf(dueOn(300, today, 30))).reviewIds).toHaveLength(300);
  });
});

describe('decision #67: held-back cards earn no extra reward', () => {
  const heavy = () => planStudy(dataOf(dueOn(120, today, 30)), today);
  const finish = (data: RoutineData, kind: 'review', ids: string[]) => {
    data = { ...data, days: { ...data.days, [today]: { ...getDay(data, today), additional: { kind, ids, complete: [], completedIds: [], responses: 0 } } } };
    for (const id of ids) data = answerAdditionalWord(data, today, id, Rating.Good, noon, 3, undefined, data.words.find(w => w.id === id)!.card.reps);
    return data;
  };
  it('no reward minutes after finishing more than a round of them', () => {
    const data = heavy(), held = getDay(data, today).plan!.deferredIds!;
    expect(held.length).toBeGreaterThanOrEqual(15);
    const done = finish(data, 'review', held.slice(0, 15));
    expect(getDay(done, today).bonus?.words ?? 0).toBe(0);
    expect(getDay(done, today).additional!.completedIds).toHaveLength(15);
  });
  it('other extra review still pays as before', () => {
    const data = planStudy(dataOf([...dueOn(10, addDays(today, 5), 30, 'x'), ...dueOn(5, today, 30)]), today);
    const done = finish(data, 'review', data.words.filter(w => w.id.startsWith('x')).map(w => w.id));
    expect(getDay(done, today).bonus?.words).toBe(5);
  });
  it('held-back cards come first in extra review, and the quick round skips them', () => {
    const data = heavy(), held = new Set(getDay(data, today).plan!.deferredIds!);
    expect(held.has(additionalCandidates(data, today, 'review')[0].id)).toBe(true);
    expect(additionalCandidates(data, today, 'quick').some(w => held.has(w.id))).toBe(false);
    expect(deferredReviewCount(data, today)).toBe(held.size);
  });
  it('a daily answer pays through the same path as before', () => {
    const data = planStudy(dataOf(dueOn(3, today, 30)), today), id = data.words[0].id;
    const after = answerWord(data, today, id, Rating.Good, noon, 3, 'full', undefined, data.words[0].card.reps);
    expect(getDay(after, today).complete).toEqual([id]);
  });
});
