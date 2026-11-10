// BL-128: invented cards only. The order is mixed; what is due, when, and what it pays stay the same.
import { createEmptyCard, Rating, State, type Card } from 'ts-fsrs';
import { answerWord, emptyData, encodeCard, getDay, pendingAdditionalWords, pendingWords, planStudy, routineDay, startAdditionalStudy, type RoutineData, type Word } from '../lib/routineModel';
import { arrangeReviewOrder, inPlannedOrder } from '../lib/reviewOrder';
import { addDays } from '../lib/dateUtils';
import type { JapaneseNote } from '../lib/japaneseDeck';

jest.mock('../lib/featureSwitches', () => ({ ...jest.requireActual('../lib/featureSwitches'), featureSwitches: () => ({ reviewBalance: false }) }));

const DAY = 86400000;
const today = '2026-11-10', noon = new Date(2026, 10, 10, 12);
const at = (key: string, minute = 0) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12, minute); };
function card(id: string, dueKey: string, opts: { state?: State; fields?: Partial<JapaneseNote>; kind?: Word['kind']; minute?: number } = {}): Word {
  const due = at(dueKey, opts.minute ?? 0), state = opts.state ?? State.Review;
  const value: Card = { ...createEmptyCard(due), state, stability: 30, difficulty: 5, scheduled_days: 30, reps: 3, due, last_review: new Date(due.getTime() - 30 * DAY) };
  return { id, deckId: 'd', front: id, back: `meaning ${id}`, card: encodeCard(value), ...(opts.fields ? { fields: opts.fields as JapaneseNote } : {}), ...(opts.kind ? { kind: opts.kind } : {}) };
}
const dataOf = (words: Word[]): RoutineData => ({ ...emptyData(), decks: [{ id: 'd', name: 'd', active: true }], words });
const many = (n: number, key: string, prefix = 'c') => Array.from({ length: n }, (_, i) => card(`${prefix}${String(i).padStart(3, '0')}`, key, { minute: i % 60 }));
const ids = (words: Word[]) => words.map(w => w.id);
const planned = (data: RoutineData, key = today) => getDay(planStudy(data, key), key).plan!;

describe('mixing', () => {
  it('changes deck order and keeps every card', () => {
    const words = many(40, today), out = arrangeReviewOrder(words, today);
    expect(ids(out)).not.toEqual(ids(words));
    expect([...ids(out)].sort()).toEqual(ids(words));
  });
  it('is the same for the same day and differs on another day', () => {
    const words = many(40, today);
    expect(ids(arrangeReviewOrder(words, today))).toEqual(ids(arrangeReviewOrder([...words].reverse().sort((a, b) => a.card.due.localeCompare(b.card.due) || a.id.localeCompare(b.id)), today)));
    expect(ids(arrangeReviewOrder(words, today))).not.toEqual(ids(arrangeReviewOrder(words, addDays(today, 1))));
  });
  it('keeps earlier due days in front, mixing only inside each day', () => {
    const late = many(10, addDays(today, -9), 'old'), recent = many(10, addDays(today, -1), 'mid'), now = many(10, today, 'now');
    const out = ids(arrangeReviewOrder([...late, ...recent, ...now], today));
    expect(out.slice(0, 10).every(id => id.startsWith('old'))).toBe(true);
    expect(out.slice(10, 20).every(id => id.startsWith('mid'))).toBe(true);
    expect(out.slice(20).every(id => id.startsWith('now'))).toBe(true);
    expect(out.slice(0, 10)).not.toEqual(ids(late));
  });
  it('leaves learning, relearning and new cards in their places', () => {
    const words = [...many(6, today, 'a'), card('l', today, { state: State.Learning, minute: 2 }), ...many(6, today, 'b'), card('r', today, { state: State.Relearning, minute: 3 }), card('n', today, { state: State.New })];
    const out = arrangeReviewOrder(words, today);
    expect(out[6].id).toBe('l');
    expect(out[13].id).toBe('r');
    expect(out[14].id).toBe('n');
  });
});

describe('spacing', () => {
  const spread = (out: string[], a: string, b: string) => Math.abs(out.indexOf(a) - out.indexOf(b)) - 1;
  it('moves the word and sentence card of one note apart', () => {
    const notes = Array.from({ length: 30 }, (_, i) => ({ ID: `n${i}`, Word: String.fromCharCode(0x4e00 + i * 7), Word_Meaning: `뜻${i}`, Word_Reading: `よみ${i}` }));
    const words = notes.flatMap(f => [card(`${f.ID}:word`, today, { fields: f, kind: 'word' }), card(`${f.ID}:sentence`, today, { fields: f, kind: 'sentence' })]);
    const out = ids(arrangeReviewOrder(words, today));
    const gaps = notes.map(f => spread(out, `${f.ID}:word`, `${f.ID}:sentence`));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(8);
  });
  it('moves look-alike words apart: shared kanji, reading or meaning', () => {
    const similar = [card('a', today, { fields: { ID: '1', Word: '開く', Word_Reading: 'あく', Word_Meaning: '열리다' } }), card('b', today, { fields: { ID: '2', Word: '開ける', Word_Reading: 'あける', Word_Meaning: '열다' } }),
      card('c', today, { fields: { ID: '3', Word: '橋', Word_Reading: 'はし', Word_Meaning: '다리' } }), card('d', today, { fields: { ID: '4', Word: '箸', Word_Reading: 'はし', Word_Meaning: '젓가락' } }),
      card('e', today, { fields: { ID: '5', Word: '辞める', Word_Reading: 'やめる', Word_Meaning: '그만두다' } }), card('f', today, { fields: { ID: '6', Word: '止める', Word_Reading: 'とめる', Word_Meaning: '그만두다' } })];
    const out = ids(arrangeReviewOrder([...similar, ...many(30, today, 'x')], today));
    expect(spread(out, 'a', 'b')).toBeGreaterThanOrEqual(3);
    expect(spread(out, 'c', 'd')).toBeGreaterThanOrEqual(3);
    expect(spread(out, 'e', 'f')).toBeGreaterThanOrEqual(3);
  });
  it('still places every card when they cannot be kept apart', () => {
    const same = Array.from({ length: 12 }, (_, i) => card(`s${i}`, today, { fields: { ID: 'one', Word: '同じ', Word_Meaning: '같다' } }));
    expect(arrangeReviewOrder(same, today)).toHaveLength(12);
  });
  it('does not stop on broken saved fields', () => {
    const broken = [card('a', today, { fields: { ID: 1 as unknown as string, Word: null as unknown as string } }), ...many(3, today)];
    expect(arrangeReviewOrder(broken, today)).toHaveLength(4);
  });
});

describe('in the day plan', () => {
  it('shows the saved order, and it stays the same as cards are finished', () => {
    const words = many(20, today);
    let data = planStudy(dataOf(words), today);
    const first = ids(pendingWords(data, today, 'full'));
    expect(first).toEqual(getDay(data, today).plan!.ids);
    expect(ids(pendingWords(planStudy(data, today), today, 'full'))).toEqual(first);
    data = answerWord(data, today, first[0], Rating.Good, noon, 3, 'full', undefined, 3);
    expect(ids(pendingWords(data, today, 'full'))).toEqual(first.slice(1));
  });
  it('plans the same cards as before and leaves them unchanged', () => {
    const words = [...many(15, today), ...many(5, addDays(today, 3), 'later')], data = dataOf(words), plan = planned(data);
    expect([...plan.reviewIds].sort()).toEqual(ids(words.slice(0, 15)));
    expect(planStudy(data, today).words).toBe(data.words);
    expect(routineDay(new Date(planStudy(data, today).words[0].card.due))).toBe(today);
  });
  it('an old plan keeps working', () => {
    const words = many(4, today), data = { ...dataOf(words), days: { [today]: { ...getDay(dataOf(words), today), plan: { ids: ids(words), reviewIds: ids(words), newLimit: 10 } } } };
    expect(ids(pendingWords(data, today, 'full'))).toEqual(ids(words));
  });
  it('a card graded Again keeps its learning place', () => {
    const sorted = [card('r', today, { state: State.Relearning }), card('a', today, { minute: 1 }), card('b', today, { minute: 2 })];
    expect(ids(inPlannedOrder(sorted, ['b', 'a', 'r']))).toEqual(['r', 'b', 'a']);
  });
  it('extra review follows its own mixed order', () => {
    const words = many(20, addDays(today, 5));
    const data = startAdditionalStudy(dataOf(words), today, 'review', 20, noon);
    const plan = getDay(data, today).additional!;
    expect(plan.ids).not.toEqual(ids(words));
    expect(ids(pendingAdditionalWords(data, today))).toEqual(plan.ids);
  });
});
