// BL-128: mixes the order review cards are shown in, so words learned together stop arriving in deck order.
// Only the order changes. Due days, intervals, which cards are planned and rewards stay the same.
// The order is saved once in the day's plan (seeded by the date), so reopening the app shows the same order.
import { State } from 'ts-fsrs';
import { routineDay, type Word } from './routineModel';

/** Cards between two cards that look alike, when it can be arranged. Two cards of one note get more room. */
const SIMILAR_GAP = 3;
const SAME_NOTE_GAP = 8;
/** How far down the mixed list to look for a card that fits, so a very large day stays quick. */
const LOOK_AHEAD = 60;

/** FNV-1a with a final mix: ids that differ in one digit must land far apart. */
function rank(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

const text = (value: unknown) => typeof value === 'string' ? value.trim().toLocaleLowerCase() : '';
const isKanji = (ch: string) => (ch >= '㐀' && ch <= '䶿') || (ch >= '一' && ch <= '鿿');

/** What makes two cards look alike: the same kanji, reading or meaning. Saved values are never trusted, so anything else is skipped. */
function traits(word: Word): { note: string; similar: string[] } {
  const fields = word.fields, surface = text(fields?.Word) || text(word.front);
  const kanji = [...new Set(Array.from(surface).filter(isKanji))].map(ch => `k:${ch}`);
  const reading = text(fields?.Word_Reading), meaning = text(fields?.Word_Meaning) || text(word.back);
  return {
    note: `n:${text(fields?.ID) || surface}`,
    similar: [...kanji, ...(reading ? [`r:${reading}`] : []), ...(meaning ? [`m:${meaning}`] : []), ...(!kanji.length && surface.length >= 2 ? [`p:${surface.slice(0, 2)}`] : [])],
  };
}

/** Same-day cards in seeded order, moved apart where they look alike. Earlier due days stay in front, so late cards are never pushed back. */
export function arrangeReviewOrder(words: Word[], key: string): Word[] {
  const reviews = words.filter(w => w.card.state === State.Review), lastSeen = new Map<string, number>(), arranged: Word[] = [];
  const room = (card: { note: string; similar: string[] }) => {
    const gap = (trait: string) => { const seen = lastSeen.get(trait); return seen === undefined ? Infinity : arranged.length - seen - 1; };
    return Math.min(gap(card.note) * (SIMILAR_GAP / SAME_NOTE_GAP), ...card.similar.map(gap));
  };
  for (let start = 0; start < reviews.length;) {
    const day = routineDay(new Date(reviews[start].card.due));
    let end = start + 1;
    while (end < reviews.length && routineDay(new Date(reviews[end].card.due)) === day) end++;
    const bucket = reviews.slice(start, end).map(word => ({ word, ...traits(word), order: rank(`${key}|${word.id}`) }))
      .sort((a, b) => a.order - b.order || a.word.id.localeCompare(b.word.id));
    while (bucket.length) {
      let pick = 0, best = -1;
      for (let i = 0; i < Math.min(bucket.length, LOOK_AHEAD); i++) {
        const fits = room(bucket[i]);
        if (fits > best) { best = fits; pick = i; }
        if (fits >= SIMILAR_GAP) break;
      }
      const [card] = bucket.splice(pick, 1);
      for (const trait of [card.note, ...card.similar]) lastSeen.set(trait, arranged.length);
      arranged.push(card.word);
    }
    start = end;
  }
  let next = 0;
  return words.map(w => w.card.state === State.Review ? arranged[next++] : w);
}

/** Review cards take the saved order inside their own places. New, learning and relearning cards stay where they were. */
export function inPlannedOrder(sorted: Word[], ids: string[]): Word[] {
  const order = new Map(ids.map((id, i) => [id, i]));
  const reviews = sorted.filter(w => w.card.state === State.Review).sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity));
  let next = 0;
  return sorted.map(w => w.card.state === State.Review ? reviews[next++] : w);
}
