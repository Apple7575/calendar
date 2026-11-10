// BL-92: planStudy spreads overdue Review cards over 3 days; new cards, Learning cards and the 10-card pace stay as they were.
import { State } from 'ts-fsrs';
import { addDeck, emptyData, getDay, planStudy, routineDay, RoutineData } from '../lib/routineModel';

const base = new Date(2026, 10, 9, 9);
const withOverdue = (count: number, state: State = State.Review, newCards = 4): RoutineData => {
  const data = addDeck(emptyData(), 'd', Array.from({ length: count + newCards }, (_, i) => ({ front: `w${i}`, back: `m${i}` })), 'deck1', base);
  return { ...data, words: data.words.map((w, i) => i < count ? { ...w, card: { ...w.card, state, due: new Date(2026, 9, 1 + (i % 20), 10).toISOString() } } : w) };
};
const day = (n: number) => routineDay(new Date(2026, 10, 9 + n, 9));

describe('overdue reviews paid back in 3 days', () => {
  it('puts a third of the backlog on the first day and keeps all new cards', () => {
    const plan = getDay(planStudy(withOverdue(30), day(0)), day(0)).plan!;
    expect(plan.reviewIds).toHaveLength(10);
    expect(plan.ids.length - plan.reviewIds.length).toBe(4);
    expect(plan.catchUpStart).toBe(day(0));
  });
  it('finishes the backlog by the third day without a shrinking share', () => {
    let data = withOverdue(30), seen: string[] = [];
    for (const n of [0, 1, 2]) {
      data = planStudy(data, day(n));
      const ids = getDay(data, day(n)).plan!.reviewIds;
      seen = [...seen, ...ids];
      data = { ...data, words: data.words.map(w => ids.includes(w.id) ? { ...w, card: { ...w.card, due: new Date(2026, 11, 20).toISOString() } } : w) };
    }
    expect(new Set(seen).size).toBe(30);
    expect(seen).toHaveLength(30);
  });
  it('keeps Learning cards on today even when many are overdue', () => {
    const plan = getDay(planStudy(withOverdue(30, State.Learning), day(0)), day(0)).plan!;
    expect(plan.reviewIds).toHaveLength(30);
  });
  it('does nothing for a small backlog it cannot split further', () => {
    expect(getDay(planStudy(withOverdue(1), day(0)), day(0)).plan!.reviewIds).toHaveLength(1);
  });
  it('leaves no mark when nothing is overdue', () => {
    expect(getDay(planStudy(withOverdue(0), day(0)), day(0)).plan!.catchUpStart).toBeUndefined();
  });
  it('treats a broken saved start as a new window', () => {
    let data = withOverdue(30);
    data = { ...data, days: { [day(-1)]: { ...getDay(data, day(-1)), plan: { ids: [], reviewIds: [], newLimit: 10, catchUpStart: 'bad' } } } };
    expect(getDay(planStudy(data, day(0)), day(0)).plan!.reviewIds).toHaveLength(10);
  });
});
