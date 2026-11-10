// BL-92: spreads overdue reviews over a few days after a break. planStudy calls this (3 days, new cards untouched).
// The share and the new-card numbers wait for the lead's decision, so every value is an argument with no default here.
import { addDays } from './dateUtils';
import { dayEnd } from './routineModel';

export type ReviewCatchUpPolicy = {
  /** Days left to pay the backlog, counting today. Pass what remains, not the original span, or the share keeps shrinking. */
  daysLeft: number;
  minDailyShare: number;
  reducedNewLimit: number;
  normalNewLimit: number;
};
export type ReviewCatchUpPlan = { todayIds: string[]; laterIds: string[]; backlog: number; dailyShare: number; newLimit: number };

const positive = (n: number) => Number.isInteger(n) && n >= 1;

export function planReviewCatchUp(reviews: { id: string; due: string }[], dayKey: string, policy: ReviewCatchUpPolicy): ReviewCatchUpPlan {
  const { daysLeft, minDailyShare, reducedNewLimit, normalNewLimit } = policy;
  const start = dayEnd(addDays(dayKey, -1)).getTime(), end = dayEnd(dayKey).getTime();
  const due = reviews.map(r => ({ id: r.id, time: Date.parse(r.due) }))
    .filter(r => Number.isFinite(r.time) && r.time < end)
    .sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
  const overdue = due.filter(r => r.time < start), today = due.filter(r => r.time >= start);
  // A bad value means today's behavior: everything due stays in the plan and nothing is reduced.
  const usable = positive(daysLeft) && positive(minDailyShare) && Number.isInteger(reducedNewLimit) && reducedNewLimit >= 0 && Number.isInteger(normalNewLimit);
  const dailyShare = usable ? Math.min(overdue.length, Math.max(Math.ceil(overdue.length / daysLeft), minDailyShare)) : overdue.length;
  return {
    todayIds: [...overdue.slice(0, dailyShare), ...today].map(r => r.id),
    laterIds: overdue.slice(dailyShare).map(r => r.id),
    backlog: overdue.length,
    dailyShare,
    newLimit: usable && overdue.length ? Math.min(normalNewLimit, reducedNewLimit) : normalNewLimit,
  };
}
