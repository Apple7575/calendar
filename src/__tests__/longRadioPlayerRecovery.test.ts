// Task R (대표님 11/15): 문장 사이 몇 초~십몇 초 멈춤, 가끔 '다음 문장'을 눌러야 넘어감.
// 다음 문장 미리 준비, 끝 이벤트 없이 위치로 넘김, 불러오기 정체 회복, 미리 준비한 소리 정리, 기록.
const mockSounds: any[] = [];
let mockHold: ((source: unknown) => Promise<void> | undefined) | null = null;
jest.mock('expo-av', () => ({
  Audio: {
    PitchCorrectionQuality: {High: 'spectral'},
    setAudioModeAsync: jest.fn(async () => {}),
    Sound: {createAsync: jest.fn(async (source: unknown, status: any) => {
      const wait = mockHold?.(source);
      const sound: any = {source, status: {...status}, listener: null as any, playAsync: jest.fn(async () => {}), pauseAsync: jest.fn(async () => {}), setRateAsync: jest.fn(async () => {}), unloadAsync: jest.fn(async () => {}),
        setOnPlaybackStatusUpdate: jest.fn((fn: any) => { sound.listener = fn; })};
      mockSounds.push(sound);
      if (wait) await wait;
      return {sound};
    })},
  },
}));
import {setNoiseKeepsAudioAlive} from '../lib/focusNoise';
import {KEEP_RETRY_MS, LONG_GAP_MS, STALL_MS, longRadioLog, longRadioState, pauseLongRadio, seekLongRadio, setLongRate, startLongRadio, stopLongRadio, subscribeLongRadio, type LongResolver} from '../lib/longRadioPlayer';

const sentences = ['a', 'b', 'c'].map(id => ({id, ja: id}));
const files: LongResolver = s => ({source: `file-${s.id}` as any});
const clips = () => mockSounds.filter(s => s.source !== 'keepalive');
const of = (id: string) => clips().filter(s => s.source === `file-${id}`);
const played = () => clips().filter(s => s.playAsync.mock.calls.length > 0).map(s => s.source);
const tick = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const moving = (s: any, positionMillis: number, durationMillis = 3000, extra: any = {}) => s.listener({isLoaded: true, isPlaying: true, isBuffering: false, shouldPlay: true, positionMillis, durationMillis, ...extra});
const deferred = () => { let open!: () => void; const promise = new Promise<void>(r => { open = r; }); return {promise, open}; };

beforeEach(() => { mockSounds.length = 0; mockHold = null; jest.clearAllMocks(); jest.useFakeTimers(); });
afterEach(async () => { mockHold = null; await stopLongRadio(); setNoiseKeepsAudioAlive(false); await tick(10); jest.useRealTimers(); });

test('while a sentence plays, the next one is loaded (paused, current speed) and starts right at the end without the gap', async () => {
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  const a = of('a')[0];
  moving(a, 400); await tick(0);
  expect(of('b')).toHaveLength(1);
  const b = of('b')[0];
  expect(b.status).toMatchObject({shouldPlay: false, rate: 1, shouldCorrectPitch: true});
  expect(b.playAsync).not.toHaveBeenCalled();
  a.listener({isLoaded: true, didJustFinish: true}); await tick(0);
  expect(b.playAsync).toHaveBeenCalledTimes(1);
  expect(longRadioState()).toMatchObject({status: 'playing', index: 1});
  expect(of('b')).toHaveLength(1);
  expect(a.unloadAsync).toHaveBeenCalled();
  await tick(LONG_GAP_MS + 50);
  expect(of('b')).toHaveLength(1);
});

test('position at the very end without a finish event moves on, and a late finish event does not skip twice', async () => {
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  const a = of('a')[0];
  moving(a, 1000); await tick(0);
  moving(a, 2850);
  const late = a.listener; // a finish event already on its way from native when we moved on
  await tick(2500);
  expect(longRadioState().index).toBe(1);
  expect(played()).toEqual(['file-a', 'file-b']);
  late({isLoaded: true, didJustFinish: true}); await tick(LONG_GAP_MS + 50);
  expect(longRadioState().index).toBe(1);
  expect(played()).toEqual(['file-a', 'file-b']);
  // stopped at the end (isPlaying false) but no finish event: moves on at once
  const b = of('b')[0];
  b.listener({isLoaded: true, isPlaying: false, isBuffering: false, shouldPlay: true, positionMillis: 2950, durationMillis: 3000}); await tick(LONG_GAP_MS + 10);
  expect(longRadioState().index).toBe(2);
  expect(played()).toEqual(['file-a', 'file-b', 'file-c']);
});

test('a load stuck over 3s is tried once more, then the sentence is skipped; late loads are unloaded, never played', async () => {
  const holds: Record<string, ReturnType<typeof deferred>[]> = {};
  mockHold = src => { if (src !== 'file-b') return undefined; const d = deferred(); (holds.b ??= []).push(d); return d.promise; };
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  const a = of('a')[0];
  a.listener({isLoaded: true, didJustFinish: true}); await tick(LONG_GAP_MS + 10);
  expect(of('b')).toHaveLength(1);
  await tick(3500);
  expect(of('b')).toHaveLength(2);
  expect(longRadioState()).toMatchObject({status: 'playing', index: 1});
  await tick(3500);
  expect(longRadioState()).toMatchObject({status: 'playing', index: 2});
  expect(played()).toEqual(['file-a', 'file-c']);
  holds.b.forEach(d => d.open()); await tick(0);
  for (const b of of('b')) { expect(b.playAsync).not.toHaveBeenCalled(); expect(b.unloadAsync).toHaveBeenCalled(); }
  expect(longRadioLog().some(line => line.includes('dog-retry'))).toBe(true);
  expect(longRadioLog().some(line => line.includes('dog-skip'))).toBe(true);
});

test('a retry that works plays the same sentence', async () => {
  let first = true;
  mockHold = src => { if (src !== 'file-b' || !first) return undefined; first = false; return new Promise<void>(() => {}); };
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  of('a')[0].listener({isLoaded: true, didJustFinish: true}); await tick(LONG_GAP_MS + 10);
  await tick(3500);
  expect(longRadioState()).toMatchObject({status: 'playing', index: 1});
  expect(played()).toEqual(['file-a', 'file-b']);
});

test('buffering holds the stall watch for at most 4 seconds', async () => {
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  const a = of('a')[0];
  moving(a, 500); await tick(0);
  for (let t = 0; t < 4000 + STALL_MS + 2000; t += 500) { a.listener({isLoaded: true, isPlaying: false, isBuffering: true, shouldPlay: true, positionMillis: 500, durationMillis: 3000}); await tick(500); }
  expect(longRadioState()).toMatchObject({status: 'paused', stalled: true});
});

test('the preloaded next sound is unloaded on seek, speed change, pause and stop; a new one uses the new speed', async () => {
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  moving(of('a')[0], 400); await tick(0);
  const b1 = of('b')[0];
  await setLongRate(1.5);
  expect(b1.unloadAsync).toHaveBeenCalled();
  moving(of('a')[0], 800); await tick(0);
  const b2 = of('b')[1];
  expect(b2.status).toMatchObject({rate: 1.5});
  await seekLongRadio(1);
  expect(b2.unloadAsync).toHaveBeenCalled();
  expect(b2.playAsync).not.toHaveBeenCalled();
  const b3 = of('b')[2];
  moving(b3, 400); await tick(0);
  const c1 = of('c')[0];
  expect(c1.status).toMatchObject({rate: 1.5, shouldPlay: false});
  await pauseLongRadio();
  expect(c1.unloadAsync).toHaveBeenCalled();
  await setLongRate(1);
});

test('a preload still loading when stopped is unloaded when it arrives', async () => {
  const hold = deferred();
  mockHold = src => (src === 'file-b' ? hold.promise : undefined);
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  moving(of('a')[0], 400); await tick(0);
  await stopLongRadio();
  hold.open(); await tick(0);
  expect(of('b')[0].unloadAsync).toHaveBeenCalled();
  expect(of('b')[0].playAsync).not.toHaveBeenCalled();
});

test('next during a pending load cancels it at once and plays the next sentence', async () => {
  const hold = deferred();
  mockHold = src => (src === 'file-b' ? hold.promise : undefined);
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  of('a')[0].listener({isLoaded: true, didJustFinish: true}); await tick(LONG_GAP_MS + 10);
  expect(longRadioState()).toMatchObject({index: 1, loading: true});
  await seekLongRadio(2);
  expect(longRadioState()).toMatchObject({status: 'playing', index: 2});
  expect(played()).toEqual(['file-a', 'file-c']);
  hold.open(); await tick(0);
  expect(of('b')[0].unloadAsync).toHaveBeenCalled();
  expect(of('b')[0].playAsync).not.toHaveBeenCalled();
  expect(longRadioState().index).toBe(2);
});

test('when the silent loop failed, the next sentence first tries to start it again', async () => {
  const mod = require('expo-av').Audio.Sound.createAsync as jest.Mock;
  mod.mockImplementationOnce(async () => { throw new Error('no loop'); });
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  expect(longRadioState().keepFailed).toBe(true);
  of('a')[0].listener({isLoaded: true, didJustFinish: true}); await tick(LONG_GAP_MS + 10);
  const keep = mockSounds.filter(s => s.source === 'keepalive');
  expect(keep).toHaveLength(1);
  expect(keep[0].playAsync).toHaveBeenCalled();
  expect(longRadioState()).toMatchObject({keepFailed: false, index: 1});
  expect(played()).toEqual(['file-a', 'file-b']);
});

test('the transition log keeps the last 200 lines with times', async () => {
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  moving(of('a')[0], 400); await tick(0);
  of('a')[0].listener({isLoaded: true, didJustFinish: true}); await tick(0);
  const log = longRadioLog();
  expect(log.some(l => /\d\d:\d\d:\d\d\.\d{3}/.test(l) && l.includes('end'))).toBe(true);
  expect(log.some(l => l.includes('prep-ready'))).toBe(true);
  expect(log.some(l => l.includes('play'))).toBe(true);
  for (let i = 0; i < 150; i++) { await seekLongRadio(i % 3); }
  expect(longRadioLog().length).toBeLessThanOrEqual(200);
});

/** Log lines since the latest start (the log is shared across tests). */
const sinceStart = () => { const log = longRadioLog(); const i = log.map(l => / start /.test(l)).lastIndexOf(true); return log.slice(Math.max(i, 0)); };
const stuckAll = (ids: string[]) => { mockHold = src => (ids.some(id => src === `file-${id}`) ? new Promise<void>(() => {}) : undefined); };

test('every sentence stuck: the watchdog skips at most 2 in a row, then pauses with an error (not a finish)', async () => {
  const five = ['a', 'b', 'c', 'd', 'e'].map(id => ({id, ja: id}));
  stuckAll(['a', 'b', 'c', 'd', 'e']);
  void startLongRadio(five, files, 0, 'keepalive' as any); // its first load hangs: do not wait for it
  await tick(30000);
  const log = sinceStart();
  expect(log.filter(l => l.includes('dog-skip')).length).toBe(2);
  expect(log.some(l => l.includes('dog-give-up'))).toBe(true);
  expect(longRadioState()).toMatchObject({status: 'paused', stalled: true, index: 2, endReason: 'stuck'});
  expect(longRadioState().error).toBeTruthy();
  expect(played()).toEqual([]);
  const loads = clips().length;
  await tick(30000);
  expect(clips()).toHaveLength(loads);
});

test('a stuck last sentence is not skipped past the end: paused with an error, not a natural end', async () => {
  stuckAll(['c']);
  void startLongRadio(sentences, files, 2, 'keepalive' as any); // its first load hangs: do not wait for it
  await tick(10000);
  expect(longRadioState()).toMatchObject({status: 'paused', stalled: true, index: 2, endReason: 'stuck'});
  expect(longRadioState().error).toBeTruthy();
  expect(sinceStart().some(l => l.includes('dog-skip'))).toBe(false);
});

test('playing to the end is a natural end', async () => {
  await startLongRadio(sentences, files, 2, 'keepalive' as any);
  expect(longRadioState().endReason).toBeNull();
  of('c')[0].listener({isLoaded: true, didJustFinish: true}); await tick(LONG_GAP_MS + 10);
  expect(longRadioState()).toMatchObject({status: 'idle', endReason: 'finished', error: null});
});

test('a very short clip that never moved is not ended by the stopped-at-end rule', async () => {
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  of('a')[0].listener({isLoaded: true, isPlaying: false, isBuffering: false, shouldPlay: true, positionMillis: 0, durationMillis: 200}); await tick(LONG_GAP_MS + 10);
  expect(longRadioState().index).toBe(0);
  expect(played()).toEqual(['file-a']);
});

test('the silent loop is retried at most once per 30s', async () => {
  const mod = require('expo-av').Audio.Sound.createAsync as jest.Mock;
  const real = mod.getMockImplementation()!;
  mod.mockImplementation(async (src: unknown, st: any) => { if (src === 'keepalive') throw new Error('no loop'); return real(src, st); });
  try {
    const five = ['a', 'b', 'c', 'd', 'e'].map(id => ({id, ja: id}));
    await startLongRadio(five, files, 0, 'keepalive' as any);
    const keepTries = () => mod.mock.calls.filter(c => c[0] === 'keepalive').length;
    expect(keepTries()).toBe(1);
    of('a')[0].listener({isLoaded: true, didJustFinish: true}); await tick(LONG_GAP_MS + 10);
    expect(keepTries()).toBe(2);
    of('b')[0].listener({isLoaded: true, didJustFinish: true}); await tick(LONG_GAP_MS + 10);
    expect(keepTries()).toBe(2);
    expect(longRadioState()).toMatchObject({index: 2, keepFailed: true});
    for (let t = 1; t <= KEEP_RETRY_MS / 1000; t++) { moving(of('c')[0], t * 1000, 100000); await tick(1000); }
    expect(longRadioState()).toMatchObject({status: 'playing', index: 2});
    of('c')[0].listener({isLoaded: true, didJustFinish: true}); await tick(LONG_GAP_MS + 10);
    expect(keepTries()).toBe(3);
  } finally { mod.mockImplementation(real); }
});

test('final review: identical playback status ticks (4 Hz) do not notify listeners; a real change does', async () => {
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  const a = of('a')[0];
  moving(a, 250); await tick(0);
  const seen = jest.fn(), off = subscribeLongRadio(seen);
  moving(a, 500); moving(a, 750); moving(a, 1000); await tick(0);
  expect(seen).not.toHaveBeenCalled();
  moving(a, 1250, 3000, {isBuffering: true}); await tick(0);
  expect(seen).toHaveBeenCalled();
  off();
});

test('final review: trailing sentences without audio still end as finished when something played', async () => {
  const some: LongResolver = s => s.id === 'a' ? {source: 'file-a' as any} : null;
  await startLongRadio(sentences, some, 0, 'keepalive' as any);
  of('a')[0].listener({isLoaded: true, didJustFinish: true}); await tick(LONG_GAP_MS + 50);
  expect(longRadioState()).toMatchObject({status: 'idle', endReason: 'finished', error: null});
  // nothing at all would play: failed
  await startLongRadio(sentences, () => null, 0, 'keepalive' as any); await tick(LONG_GAP_MS + 50);
  expect(longRadioState()).toMatchObject({status: 'idle', endReason: 'failed'});
});
