// BL-127 (decision #66): keeps review days level. Two parts:
// 1. balanceAnswer picks the quietest day inside Anki's fuzz range when a card graduates to a new interval.
// 2. splitReviewLoad moves part of a heavy day to the next days, with a small limit per card.
// Only the plan and the next due day change. FSRS memory values, new cards and reward amounts stay the same.
import { State, type Card } from 'ts-fsrs';
import { addDays } from './dateUtils';
import { featureSwitches } from './featureSwitches';
import { dayEnd, routineDay, type Day, type RoutineData, type Word } from './routineModel';

const DAY_MS = 86400000;
/** Anki leaves intervals under 2.5 days alone; whole days here, so 3 and up. */
export const BALANCE_MIN_INTERVAL = 3;
/** Same bands as Anki's fuzz.rs: [from, to, share of the days in that band]. */
const FUZZ_BANDS = [[2.5, 7, 0.15], [7, 20, 0.1], [20, Infinity, 0.05]] as const;

/** Days a card may land on. A longer interval never falls back to the last one. When FSRS keeps or shortens it (usually Hard), the card never lands later than FSRS said, so the answer always counts. */
export function balanceWindow(interval: number, previous: number): { lower: number; upper: number } {
  const delta = 1 + FUZZ_BANDS.reduce((sum, [from, to, share]) => sum + share * Math.max(0, Math.min(interval, to) - from), 0);
  const last = Number.isFinite(previous) && previous > 0 ? previous : 0, lower = Math.round(interval - delta);
  if (interval > last) return { lower: Math.max(lower, last + 1), upper: Math.round(interval + delta) };
  return { lower: interval === last ? interval : lower, upper: interval };
}

const counted = (w: Word, active: Set<string>) => active.has(w.deckId) && w.active !== false && !w.suspended && !w.issue && w.card.state !== State.New;
type Loads = { decks: RoutineData['decks']; active: Set<string>; byDay: Map<string, number> };
const loadCache = new WeakMap<Word[], Loads>();
/** Cards due per routine day. The study screen asks on every render, so one count serves until the cards change. */
function reviewLoads(data: RoutineData): Loads {
  const cached = loadCache.get(data.words);
  if (cached?.decks === data.decks) return cached;
  const active = new Set(data.decks.filter(d => d.active).map(d => d.id)), byDay = new Map<string, number>();
  for (const w of data.words) {
    if (!counted(w, active) || !Number.isFinite(Date.parse(w.card.due))) continue;
    const key = routineDay(new Date(w.card.due));
    byDay.set(key, (byDay.get(key) ?? 0) + 1);
  }
  const loads = { decks: data.decks, active, byDay };
  loadCache.set(data.words, loads);
  return loads;
}

/** The answered card with its due day moved within range, favoring quiet and earlier days. Same score picks the day closest to FSRS's own. */
export function balanceAnswer(data: RoutineData, word: Word, after: Card): Card {
  if (!featureSwitches().reviewBalance || after.state !== State.Review || !(after.scheduled_days >= BALANCE_MIN_INTERVAL)) return after;
  const interval = after.scheduled_days, previous = word.card.state === State.Review ? word.card.scheduled_days : 0;
  const { lower, upper } = balanceWindow(interval, previous), { active, byDay } = reviewLoads(data);
  const own = counted(word, active) && Number.isFinite(Date.parse(word.card.due)) ? routineDay(new Date(word.card.due)) : '';
  const onDay = (days: number) => { const due = new Date(after.due); due.setDate(due.getDate() + days - interval); return due; };
  let best = interval, bestLoad = Infinity;
  for (let days = lower; days <= upper; days++) {
    const key = routineDay(onDay(days)), count = (byDay.get(key) ?? 0) - (key === own ? 1 : 0);
    // Anki's weight, turned into a cost. The days term matters: later days always look empty, so count alone keeps pushing cards back.
    const load = (count + 1) ** 2.15 * days ** 3;
    if (load < bestLoad || (load === bestLoad && Math.abs(days - interval) < Math.abs(best - interval))) { best = days; bestLoad = load; }
  }
  return best === interval ? after : { ...after, due: onDay(best), scheduled_days: best };
}

/** A heavy day only starts at this many cards, so an ordinary day never moves anything. */
export const LOAD_FLOOR = 30;
/** A day's usual level is the larger of the coming week and the last week's plans. The coming week alone reads low, since short cards are not scheduled yet. */
export const LOAD_SPAN = 7;
/** Margin over the usual level, so ordinary ups and downs move nothing. */
export const LOAD_MARGIN = 1.3;
const MAX_DEFER_DAYS = 3;
/** How many days a card may wait: about 10% of the days since its last review, at least 1 and at most 3. Under 3 days never waits. */
export const deferLimit = (interval: number) => !(interval >= BALANCE_MIN_INTERVAL) ? 0 : Math.min(MAX_DEFER_DAYS, Math.max(1, Math.round(interval * 0.1)));

/** Saved values are never trusted: a broken list from an old backup counts as nothing. */
export const deferredIdsOf = (day: Day | undefined): string[] => {
  const ids: unknown = day?.plan?.deferredIds;
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
};

/** Which of today's due cards wait. Only Review cards do, least overdue for their interval first; each returns within its limit. */
export function splitReviewLoad(data: RoutineData, key: string, due: Word[]): Set<string> {
  if (!featureSwitches().reviewBalance) return new Set();
  const { byDay } = reviewLoads(data);
  let ahead = 0;
  for (let i = 1; i < LOAD_SPAN; i++) ahead += byDay.get(addDays(key, i)) ?? 0;
  const recent = Array.from({ length: LOAD_SPAN }, (_, i) => data.days[addDays(key, -i - 1)]?.plan?.reviewIds?.length).filter((n): n is number => typeof n === 'number');
  const usual = Math.max((due.length + ahead) / LOAD_SPAN, recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0);
  // After a long break the backlog is paid over about three days, so today still takes a third of it.
  const target = Math.max(LOAD_FLOOR, Math.ceil(usual * LOAD_MARGIN), Math.ceil(due.length / MAX_DEFER_DAYS));
  if (due.length <= target) return new Set();
  // Days already waited, counted from the earliest recent plan that held the card back, even if a day was skipped.
  const waited = new Map<string, number>();
  for (let ago = 1; ago <= MAX_DEFER_DAYS; ago++) for (const id of deferredIdsOf(data.days[addDays(key, -ago)])) waited.set(id, ago);
  const end = dayEnd(key).getTime();
  const movable = due.filter(w => w.card.state === State.Review).map(w => {
    const late = Math.max(0, Math.floor((end - Date.parse(w.card.due)) / DAY_MS));
    return { id: w.id, late, overdue: late / w.card.scheduled_days, limit: deferLimit(w.card.scheduled_days + late) };
  }).filter(card => (waited.get(card.id) ?? 0) < card.limit)
    .sort((a, b) => a.overdue - b.overdue || a.id.localeCompare(b.id));
  return new Set(movable.slice(0, due.length - target).map(card => card.id));
}
