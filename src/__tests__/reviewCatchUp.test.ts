// BL-92: 쉬고 돌아온 날의 밀린 복습을 며칠에 나눈다. 하루 몫·새 카드 수는 대표님 결정 전이라 전부 인자다.
import { planReviewCatchUp } from '../lib/reviewCatchUp';

const DAY = '2026-11-09';
const iso = (s: string) => new Date(s).toISOString();
const overdue = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ id: `old${String(i + from).padStart(3, '0')}`, due: iso(`2026-10-${String(1 + (i % 28)).padStart(2, '0')}T10:00:00+09:00`) }));
const dueToday = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `today${i}`, due: iso('2026-11-09T12:00:00+09:00') }));
const policy = { daysLeft: 3, minDailyShare: 1, reducedNewLimit: 2, normalNewLimit: 10 };

describe('밀린 복습 나누기', () => {
  it('splits the backlog by the days left', () => {
    const plan = planReviewCatchUp(overdue(30), DAY, policy);
    expect(plan.todayIds).toHaveLength(10);
    expect(plan.laterIds).toHaveLength(20);
    expect(plan.dailyShare).toBe(10);
  });
  it('rounds up so nothing is left after the last day', () => {
    expect(planReviewCatchUp(overdue(10), DAY, policy).dailyShare).toBe(4);
  });
  it('pays a backlog off in exactly the days given, not a shrinking share', () => {
    let left = overdue(30);
    const shares: number[] = [];
    for (const daysLeft of [3, 2, 1]) {
      const plan = planReviewCatchUp(left, DAY, { ...policy, daysLeft });
      shares.push(plan.todayIds.length);
      left = left.filter(w => plan.laterIds.includes(w.id));
    }
    expect(shares).toEqual([10, 10, 10]);
    expect(left).toEqual([]);
  });
  it('takes the oldest first', () => {
    const late = { id: 'newer', due: iso('2026-11-05T10:00:00+09:00') }, early = { id: 'older', due: iso('2026-10-01T10:00:00+09:00') };
    expect(planReviewCatchUp([late, early], DAY, { ...policy, daysLeft: 2 }).todayIds).toEqual(['older']);
  });
  it('breaks equal dates by id, the same way every time', () => {
    const a = { id: 'a', due: iso('2026-10-01T10:00:00+09:00') }, b = { id: 'b', due: a.due };
    expect(planReviewCatchUp([b, a], DAY, { ...policy, daysLeft: 2 }).todayIds).toEqual(['a']);
  });
  it('always keeps reviews due today, on top of the share', () => {
    const plan = planReviewCatchUp([...overdue(30), ...dueToday(4)], DAY, policy);
    expect(plan.todayIds).toHaveLength(14);
    expect(plan.todayIds.slice(-4)).toEqual(['today0', 'today1', 'today2', 'today3']);
    expect(plan.laterIds.some(id => id.startsWith('today'))).toBe(false);
  });
  it('counts a card due before the 4am day start as overdue', () => {
    const lastNight = { id: 'night', due: iso('2026-11-09T03:00:00+09:00') }, morning = { id: 'morning', due: iso('2026-11-09T05:00:00+09:00') };
    const plan = planReviewCatchUp([lastNight, morning], DAY, { ...policy, daysLeft: 1 });
    expect(plan.backlog).toBe(1);
  });
  it('leaves out a card not due in this routine day', () => {
    const next = { id: 'next', due: iso('2026-11-10T05:00:00+09:00') };
    const plan = planReviewCatchUp([next], DAY, policy);
    expect(plan.todayIds).toEqual([]);
    expect(plan.laterIds).toEqual([]);
  });
  it('uses the minimum share so a small backlog is not cut into crumbs', () => {
    const plan = planReviewCatchUp(overdue(6), DAY, { ...policy, minDailyShare: 5 });
    expect(plan.todayIds).toHaveLength(5);
    expect(plan.laterIds).toHaveLength(1);
  });
  it('never takes more than the backlog', () => {
    expect(planReviewCatchUp(overdue(2), DAY, { ...policy, minDailyShare: 5 }).todayIds).toHaveLength(2);
  });
  it('a single day left pays everything', () => {
    expect(planReviewCatchUp(overdue(30), DAY, { ...policy, daysLeft: 1 }).laterIds).toEqual([]);
  });
});

describe('새 카드 수', () => {
  it('uses the reduced limit while a backlog is being paid', () => {
    expect(planReviewCatchUp(overdue(30), DAY, policy).newLimit).toBe(2);
  });
  it('still reduces on the day the last of the backlog is paid', () => {
    expect(planReviewCatchUp(overdue(3), DAY, { ...policy, daysLeft: 1 }).newLimit).toBe(2);
  });
  it('is the normal limit with no backlog', () => {
    expect(planReviewCatchUp(dueToday(4), DAY, policy).newLimit).toBe(10);
  });
  it('never raises the limit above normal', () => {
    expect(planReviewCatchUp(overdue(3), DAY, { ...policy, reducedNewLimit: 20 }).newLimit).toBe(10);
  });
});

describe('잘못된 값', () => {
  it.each([[0], [-1], [1.5], [NaN]])('daysLeft %p falls back to today as before: everything due, no reduction', daysLeft => {
    const plan = planReviewCatchUp(overdue(5), DAY, { ...policy, daysLeft });
    expect(plan.todayIds).toHaveLength(5);
    expect(plan.laterIds).toEqual([]);
    expect(plan.newLimit).toBe(10);
  });
  it.each([[0], [-2], [NaN]])('minDailyShare %p falls back the same way', minDailyShare => {
    expect(planReviewCatchUp(overdue(5), DAY, { ...policy, minDailyShare }).todayIds).toHaveLength(5);
  });
  it('skips a card whose date cannot be read', () => {
    const plan = planReviewCatchUp([{ id: 'bad', due: 'nope' }, ...overdue(1)], DAY, { ...policy, daysLeft: 1 });
    expect(plan.todayIds).toEqual(['old000']);
    expect(plan.backlog).toBe(1);
  });
});

it.each([[-1], [1.5], [NaN]])('a reduced new-card limit of %p keeps the normal plan', reducedNewLimit => {
  const plan = planReviewCatchUp(overdue(5), DAY, { ...policy, reducedNewLimit });
  expect(plan.todayIds).toHaveLength(5);
  expect(plan.newLimit).toBe(10);
});
