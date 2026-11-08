import { State } from 'ts-fsrs';
import { RoutineData, Word } from './routineModel';

/** BL-93: a word seen on the street, looked up in the decks the app already has. No AI call. */
export type StreetWordStatus = 'new' | 'first' | 'learned' | 'paused';
export type StreetWordResult = { word: Word; status: StreetWordStatus };

/** Same text for any way of typing Japanese: width, katakana/hiragana, spaces and Latin case do not matter. */
function normalize(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
    .replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

function statusOf(word: Word, activeDecks: Set<string>): StreetWordStatus {
  if (word.card.state !== State.New) return 'learned';
  if (word.suspended || word.issue || !activeDecks.has(word.deckId)) return 'paused';
  return word.learnFirstAt ? 'first' : 'new';
}

const activeDeckIds = (data: RoutineData) => new Set(data.decks.filter(d => d.active).map(d => d.id));

/** 0 exact, 1 starts with, 2 contains, null no match. */
function matchRank(word: Word, query: string): number | null {
  const targets = [word.front, word.fields?.Word_Reading ?? '', ...word.back.split(/[,，、]/)].map(normalize).filter(Boolean);
  if (targets.includes(query)) return 0;
  if (targets.some(t => t.startsWith(query))) return 1;
  return targets.some(t => t.includes(query)) ? 2 : null;
}

export function searchStreetWords(data: RoutineData, query: string, limit = 20): StreetWordResult[] {
  const q = normalize(query);
  if (!q) return [];
  const activeDecks = activeDeckIds(data);
  return data.words
    .filter(w => w.active !== false && w.kind !== 'sentence')
    .flatMap(word => { const rank = matchRank(word, q); return rank === null ? [] : [{ word, rank }]; })
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ word }) => ({ word, status: statusOf(word, activeDecks) }));
}

/** Only a word that tomorrow can actually bring gets the mark; anything else returns the same data. */
export function setLearnFirst(data: RoutineData, id: string, on: boolean, now = new Date()): RoutineData {
  const word = data.words.find(w => w.id === id);
  if (!word) return data;
  if (!on) {
    if (!word.learnFirstAt) return data;
    const { learnFirstAt: _removed, ...rest } = word;
    return { ...data, words: data.words.map(w => w.id === id ? rest : w) };
  }
  if (statusOf(word, activeDeckIds(data)) !== 'new') return data;
  return { ...data, words: data.words.map(w => w.id === id ? { ...w, learnFirstAt: now.toISOString() } : w) };
}
