jest.mock('../lib/supabase', () => ({ supabase: {} }));
import { Rating } from 'ts-fsrs';
import { applyNeededPace, deckPace, heavyLine, paceLine, paceLines, setDeckFinishBy } from '../lib/deckFinish';
import { addDeck, answerWord, emptyData, getDay, mergePublishedDeck, planStudy, type RoutineData } from '../lib/routineModel';
import { openSavedData } from '../lib/safeLoad';

const TODAY = '2026-11-08';
const deckOf = (n: number): RoutineData => addDeck(emptyData(), 'N2', Array.from({ length: n }, (_, i) => ({ front: `w${i}`, back: '뜻' })), 'n2');
const id = (data: RoutineData) => data.decks[0].id;

test('a deck without a date shows nothing and works as before', () => {
  const data = deckOf(50);
  expect(deckPace(data, id(data), TODAY)).toBeNull();
});

test('ahead, behind and the number that makes the date', () => {
  let data = deckOf(300);
  // 30 days including today: 300 / 30 = 10 a day.
  data = setDeckFinishBy(data, id(data), '2026-12-07', TODAY);
  const onTime = deckPace(data, id(data), TODAY)!;
  expect(onTime).toMatchObject({ remaining: 300, daysLeft: 30, perDay: 10, needed: 10, projectedEnd: '2026-12-07', slack: 0, heavy: false });
  expect(paceLine(onTime)).toBe('하루 10장이면 12월 7일에 끝나요 · 12월 7일보다 0일 여유');

  data = setDeckFinishBy(data, id(data), '2026-11-27', TODAY); // 20 days
  const behind = deckPace(data, id(data), TODAY)!;
  expect(behind).toMatchObject({ needed: 15, slack: -10 });
  expect(paceLines(behind)).toEqual({ main: '하루 10장이면 12월 7일에 끝나요', detail: '11월 27일보다 10일 늦어요', late: true });
  expect(paceLines(onTime).late).toBe(false);
  expect(heavyLine(behind)).toBeNull();
});

test('the lead presses the button: the daily number changes from the next plan, today stays', () => {
  let data = planStudy(setDeckFinishBy(deckOf(300), 'n2', '2026-11-27', TODAY), TODAY);
  const planned = getDay(data, TODAY).plan!.ids.length;
  data = applyNeededPace(data, id(data), deckPace(data, id(data), TODAY)!.needed);
  expect(data.decks[0].newLimit).toBe(15);
  expect(planStudy(data, TODAY)).toBe(data);
  expect(getDay(data, TODAY).plan!.ids).toHaveLength(planned);
  expect(getDay(planStudy(data, '2026-11-09'), '2026-11-09').plan!.ids.length).toBeGreaterThanOrEqual(15);
});

test('too many a day warns; hidden and flagged cards do not count; seen cards leave the count', () => {
  let data = setDeckFinishBy(deckOf(400), 'n2', '2026-11-17', TODAY); // 10 days → 40 a day
  expect(heavyLine(deckPace(data, id(data), TODAY)!)).toBe('하루 40장은 많아요. 며칠 뒤부터 복습이 크게 늘어요. 날짜를 늦추는 것도 생각해 보세요.');
  data = setDeckFinishBy(data, id(data), TODAY, TODAY); // 1 day → 400
  expect(deckPace(data, id(data), TODAY)).toMatchObject({ needed: 100, unreachable: true });
  data = { ...data, words: data.words.map((w, i) => i === 0 ? { ...w, suspended: true } : i === 1 ? { ...w, issue: { categories: [], note: '', updatedAt: '' } } : w) };
  data = planStudy(data, TODAY);
  data = answerWord(data, TODAY, data.words[2].id, Rating.Good, new Date(2026, 10, 8, 9), 1);
  expect(deckPace(data, id(data), TODAY)!.remaining).toBe(397);
});

test('done, past and paused', () => {
  let data = setDeckFinishBy(deckOf(1), 'n2', '2026-12-01', TODAY);
  data = { ...data, words: data.words.map(w => ({ ...w, suspended: true })) };
  expect(paceLine(deckPace(data, id(data), TODAY)!)).toBe('새 카드를 다 봤어요 · 이제 복습만 남았어요');
  data = setDeckFinishBy(deckOf(5), 'n2', '2026-11-10', TODAY);
  expect(paceLine(deckPace(data, id(data), '2026-11-11')!)).toBe('새 카드가 5장 남았어요 · 끝낼 날짜(11월 10일)가 지났어요');
  data = { ...data, decks: data.decks.map(d => ({ ...d, active: false })) };
  expect(paceLine(deckPace(data, id(data), TODAY)!)).toBe('새 카드가 5장 남았어요 · 쉬는 중이라 끝나는 날을 셀 수 없어요');
});

test('only a real date from today on is kept; clearing removes the field', () => {
  const data = deckOf(5);
  expect(() => setDeckFinishBy(data, 'n2', '2026-02-30', TODAY)).toThrow();
  expect(() => setDeckFinishBy(data, 'n2', '2026-11-07', TODAY)).toThrow();
  expect(() => setDeckFinishBy(data, 'n2', '12/1', TODAY)).toThrow();
  const set = setDeckFinishBy(data, 'n2', ' 2026-12-01 ', TODAY);
  expect(set.decks[0].finishBy).toBe('2026-12-01');
  expect('finishBy' in setDeckFinishBy(set, 'n2', '', TODAY).decks[0]).toBe(false);
});

test('the date survives a deck content update, safe load and a backup round trip', () => {
  let data = setDeckFinishBy(mergePublishedDeck(emptyData(), { schema: 'routine.japanese-deck.v1', id: 'x', name: 'X', revision: 'r1', notes: [{ ID: 'a', Word: '一', Word_Reading: 'いち', Word_Meaning: '하나' } as any] }), 'pc:x', '2026-12-01', TODAY);
  data = mergePublishedDeck(data, { schema: 'routine.japanese-deck.v1', id: 'x', name: 'X', revision: 'r2', notes: [{ ID: 'a', Word: '一', Word_Reading: 'いち', Word_Meaning: '하나, 일' } as any] });
  expect(data.decks[0]).toMatchObject({ revision: 'r2', finishBy: '2026-12-01' });
  const reopened = openSavedData(JSON.parse(JSON.stringify(data)), new Date(2026, 10, 8, 9));
  expect(reopened.decks[0].finishBy).toBe('2026-12-01');
});

// Ada: a finish date that is not a date in a backup must not break the deck settings screen.
test('broken finish dates are dropped on load and the deck stays', () => {
  const bad: unknown[] = [20261231, { y: 2026 }, 'x'.repeat(5000), '2026-13-40', '2026-02-30', null, true];
  for (const value of bad) {
    const data = deckOf(3);
    const raw = JSON.parse(JSON.stringify({ ...data, decks: data.decks.map(d => ({ ...d, finishBy: value })) }));
    const opened = openSavedData(raw, new Date(2026, 10, 8, 9));
    expect([String(value).slice(0, 20), 'finishBy' in opened.decks[0]]).toEqual([String(value).slice(0, 20), false]);
    expect(opened.decks).toHaveLength(1);
    expect(opened.words).toHaveLength(3);
    expect(deckPace(raw, id(raw), TODAY)).toBeNull();
  }
  const good = setDeckFinishBy(deckOf(3), 'n2', '2026-12-31', TODAY);
  expect(openSavedData(JSON.parse(JSON.stringify(good)), new Date(2026, 10, 8, 9)).decks[0].finishBy).toBe('2026-12-31');
});
