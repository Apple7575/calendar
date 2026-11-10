import { albumNav, albumSceneCount, albumSceneSentence, albumView, recordAlbumScene, weekStart } from '../lib/friendAlbum';
import { openSavedData } from '../lib/safeLoad';
import { emptyData, RoutineData } from '../lib/routineModel';

const MON = '2026-11-02';
const bear = { friend: 'C01', action: 'A25', place: 'morning' } as const;
const cat = { friend: 'C04', action: 'A30', place: 'evening' } as const;
const record = (data: RoutineData, scene: Parameters<typeof recordAlbumScene>[1], day: string) => recordAlbumScene(data, scene, day);
const withRaw = (album: unknown) => ({ ...emptyData(), album } as unknown as RoutineData);

describe('weekStart', () => {
  it('is the Monday of the week, with Sunday closing it', () => {
    expect(weekStart('2026-11-02')).toBe(MON);
    expect(weekStart('2026-11-08')).toBe(MON);
    expect(weekStart('2026-11-09')).toBe('2026-11-09');
  });
});

describe('recording a scene', () => {
  it('keeps scenes in the order they were first met', () => {
    const data = record(record(emptyData(), cat, '2026-11-03'), bear, '2026-11-04');
    expect(albumView(data, MON).scenes.map(s => s.friend)).toEqual(['C04', 'C01']);
  });
  it('adds a new day without repeating it', () => {
    let data = record(emptyData(), bear, '2026-11-03');
    data = record(data, bear, '2026-11-04');
    data = record(data, bear, '2026-11-04');
    expect(albumView(data, MON).scenes[0].days).toEqual(['2026-11-03', '2026-11-04']);
  });
  it('returns the same data for a scene already seen that day, so nothing is saved', () => {
    const data = record(emptyData(), bear, '2026-11-03');
    expect(record(data, bear, '2026-11-03')).toBe(data);
  });
  it('keeps the place where it was first met', () => {
    let data = record(emptyData(), bear, '2026-11-03');
    data = record(data, { ...bear, place: 'words' }, '2026-11-04');
    expect(albumView(data, MON).scenes[0].place).toBe('morning');
  });
  it('drops weeks older than eight weeks back when saving', () => {
    let data = record(emptyData(), bear, '2026-09-07');
    data = record(data, bear, '2026-09-14');
    data = record(data, cat, '2026-11-09');
    expect(Object.keys(data.album!).sort()).toEqual(['2026-09-14', '2026-11-09']);
  });
  it('leaves money and day records alone', () => {
    const base = { ...emptyData(), newLimit: 7 };
    const data = record(base, bear, '2026-11-03');
    expect({ ...data, album: undefined }).toEqual({ ...base, album: undefined });
  });
});

describe('reading a saved album', () => {
  it('is empty when nothing is saved', () => {
    expect(albumView(emptyData(), MON)).toMatchObject({ scenes: [], firstCount: 0 });
  });
  it.each([
    ['not an object', 7],
    ['scenes not a list', { [MON]: { scenes: 'x' } }],
    ['a week key that is not a date', { hello: { scenes: [{ friend: 'C01', action: 'A25', place: 'morning', days: [MON] }] } }],
  ])('survives %s', (_name, album) => {
    expect(albumView(withRaw(album), MON).scenes).toEqual([]);
  });
  it('skips only the broken rows', () => {
    const good = { friend: 'C01', action: 'A25', place: 'morning', days: [MON] };
    const album = { [MON]: { scenes: [7, { ...good, friend: 'C99' }, { ...good, action: 'A99' }, { ...good, action: 'A27', days: 'x' }, { ...good, action: 'A28', days: [] }, { ...good, action: 'A24', place: 'mars' }, good] } };
    expect(albumView(withRaw(album), MON).scenes.map(s => s.action)).toEqual(['A25']);
  });
  it('still records over a broken week', () => {
    const data = record(withRaw({ [MON]: { scenes: 'x' } }), bear, '2026-11-03');
    expect(albumView(data, MON).scenes).toHaveLength(1);
  });
  it('does not block opening the saved record or set anything aside when the album is broken', () => {
    const opened = openSavedData({ ...withRaw({ [MON]: { scenes: 'x' }, hello: 3 }), newLimit: 9 });
    expect(opened.newLimit).toBe(9);
    expect(opened.setAside ?? []).toEqual([]);
  });
});

describe('the first badge', () => {
  const weeks = record(record(emptyData(), bear, '2026-10-27'), bear, '2026-11-03');
  it('is hidden in the first recorded week, where everything would be first', () => {
    const view = albumView(weeks, '2026-10-26');
    expect(view.scenes[0].first).toBe(false);
    expect(view.firstCount).toBe(0);
  });
  it('is off for a scene met in an earlier week', () => {
    expect(albumView(weeks, MON).scenes[0].first).toBe(false);
  });
  it('is on for a scene new this week, and counted', () => {
    const view = albumView(record(weeks, cat, '2026-11-04'), MON);
    expect(view.scenes.map(s => s.first)).toEqual([false, true]);
    expect(view.firstCount).toBe(1);
  });
});

describe('words on the page', () => {
  const sceneOn = (days: number) => albumView(Array.from({ length: days }, (_, i) => `2026-11-0${i + 2}`).reduce((d, day) => record(d, bear, day), emptyData()), MON).scenes[0];
  it('names the action from the clip list', () => {
    expect(sceneOn(1).name).toBe('점프 축하');
  });
  it('counts days and place, saying every day for all seven', () => {
    expect(albumSceneCount(sceneOn(6))).toBe('6일 · 아침 루틴');
    expect(albumSceneCount(sceneOn(7))).toBe('매일 · 아침 루틴');
  });
  it('writes the sheet sentence with the weekdays', () => {
    expect(albumSceneSentence(sceneOn(2))).toEqual({ line: '아침 루틴에서 2일 만났어요', days: '월 · 화' });
  });
});

describe('moving between weeks', () => {
  const thisWeek = '2026-11-09';
  it('stops at this week going forward', () => {
    expect(albumNav(thisWeek, thisWeek)).toEqual({ prev: '2026-11-02', next: null });
  });
  it('stops eight weeks back', () => {
    expect(albumNav('2026-09-14', thisWeek)).toEqual({ prev: null, next: '2026-09-21' });
  });
});

describe('album headings', () => {
  const { albumCardLine, albumSummary, albumWeekLabel, isAlbumSunday } = require('../lib/friendAlbum');
  it('writes one month once, and both months across a change', () => {
    expect(albumWeekLabel('2026-11-02', '2026-11-09')).toBe('11월 2일 – 8일');
    expect(albumWeekLabel('2026-10-26', '2026-11-09')).toBe('10월 26일 – 11월 1일');
  });
  it('marks this week', () => {
    expect(albumWeekLabel('2026-11-09', '2026-11-09')).toBe('11월 9일 – 15일 · 이번 주');
  });
  it('leaves out the first count when it is zero', () => {
    expect(albumSummary({ week: '2026-11-09', scenes: [1, 2], firstCount: 1 }, '2026-11-09')).toBe('이번 주에 만난 장면 2개 · 처음 만난 장면 1개');
    expect(albumSummary({ week: '2026-11-09', scenes: [1, 2], firstCount: 0 }, '2026-11-09')).toBe('이번 주에 만난 장면 2개');
    expect(albumCardLine({ scenes: [1, 2], firstCount: 1 })).toBe('만난 장면 2개 · 처음 1개');
    expect(albumCardLine({ scenes: [1, 2], firstCount: 0 })).toBe('만난 장면 2개');
  });
  it('names the week on screen in the summary, not always this week', () => {
    const v = { scenes: Array(9).fill(1), firstCount: 0 };
    expect(albumSummary({ ...v, week: '2026-11-02' }, '2026-11-09')).toBe('지난주에 만난 장면 9개');
    expect(albumSummary({ ...v, week: '2026-10-26' }, '2026-11-09')).toBe('이 주에 만난 장면 9개');
    expect(albumSummary({ ...v, week: '2026-10-26', firstCount: 2 }, '2026-11-09')).toBe('이 주에 만난 장면 9개 · 처음 만난 장면 2개');
    expect(albumSummary({ ...v, week: '2026-11-09' }, '2026-11-09')).toBe('이번 주에 만난 장면 9개');
  });
  it('knows Sunday', () => {
    expect(isAlbumSunday('2026-11-08')).toBe(true);
    expect(isAlbumSunday('2026-11-09')).toBe(false);
  });
});

describe('names inherited from Object are not actions', () => {
  it.each([['constructor'], ['toString'], ['hasOwnProperty'], ['__proto__']])('skips a saved row with action %s', action => {
    const album = { [MON]: { scenes: [{ friend: 'C01', action, place: 'morning', days: [MON] }] } };
    expect(albumView(withRaw(album), MON).scenes).toEqual([]);
  });
  it('does not record one either', () => {
    const data = emptyData();
    expect(record(data, { friend: 'C01', action: 'constructor', place: 'morning' }, MON)).toBe(data);
  });
});
