import { State } from 'ts-fsrs';
import { getDay, learnFirstMark, planStudy, RoutineData, routineDay, Word } from './routineModel';

/** BL-93: a word seen on the street, looked up in the decks the app already has. No AI call. */
export type StreetWordStatus = 'new' | 'first' | 'today' | 'learned' | 'paused';
/** via: set only when the plain search found nothing and the word was found another way (BL-103). */
export type StreetWordVia = 'inside' | 'okurigana';
export type StreetWordResult = { word: Word; status: StreetWordStatus; via?: StreetWordVia };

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

const KANJI = /[㐀-鿿々〆]/g;
const kanjiCount = (text: string) => (text.match(KANJI) ?? []).length;
/** Width-normalized text with every hiragana removed, so 売切れ and 売り切れ both become 売切. */
const withoutHiragana = (text: string) => text.normalize('NFKC').toLowerCase().replace(/\s+/g, '').replace(/[ぁ-ゖ]/g, '');

/** BL-103, only when the plain search found nothing: the same word written without its hiragana (2+ kanji), then deck words written inside the input (2+ letters, with a kanji; longest first). */
function widerMatches(words: Word[], query: string): { word: Word; via: StreetWordVia }[] {
  const bare = withoutHiragana(query);
  if (kanjiCount(bare) >= 2) {
    const same = words.filter(w => withoutHiragana(w.front) === bare);
    if (same.length) return same.map(word => ({ word, via: 'okurigana' as const }));
  }
  const q = normalize(query);
  return words
    .map(word => ({ word, front: normalize(word.front) }))
    .filter(({ front }) => front.length >= 2 && kanjiCount(front) >= 1 && q.includes(front))
    .sort((a, b) => b.front.length - a.front.length)
    .map(({ word }) => ({ word, via: 'inside' as const }));
}

export function searchStreetWords(data: RoutineData, query: string, key: string, limit = 20): StreetWordResult[] {
  const q = normalize(query);
  if (!q) return [];
  const words = data.words.filter(w => w.active !== false && w.kind !== 'sentence');
  const found: { word: Word; via?: StreetWordVia }[] = words
    .flatMap(word => { const rank = matchRank(word, q); return rank === null ? [] : [{ word, rank }]; })
    .sort((a, b) => a.rank - b.rank)
    .map(({ word }) => ({ word }));
  const shown = (found.length ? found : widerMatches(words, query)).slice(0, limit);
  const context = statusContext(data, key);
  return shown.map(({ word, via }) => ({ word, status: statusOf(word, context), ...(via ? { via } : {}) }));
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
