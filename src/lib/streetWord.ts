import { State } from 'ts-fsrs';
import { getDay, learnFirstMark, planStudy, RoutineData, routineDay, Word } from './routineModel';

/** BL-93: a word seen on the street, looked up in the decks the app already has. No AI call. */
export type StreetWordStatus = 'new' | 'first' | 'today' | 'learned' | 'paused';
export type StreetWordResult = { word: Word; status: StreetWordStatus };

/** Same text for any way of typing Japanese: width, katakana/hiragana, spaces and Latin case do not matter. */
function normalize(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
    .replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

type StatusContext = { openDecks: Set<string>; todayIds: Set<string> };

/** Decks that can bring a new card tomorrow, and the cards today already has. */
function statusContext(data: RoutineData, key: string): StatusContext {
  return {
    openDecks: new Set(data.decks.filter(d => d.active && (d.newLimit ?? data.newLimit) > 0).map(d => d.id)),
    todayIds: new Set(getDay(planStudy(data, key), key).plan?.ids ?? []),
  };
}

function statusOf(word: Word, { openDecks, todayIds }: StatusContext): StreetWordStatus {
  if (word.card.state !== State.New) return 'learned';
  if (word.suspended || word.issue || !openDecks.has(word.deckId)) return 'paused';
  if (todayIds.has(word.id)) return 'today';
  return learnFirstMark(word) ? 'first' : 'new';
}

/** 0 exact, 1 starts with, 2 contains, null no match. */
function matchRank(word: Word, query: string): number | null {
  const targets = [word.front, word.fields?.Word_Reading ?? '', ...word.back.split(/[,，、/／]/)].map(normalize).filter(Boolean);
  if (targets.includes(query)) return 0;
  if (targets.some(t => t.startsWith(query))) return 1;
  return targets.some(t => t.includes(query)) ? 2 : null;
}

export function searchStreetWords(data: RoutineData, query: string, key: string, limit = 20): StreetWordResult[] {
  const q = normalize(query);
  if (!q) return [];
  const found = data.words
    .filter(w => w.active !== false && w.kind !== 'sentence')
    .flatMap(word => { const rank = matchRank(word, q); return rank === null ? [] : [{ word, rank }]; })
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit);
  const context = statusContext(data, key);
  return found.map(({ word }) => ({ word, status: statusOf(word, context) }));
}

/** Only a word that tomorrow can actually bring gets the mark; anything else returns the same data. */
export function setLearnFirst(data: RoutineData, id: string, on: boolean, now = new Date(), key = routineDay(now)): RoutineData {
  const word = data.words.find(w => w.id === id);
  if (!word) return data;
  if (!on) {
    if (!word.learnFirstAt) return data;
    const { learnFirstAt: _removed, ...rest } = word;
    return { ...data, words: data.words.map(w => w.id === id ? rest : w) };
  }
  if (statusOf(word, statusContext(data, key)) !== 'new') return data;
  return { ...data, words: data.words.map(w => w.id === id ? { ...w, learnFirstAt: now.toISOString() } : w) };
}
