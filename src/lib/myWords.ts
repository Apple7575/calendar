import { createEmptyCard } from 'ts-fsrs';
import { additionalCandidates, dayEnd, encodeCard, RoutineData, startAdditionalStudy } from './routineModel';
import { MY_DECK_ID, MY_DECK_NAME } from './myWordsId';

/**
 * BL-91 stage 1: save a word and its meaning as the user's own card, in a separate deck.
 * Study only: the deck is left out of the daily plan (and so its new-card count) and earns no word reward.
 */
export function addMyWord(data: RoutineData, front: string, back: string, now = new Date()): RoutineData {
  const f = front.trim(), b = back.trim();
  if (!f || !b) throw new Error('단어와 뜻을 둘 다 적어 주세요.');
  if (f.length > 100 || b.length > 300) throw new Error('단어는 100자, 뜻은 300자까지 적을 수 있어요.');
  if (data.words.some(w => w.deckId === MY_DECK_ID && w.active !== false && w.front === f)) throw new Error('이미 추가한 단어예요.');
  const deck = data.decks.find(d => d.id === MY_DECK_ID);
  const id = `${MY_DECK_ID}:${now.getTime().toString(36)}${data.words.length.toString(36)}`;
  return { ...data,
    decks: deck ? data.decks : [...data.decks, { id: MY_DECK_ID, name: MY_DECK_NAME, active: true }],
    words: [...data.words, { id, deckId: MY_DECK_ID, front: f, back: b, card: encodeCard(createEmptyCard(now)) }] };
}

/**
 * BL-91 stage 2: study my own deck right away. New words first; once none are left, words due for review.
 * Uses the per-deck extra batch, so the daily plan, its new-card count and every reward stay untouched.
 */
export function startMyWordsStudy(data: RoutineData, key: string, now = new Date(), count = 20): RoutineData {
  if (!data.words.some(w => w.deckId === MY_DECK_ID && w.active !== false)) throw new Error('먼저 내 단어를 하나 이상 적어 주세요.');
  if (additionalCandidates(data, key, 'new', MY_DECK_ID).length) return startAdditionalStudy(data, key, 'new', count, now, MY_DECK_ID);
  // Review candidates come sorted by due date, so taking as many as are due keeps later-scheduled words out.
  const end = dayEnd(key), due = additionalCandidates(data, key, 'review', MY_DECK_ID).filter(w => new Date(w.card.due) < end).length;
  if (!due) throw new Error('오늘 복습할 내 단어가 아직 없어요.');
  return startAdditionalStudy(data, key, 'review', Math.min(count, due), now, MY_DECK_ID);
}
