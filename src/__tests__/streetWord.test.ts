import { Rating } from 'ts-fsrs';
import { validatePublishedDeck } from '../lib/japaneseDeck';
import { answerWord, emptyData, flagWord, getDay, mergePublishedDeck, nextStudyWord, pendingWords, planStudy, RoutineData, routineDay } from '../lib/routineModel';
import { prepareStreetWords, searchStreetWords, setLearnFirst } from '../lib/streetWord';

const now = new Date('2026-11-09T09:00:00+09:00');
const today = routineDay(now);
const tomorrow = '2026-11-10';
const deck = (id: string, rows: [string, string, string][]) => validatePublishedDeck({
  schema: 'routine.japanese-deck.v1', id, name: id, revision: 'r1',
  notes: rows.map(([Word, Word_Reading, Word_Meaning], i) => ({ ID: `${id}_${i}`, Word, Word_Reading, Word_Meaning })),
});
const rows: [string, string, string][] = [
  ['改札', 'かいさつ', '개찰'], ['価格', 'かかく', '가격'], ['各駅', 'かくえき', '각 역'],
  ['観客', 'かんきゃく', '관객'], ['切符', 'きっぷ', '표, 승차권'], ['き　つ', 'き　つ', '빈칸 읽기'],
];
const seed = (limit = 2): RoutineData => ({ ...mergePublishedDeck(emptyData(), deck('n3', rows), now), newLimit: limit });
const idOf = (data: RoutineData, front: string) => data.words.find(w => w.front === front)!.id;
const search = (data: RoutineData, q: string) => searchStreetWords(data, q, today);

test('6,000 words keep ranking, bounded rows, and refreshed immutable word edits', () => {
  const base = seed();
  const words = Array.from({length:6000}, (_,i) => ({...base.words[0],id:`large:${i}`,front:`単語${i}`,back:`meaning ${i}`}));
  const data = {...base,words};
  let maxSlice=0;
  for(let offset=0;offset<words.length;offset+=150){
    const sliceStart=performance.now();
    prepareStreetWords(words,offset,offset+150);
    maxSlice=Math.max(maxSlice,performance.now()-sliceStart);
  }
  const started = performance.now();
  expect(searchStreetWords(data,'単語5999',today,5)[0].word.id).toBe('large:5999');
  const cold = performance.now()-started;
  const warmStart = performance.now();
  for (let i=0;i<30;i++) expect(searchStreetWords(data,`meaning ${i}`,today,5).length).toBeLessThanOrEqual(5);
  const warmAverage = (performance.now()-warmStart)/30;
  console.info(`BL-103 synthetic 6000: max-preparation-slice=${maxSlice.toFixed(1)}ms prepared-search=${cold.toFixed(1)}ms warm-average=${warmAverage.toFixed(1)}ms (desktop Jest, not iPhone)`);
  const edited = {...data,words:words.map((w,i)=>i===5999?{...w,front:'編集済',back:'고침'}:w)};
  expect(searchStreetWords(edited,'単語5999',today,5).some(r=>r.word.id==='large:5999')).toBe(false);
  expect(searchStreetWords(edited,'고침',today,5)[0].word.id).toBe('large:5999');
  expect(searchStreetWords(data,'単語',today,0)).toEqual([]);
});

describe('길에서 만난 단어 검색', () => {
  it('finds a word by its kanji, reading or meaning', () => {
    const data = seed();
    expect(search(data, '切符')[0].word.front).toBe('切符');
    expect(search(data, 'きっぷ')[0].word.front).toBe('切符');
    expect(search(data, '승차권')[0].word.front).toBe('切符');
  });
  it('finds a hiragana reading from katakana, half-width katakana or stray spaces', () => {
    const data = seed();
    expect(search(data, 'キップ')[0].word.front).toBe('切符');
    expect(search(data, 'ｷｯﾌﾟ')[0].word.front).toBe('切符');
    expect(search(data, ' き っ ぷ ')[0].word.front).toBe('切符');
  });
  it('reads a stored reading that has full-width spaces in it', () => {
    expect(search(seed(), 'きつ')[0].word.front).toBe('き　つ');
  });
  it('puts an exact match before a partial match', () => {
    const data = mergePublishedDeck(emptyData(), deck('n3', [['各駅停車', 'かくえきていしゃ', '완행'], ['各駅', 'かくえき', '각 역']]), now);
    expect(search(data, '各駅').map(r => r.word.front)).toEqual(['各駅', '各駅停車']);
  });
  it('treats a slash in a meaning as a separator, so that part is an exact match', () => {
    const data = mergePublishedDeck(emptyData(), deck('n3', [['偶然会う', 'ぐうぜんあう', '우연히 만나다'], ['偶然', 'ぐうぜん', '우연 / 우연히']]), now);
    expect(search(data, '우연히').map(r => r.word.front)).toEqual(['偶然', '偶然会う']);
  });
  it('returns nothing for an empty search or a word the decks do not have', () => {
    const data = seed();
    expect(search(data, '   ')).toEqual([]);
    expect(search(data, '新幹線')).toEqual([]);
  });
  it('leaves sentence cards out, so one word is one row', () => {
    const sentenceDeck = validatePublishedDeck({ schema: 'routine.japanese-deck.v1', id: 'n3', name: 'n3', revision: 'r1', notes: [{ ID: 'a', Word: '切符', Word_Reading: 'きっぷ', Word_Meaning: '표', Sentence: '切符を買う', Sentence_Meaning: '표를 사다', Make_Sentence_Card: true }] });
    expect(search(mergePublishedDeck(emptyData(), sentenceDeck, now), '切符')).toHaveLength(1);
  });
  it('says whether a word can still be moved up', () => {
    let data = planStudy(seed(), today);
    const learned = idOf(data, '改札');
    data = answerWord(data, today, learned, Rating.Easy, now, 5);
    data = flagWord(data, idOf(data, '観客'), ['meaning'], '', now, today);
    data = setLearnFirst(data, idOf(data, '切符'), true, now);
    expect(search(data, '改札')[0].status).toBe('learned');
    expect(search(data, '価格')[0].status).toBe('today');
    expect(search(data, '各駅')[0].status).toBe('new');
    expect(search(data, '切符')[0].status).toBe('first');
    expect(search(data, '観客')[0].status).toBe('paused');
  });
  it('marks a word in a deck with no new cards a day as paused', () => {
    const base = seed();
    const none = { ...base, decks: base.decks.map(d => ({ ...d, newLimit: 0 })) };
    expect(search(none, '切符')[0].status).toBe('paused');
    expect(setLearnFirst(none, idOf(none, '切符'), true, now)).toBe(none);
  });
  it('marks a word in a switched-off deck as paused, because tomorrow would not bring it', () => {
    const base = seed();
    const off = { ...base, decks: base.decks.map(d => ({ ...d, active: false })) };
    expect(search(off, '切符')[0].status).toBe('paused');
  });
});

describe('내일 먼저 배우기', () => {
  describe.each([[7], [{}], [true]])('a broken learnFirstAt value %j from an old backup', bad => {
    const withBad = (positions: number[]) => { const base = seed(2); return { ...base, words: base.words.map((w, i) => positions.includes(i) ? { ...w, learnFirstAt: bad as unknown as string } : w) }; };
    const plain = getDay(planStudy(seed(2), tomorrow), tomorrow).plan!.ids;
    it.each([[[0, 1]], [[0]], [[1]], [[4, 5]]])('counts as no mark at positions %j', positions => {
      const planned = planStudy(withBad(positions), tomorrow);
      expect(getDay(planned, tomorrow).plan!.ids).toEqual(plain);
      expect(pendingWords(planned, tomorrow, 'full').map(w => w.id).sort()).toEqual([...plain].sort());
    });
    it('is not shown as already moved up', () => {
      expect(search(withBad([4]), '切符')[0].status).toBe('new');
    });
  });
  it('brings the marked word into tomorrow without raising the new-card count', () => {
    const data = planStudy(setLearnFirst(seed(2), idOf(seed(2), '切符'), true, now), tomorrow);
    const ids = getDay(data, tomorrow).plan!.ids;
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(idOf(data, '切符'));
  });
  it('actually shows the marked word first among new cards, not just somewhere in the list', () => {
    const base = seed(4);
    const late = base.words.findIndex(w => w.front === '切符');
    const words = base.words.map((w, i) => i === late ? { ...w, card: { ...w.card, due: new Date(now.getTime() + 60000).toISOString() } } : w);
    const data = planStudy(setLearnFirst({ ...base, words }, idOf(base, '切符'), true, now), tomorrow);
    expect(nextStudyWord(data, tomorrow, 'full', new Date('2026-11-10T09:00:00+09:00'))!.front).toBe('切符');
  });
  it('leaves a review card where it was among the new cards', () => {
    let data = planStudy(seed(3), today);
    const reviewed = idOf(data, '改札');
    data = answerWord(data, today, reviewed, Rating.Easy, now, 5);
    const before = planStudy(data, '2026-12-30');
    const beforeOrder = pendingWords(before, '2026-12-30', 'full').map(w => w.card.state === 0 ? 'new' : 'review');
    const marked = planStudy(setLearnFirst(data, idOf(data, '切符'), true, now), '2026-12-30');
    expect(pendingWords(marked, '2026-12-30', 'full').map(w => w.card.state === 0 ? 'new' : 'review')).toEqual(beforeOrder);
  });
  it('does not mark a word already in the plan for today', () => {
    const data = planStudy(seed(2), today);
    expect(setLearnFirst(data, idOf(data, '価格'), true, now)).toBe(data);
  });
  it('keeps the order they were marked in', () => {
    let data = seed(2);
    data = setLearnFirst(data, idOf(data, '切符'), true, now);
    data = setLearnFirst(data, idOf(data, '観客'), true, new Date(now.getTime() + 1000));
    expect(getDay(planStudy(data, tomorrow), tomorrow).plan!.ids).toEqual([idOf(data, '切符'), idOf(data, '観客')]);
  });
  it('does not touch a plan that was already made today', () => {
    const planned = planStudy(seed(2), today);
    const before = getDay(planned, today).plan!.ids;
    const data = planStudy(setLearnFirst(planned, idOf(planned, '切符'), true, now), today);
    expect(getDay(data, today).plan!.ids).toEqual(before);
  });
  it('takes the mark back', () => {
    const base = seed(2);
    const id = idOf(base, '切符');
    const data = setLearnFirst(setLearnFirst(base, id, true, now), id, false, now);
    expect(data.words.find(w => w.id === id)!.learnFirstAt).toBeUndefined();
    expect(getDay(planStudy(data, tomorrow), tomorrow).plan!.ids).not.toContain(id);
  });
  it('refuses a word already learned, leaving the data as it was', () => {
    let data = planStudy(seed(2), today);
    data = answerWord(data, today, idOf(data, '改札'), Rating.Easy, now, 5);
    expect(setLearnFirst(data, idOf(data, '改札'), true, now)).toBe(data);
  });
  it('keeps the mark when a new revision of the deck arrives', () => {
    const base = seed(2);
    const id = idOf(base, '切符');
    const merged = mergePublishedDeck(setLearnFirst(base, id, true, now), { ...deck('n3', rows), revision: 'r2' }, now);
    expect(merged.words.find(w => w.id === id)!.learnFirstAt).toBe(now.toISOString());
  });
});

describe('a mark made before the plan for today is saved', () => {
  const marked = () => { const base = seed(2); return setLearnFirst(base, idOf(base, '切符'), true, now); };
  it('stays a mark for tomorrow, and can still be taken back', () => {
    expect(search(marked(), '切符')[0].status).toBe('first');
  });
  it('does not pull the word into today', () => {
    const data = marked();
    expect(getDay(planStudy(data, today), today).plan!.ids).not.toContain(idOf(data, '切符'));
  });
  it('leads the next day', () => {
    const data = marked();
    expect(getDay(planStudy(data, tomorrow), tomorrow).plan!.ids[0]).toBe(idOf(data, '切符'));
  });
  it('counts a mark made before 4am as the routine day it was made in', () => {
    const base = seed(2), lateNight = new Date('2026-11-10T02:00:00+09:00');
    const data = setLearnFirst(base, idOf(base, '切符'), true, lateNight, today);
    expect(getDay(planStudy(data, today), today).plan!.ids).not.toContain(idOf(data, '切符'));
    expect(getDay(planStudy(data, tomorrow), tomorrow).plan!.ids[0]).toBe(idOf(data, '切符'));
  });
});

describe('길에서 만난 단어 검색 넓히기 (BL-103)', () => {
  const wide = (words: [string, string, string][]) => mergePublishedDeck(emptyData(), deck('n3', words), now);
  const fronts = (data: RoutineData, q: string) => search(data, q).map(r => r.word.front);

  it('when nothing matches, finds a deck word written inside a compound', () => {
    const data = wide([['禁止', 'きんし', '금지'], ['改札', 'かいさつ', '개찰']]);
    expect(fronts(data, '駐車禁止')).toEqual(['禁止']);
    expect(search(data, '駐車禁止')[0].via).toBe('inside');
  });
  it('puts the longest deck word found inside the input first', () => {
    const data = wide([['禁止', 'きんし', '금지'], ['駐車', 'ちゅうしゃ', '주차'], ['駐車禁', 'ちゅうしゃきん', '가짜']]);
    expect(fronts(data, '駐車禁止区域')).toEqual(['駐車禁', '禁止', '駐車']);
  });
  it('ignores a one-letter deck word or one with no kanji inside the input', () => {
    const data = wide([['禁', 'きん', '금'], ['ない', 'ない', '없다'], ['止める', 'とめる', '멈추다']]);
    expect(fronts(data, '立入禁止ない')).toEqual([]);
  });
  it('when nothing matches, finds the same word written without its hiragana ending', () => {
    const data = wide([['売り切れ', 'うりきれ', '매진'], ['売る', 'うる', '팔다']]);
    expect(fronts(data, '売切れ')).toEqual(['売り切れ']);
    expect(search(data, '売切れ')[0].via).toBe('okurigana');
    expect(fronts(data, '売切')).toEqual(['売り切れ']);
  });
  it('does the hiragana-less comparison only with two or more kanji', () => {
    const data = wide([['見る', 'みる', '보다'], ['見送り', 'みおくり', '배웅']]);
    expect(fronts(data, '見')).toEqual(['見る', '見送り']);
    expect(fronts(data, '見り')).toEqual([]);
  });
  it('never widens a search that already has a result', () => {
    const data = wide([['禁止', 'きんし', '금지'], ['駐車禁止区域', 'ちゅうしゃきんしくいき', '주차 금지 구역']]);
    const results = search(data, '駐車禁止');
    expect(results.map(r => r.word.front)).toEqual(['駐車禁止区域']);
    expect(results[0].via).toBeUndefined();
  });
  it('shows the same status as a normal result, and sentence cards stay out', () => {
    const data = planStudy({ ...wide([['禁止', 'きんし', '금지']]), newLimit: 1 }, today);
    expect(search(data, '駐車禁止')[0].status).toBe('today');
  });
});
