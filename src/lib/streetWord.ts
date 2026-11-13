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
const statusContexts = new WeakMap<RoutineData, { key: string; context: StatusContext }>();

/** Decks that can bring a new card tomorrow, and the cards today already has. */
function statusContext(data: RoutineData, key: string): StatusContext {
  const cached=statusContexts.get(data);
  if(cached?.key===key)return cached.context;
  const context = {
    openDecks: new Set(data.decks.filter(d => d.active && (d.newLimit ?? data.newLimit) > 0).map(d => d.id)),
    todayIds: new Set(getDay(planStudy(data, key), key).plan?.ids ?? []),
  };
  statusContexts.set(data,{key,context});
  return context;
}

function statusOf(word: Word, { openDecks, todayIds }: StatusContext): StreetWordStatus {
  if (word.card.state !== State.New) return 'learned';
  if (word.suspended || word.issue || !openDecks.has(word.deckId)) return 'paused';
  if (todayIds.has(word.id)) return 'today';
  return learnFirstMark(word) ? 'first' : 'new';
}

/** 0 exact, 1 starts with, 2 contains, null no match. */
function matchRank({ targets }: SearchEntry, query: string): number | null {
  if (targets.includes(query)) return 0;
  if (targets.some(t => t.startsWith(query))) return 1;
  return targets.some(t => t.includes(query)) ? 2 : null;
}

const KANJI = /[㐀-鿿々〆]/g;
const kanjiCount = (text: string) => (text.match(KANJI) ?? []).length;
/** Width-normalized text with every hiragana removed, so 売切れ and 売り切れ both become 売切. */
const withoutHiragana = (text: string) => text.normalize('NFKC').toLowerCase().replace(/\s+/g, '').replace(/[ぁ-ゖ]/g, '');

type SearchEntry = { word: Word; targets: string[]; front: string; bare: string; inside: boolean };
// Words are immutable. Weak keys release old deck versions instead of keeping a second corpus forever.
const entries = new WeakMap<Word, SearchEntry>();
function searchEntry(word: Word): SearchEntry {
  const cached = entries.get(word);
  if (cached) return cached;
  const front = normalize(word.front);
  const entry = { word, front, bare: withoutHiragana(word.front), inside: front.length >= 2 && kanjiCount(front) >= 1,
    targets: [word.front, word.fields?.Word_Reading ?? '', ...word.back.split(/[,，、/／]/)].map(normalize).filter(Boolean) };
  entries.set(word, entry);
  return entry;
}

/** Prime a bounded slice between input frames; the UI waits for all slices before searching. */
export function prepareStreetWords(words: Word[], start: number, end: number): void {
  for (let i=start;i<Math.min(end,words.length);i++) searchEntry(words[i]);
}

/** Wider matches are a fallback only; retain longest-first ordering for words inside the input. */
function widerMatches(index: SearchEntry[], query: string): { word: Word; via: StreetWordVia }[] {
  const bare = withoutHiragana(query);
  if (kanjiCount(bare) >= 2) {
    const same = index.filter(entry => entry.bare === bare);
    if (same.length) return same.map(({ word }) => ({ word, via: 'okurigana' as const }));
  }
  return index.filter(entry => entry.inside && query.includes(entry.front))
    .sort((a, b) => b.front.length - a.front.length)
    .map(({ word }) => ({ word, via: 'inside' as const }));
}

export function searchStreetWords(data: RoutineData, query: string, key: string, limit = 20): StreetWordResult[] {
  const q = normalize(query);
  if (!q || !Number.isFinite(limit) || limit <= 0) return [];
  const index = data.words.filter(w => w.active !== false && w.kind !== 'sentence').map(searchEntry);
  const ranked: { word: Word; via?: StreetWordVia }[][] = [[], [], []];
  for (const entry of index) {
    const rank = matchRank(entry, q);
    if (rank !== null) ranked[rank].push({ word: entry.word });
  }
  const found = ranked.flat();
  const shown = (found.length ? found : widerMatches(index, q)).slice(0, Math.floor(limit));
  if (!shown.length) return [];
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
