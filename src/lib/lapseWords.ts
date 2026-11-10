import type {RoutineData, Word} from './routineModel';

// Cards the review engine has marked forgotten this many times (FSRS `lapses`) are collected in one list.
// Team-lead decision 2026-11-07: three or more.
export const LAPSE_MIN = 3;
export const WORD_MEMO_LIMIT = 200;

export type WordMemo = {text: string; updatedAt: string; image?: string};

// BL-99: ids of the 12 line pictures a card can carry on its back (art lives in memoryPictures.ts).
export const MEMORY_PICTURE_IDS = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p09', 'p10', 'p11', 'p12'] as const;
export type MemoryPictureId = (typeof MEMORY_PICTURE_IDS)[number];
export const wordMemoImage = (word: Word): MemoryPictureId | '' => {
  const id = word.memo?.image;
  return (MEMORY_PICTURE_IDS as readonly string[]).includes(id as string) ? (id as MemoryPictureId) : '';
};

export const lapseCount = (word: Word): number => {
  const value = Number(word.card?.lapses);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
};

// Only cards that are still part of an existing deck; hidden or reported cards stay listed so nothing silently disappears.
export function lapseWords(data: RoutineData, min = LAPSE_MIN): Word[] {
  const decks = new Set(data.decks.map(deck => deck.id));
  return data.words
    .filter(word => word.active !== false && decks.has(word.deckId) && lapseCount(word) >= min)
    .sort((a, b) => lapseCount(b) - lapseCount(a) || a.front.localeCompare(b.front, 'ja'));
}

export const wordMemoText = (word: Word): string => (typeof word.memo?.text === 'string' ? word.memo.text : '');

// Empty text removes the memo unless a picture is attached. Returns the same object when nothing changes so the save chain can skip it.
export function setWordMemo(data: RoutineData, id: string, text: string, now = new Date()): RoutineData {
  const clean = text.replace(/\r\n?/g, '\n').trim().slice(0, WORD_MEMO_LIMIT);
  const word = data.words.find(item => item.id === id);
  if (!word || wordMemoText(word) === clean) return data;
  return writeMemo(data, id, clean, wordMemoImage(word), now);
}

// Pass '' to remove the picture. Unknown ids are ignored. The text and the review schedule are never touched.
export function setWordMemoImage(data: RoutineData, id: string, image: string, now = new Date()): RoutineData {
  const word = data.words.find(item => item.id === id);
  if (!word || wordMemoImage(word) === image) return data;
  if (image && !(MEMORY_PICTURE_IDS as readonly string[]).includes(image)) return data;
  return writeMemo(data, id, wordMemoText(word), image as MemoryPictureId | '', now);
}

function writeMemo(data: RoutineData, id: string, text: string, image: MemoryPictureId | '', now: Date): RoutineData {
  return {
    ...data,
    words: data.words.map(item => {
      if (item.id !== id) return item;
      if (!text && !image) {
        const {memo: _removed, ...rest} = item;
        return rest;
      }
      return {...item, memo: {text, updatedAt: now.toISOString(), ...(image ? {image} : {})}};
    }),
  };
}
