import { State } from 'ts-fsrs';
import { addDays, parseDateKey } from './dateUtils';
import type { RoutineData } from './routineModel';

/**
 * Deck finish date (S2-02, round-2 plan idea 2).
 * The lead may give a deck a date to have seen every new card by. The app then shows whether the
 * current "new cards a day" is ahead or behind, and offers the number that would make the date.
 * Nothing changes by itself: the daily number only changes when the lead presses the button, and
 * like before it starts with the next day's plan. Rewards are not touched. Decks without a date
 * work as before.
 */
export const MAX_NEW_A_DAY = 100;
/** Proposal (not decided): above this many new cards a day, reviews a few days later grow a lot. */
export const HEAVY_NEW_A_DAY = 30;

export const isDateKey = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value;

/** Whole days from `from` to `to` (both "YYYY-MM-DD"); negative when `to` is earlier. */
export const daysBetween = (from: string, to: string) =>
  Math.round((parseDateKey(to).getTime() - parseDateKey(from).getTime()) / 86400000);

export type DeckPace = {
  finishBy: string;
  /** New cards still to see (not hidden for good, not flagged). */
  remaining: number;
  /** Study days left including today; 0 when the date has passed. */
  daysLeft: number;
  /** The deck's current new cards a day (0 while the deck is paused). */
  perDay: number;
  /** New cards a day that would finish on the date (at least 1, at most MAX_NEW_A_DAY). */
  needed: number;
  /** The day the last new card is seen at the current pace, or null while it is 0. */
  projectedEnd: string | null;
  /** Days of slack (positive) or delay (negative) at the current pace. */
  slack: number | null;
  done: boolean;
  past: boolean;
  /** `needed` is more than HEAVY_NEW_A_DAY, or more than MAX_NEW_A_DAY can reach. */
  heavy: boolean;
  /** Even MAX_NEW_A_DAY a day cannot finish by the date. */
  unreachable: boolean;
};

export function deckPace(data: RoutineData, deckId: string, today: string): DeckPace | null {
  const deck = data.decks.find(d => d.id === deckId);
  if (!deck || !isDateKey(deck.finishBy)) return null;
  const finishBy = deck.finishBy;
  const remaining = data.words.filter(w => w.deckId === deckId && w.active !== false && !w.suspended && !w.issue && w.card.state === State.New).length;
  const daysLeft = Math.max(0, daysBetween(today, finishBy) + 1);
  const perDay = deck.active ? deck.newLimit ?? data.newLimit : 0;
  const exact = daysLeft ? Math.ceil(remaining / daysLeft) : remaining;
  const needed = Math.min(MAX_NEW_A_DAY, Math.max(1, exact));
  const projectedEnd = remaining === 0 ? today : perDay > 0 ? addDays(today, Math.ceil(remaining / perDay) - 1) : null;
  return {
    finishBy, remaining, daysLeft, perDay, needed, projectedEnd,
    slack: projectedEnd ? daysBetween(projectedEnd, finishBy) : null,
    done: remaining === 0, past: daysLeft === 0 && remaining > 0,
    heavy: remaining > 0 && exact > HEAVY_NEW_A_DAY, unreachable: remaining > 0 && exact > MAX_NEW_A_DAY,
  };
}

const md = (key: string) => { const d = parseDateKey(key); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };

/** One line for the study screen and the deck settings. */
export function paceLine(p: DeckPace): string {
  if (p.done) return '새 카드를 다 봤어요. 이제 복습만 남았어요.';
  if (p.past) return `끝낼 날짜(${md(p.finishBy)})가 지났어요. 새 카드가 ${p.remaining}장 남았어요.`;
  if (!p.projectedEnd) return `쉬는 중이라 끝나는 날을 셀 수 없어요. 새 카드 ${p.remaining}장 남았어요.`;
  const at = `하루 ${p.perDay}장이면 ${md(p.projectedEnd)}에 끝나요`;
  if (p.slack! >= 0) return `${at} · ${md(p.finishBy)}보다 ${p.slack}일 여유`;
  return `${at} · ${md(p.finishBy)}보다 ${-p.slack!}일 늦어요`;
}

/** Warning when making the date needs too many new cards a day. */
export function heavyLine(p: DeckPace): string | null {
  if (p.unreachable) return `하루 ${MAX_NEW_A_DAY}장으로도 ${md(p.finishBy)}까지 끝낼 수 없어요. 날짜를 늦춰 보세요.`;
  if (p.heavy) return `하루 ${p.needed}장은 많아요. 며칠 뒤부터 복습이 크게 늘어요. 날짜를 늦추는 것도 생각해 보세요.`;
  return null;
}

/** Sets or clears a deck's finish date. Only a valid date from today on is kept. */
export function setDeckFinishBy(data: RoutineData, deckId: string, value: string, today: string): RoutineData {
  const finishBy = value.trim();
  if (finishBy && (!isDateKey(finishBy) || finishBy < today)) throw new Error('오늘이나 그 뒤의 날짜를 YYYY-MM-DD로 적어 주세요.');
  return { ...data, decks: data.decks.map(d => {
    if (d.id !== deckId) return d;
    const { finishBy: _old, ...rest } = d;
    return finishBy ? { ...rest, finishBy } : rest;
  }) };
}

/** The lead pressed "하루 N장으로": the deck's new cards a day becomes `needed` from the next plan. */
export function applyNeededPace(data: RoutineData, deckId: string, needed: number): RoutineData {
  const newLimit = Math.min(MAX_NEW_A_DAY, Math.max(0, Math.round(needed)));
  return { ...data, decks: data.decks.map(d => d.id === deckId ? { ...d, newLimit } : d) };
}
