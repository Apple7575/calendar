// #9ULLG ⏮ 규칙: 2초 넘게 들었으면 지금 문장 처음, 아니면 이전 문장. 첫 문장은 늘 처음부터. 잠금화면 ⏮도 같은 규칙.
// #RRUWM: 문장 사이 넘어가기의 loading은 starting=false(화면에 "불러오는 중"을 띄우지 않는다).
const mockSounds: any[] = [];
jest.mock('expo-av', () => ({
  Audio: {
    PitchCorrectionQuality: {High: 'spectral'},
    setAudioModeAsync: jest.fn(async () => {}),
    Sound: {createAsync: jest.fn(async (source: unknown, status: any) => {
      const sound: any = {source, status: {...status}, listener: null as any, playAsync: jest.fn(async () => {}), pauseAsync: jest.fn(async () => {}), setRateAsync: jest.fn(async () => {}), unloadAsync: jest.fn(async () => {}),
        setOnPlaybackStatusUpdate: jest.fn((fn: any) => { sound.listener = fn; })};
      mockSounds.push(sound); return {sound};
    })},
  },
}));
jest.mock('expo', () => ({requireOptionalNativeModule: () => null}));
import {setNoiseKeepsAudioAlive} from '../lib/focusNoise';
import {LONG_GAP_MS, longRadioClipFraction, longRadioElapsedMs, longRadioState, pauseLongRadio, previousLongRadio, startLongRadio, stopLongRadio, subscribeLongRadio, type LongResolver} from '../lib/longRadioPlayer';
import {RESTART_AFTER_MS, previousAction} from '../lib/radioPrevious';
import {createRadioMediaHub, type RadioMediaNative} from '../lib/radioMediaControls';

const sentences = ['a', 'b', 'c'].map(id => ({id, ja: id}));
const files: LongResolver = s => ({source: `file-${s.id}` as any});
const flush = () => new Promise(r => setTimeout(r, 0));
const clips = () => mockSounds.filter(s => s.source !== 'keepalive');
const last = () => clips()[clips().length - 1];
// isPlaying:false: 다음 문장 미리 불러오기를 일으키지 않게(위치만 알린다).
const at = (s: any, pos: number) => s.listener?.({isLoaded: true, isPlaying: false, isBuffering: false, positionMillis: pos, durationMillis: 5000, shouldPlay: true});

beforeEach(() => { mockSounds.length = 0; jest.clearAllMocks(); });
afterEach(async () => { await stopLongRadio(); setNoiseKeepsAudioAlive(false); });

describe('previousAction', () => {
  test('2초 넘게 들었으면 지금 문장 처음부터', () => {
    expect(RESTART_AFTER_MS).toBe(2000);
    expect(previousAction(2001, 3)).toEqual({kind: 'restart', to: 3});
    expect(previousAction(4500, 1)).toEqual({kind: 'restart', to: 1});
  });
  test('2초 이하(막 시작·처음으로 돌아간 직후 한 번 더)면 이전 문장', () => {
    expect(previousAction(2000, 3)).toEqual({kind: 'previous', to: 2});
    expect(previousAction(0, 1)).toEqual({kind: 'previous', to: 0});
  });
  test('첫 문장은 몇 초를 들었든 처음부터', () => {
    expect(previousAction(0, 0)).toEqual({kind: 'restart', to: 0});
    expect(previousAction(9000, 0)).toEqual({kind: 'restart', to: 0});
    expect(previousAction(0, -1)).toEqual({kind: 'restart', to: 0});
  });
});

describe('previousLongRadio (플레이어)', () => {
  test('3초 들은 문장에서 ⏮ → 그 문장 처음, 바로 한 번 더 → 이전 문장', async () => {
    await startLongRadio(sentences, files, 1, 'keepalive' as any);
    at(last(), 250); at(last(), 3000);
    expect(longRadioElapsedMs()).toBe(3000);
    await previousLongRadio();
    expect(longRadioState()).toMatchObject({status: 'playing', index: 1});
    expect(last().source).toBe('file-b');
    expect(longRadioElapsedMs()).toBe(0);
    await previousLongRadio();
    expect(longRadioState().index).toBe(0);
    expect(last().source).toBe('file-a');
  });
  test('1초만 들었으면 이전 문장, 첫 문장에서는 처음부터', async () => {
    await startLongRadio(sentences, files, 2, 'keepalive' as any);
    at(last(), 1000);
    await previousLongRadio();
    expect(longRadioState().index).toBe(1);
    at(last(), 500); await previousLongRadio();
    expect(longRadioState().index).toBe(0);
    const count = clips().length;
    at(last(), 500); await previousLongRadio();
    expect(longRadioState().index).toBe(0);
    expect(clips().length).toBe(count + 1); // 첫 문장을 다시 불러 처음부터
  });
  test('멈춘 채로 ⏮: 멈춘 자리로 판단하고 처음부터 다시 재생', async () => {
    await startLongRadio(sentences, files, 1, 'keepalive' as any);
    at(last(), 4000);
    await pauseLongRadio();
    expect(longRadioElapsedMs()).toBe(4000);
    await previousLongRadio();
    expect(longRadioState()).toMatchObject({status: 'playing', index: 1});
  });
});

describe('문장 사이 loading은 시작 loading이 아니다', () => {
  test('회차 시작 전에는 starting, 문장이 끝나 다음을 불러오는 동안에는 starting 아님', async () => {
    const seen: {loading: boolean; starting: boolean; index: number}[] = [];
    const off = subscribeLongRadio(() => { const s = longRadioState(); seen.push({loading: s.loading, starting: s.starting, index: s.index}); });
    const started = startLongRadio(sentences, files, 0, 'keepalive' as any);
    expect(longRadioState()).toMatchObject({loading: true, starting: true});
    await started;
    expect(longRadioState()).toMatchObject({loading: false, starting: false});
    seen.length = 0;
    at(clips()[0], 1000);
    clips()[0].listener?.({isLoaded: true, didJustFinish: true});
    await new Promise(r => setTimeout(r, LONG_GAP_MS + 60)); await flush();
    expect(longRadioState().index).toBe(1);
    expect(seen.some(s => s.loading)).toBe(true); // 플레이어 안에서는 잠깐 불러온다
    expect(seen.every(s => !s.starting)).toBe(true); // 하지만 화면에 띄울 "시작 불러오기"는 아니다
    off();
  });
});

// #LJ2AU: 진행 막대·시간이 문장 안에서도 흐르도록 지금 문장에서 들은 비율을 알려 준다.
describe('longRadioClipFraction', () => {
  test('문장 안에서 늘고, 멈춰도 그 자리, 다른 문장으로 가면 0', async () => {
    expect(longRadioClipFraction()).toBe(0);
    await startLongRadio(sentences, files, 1, 'keepalive' as any);
    expect(longRadioClipFraction()).toBe(0);
    at(last(), 1000);
    expect(longRadioClipFraction()).toBeCloseTo(0.2);
    at(last(), 2500);
    expect(longRadioClipFraction()).toBeCloseTo(0.5);
    await pauseLongRadio();
    expect(longRadioClipFraction()).toBeCloseTo(0.5);
    await previousLongRadio(); // 2초 넘게 들음 → 같은 문장 처음
    expect(longRadioState().index).toBe(1);
    expect(longRadioClipFraction()).toBe(0);
  });
  test('문장이 끝나 다음을 불러오는 사이에는 1(뒤로 튀지 않음), 다음 문장이 시작되면 0부터', async () => {
    await startLongRadio(sentences, files, 0, 'keepalive' as any);
    at(clips()[0], 4900);
    clips()[0].listener?.({isLoaded: true, didJustFinish: true});
    expect(longRadioClipFraction()).toBe(1);
    await new Promise(r => setTimeout(r, LONG_GAP_MS + 60)); await flush();
    expect(longRadioState().index).toBe(1);
    expect(longRadioClipFraction()).toBe(0);
  });
});

describe('잠금화면 ⏮ (긴 라디오)', () => {
  test('첫 문장에서도 ⏮이 켜져 있고 누르면 previous가 불린다', async () => {
    let listener: (e: any) => void = () => {};
    const native: RadioMediaNative = {sync: jest.fn(async () => {}), completeCommand: jest.fn(async () => {}), addListener: jest.fn((_n, fn) => { listener = fn; return {remove: () => {}}; })};
    const handlers = {play: jest.fn(async () => true), pause: jest.fn(async () => true), next: jest.fn(async () => true), previous: jest.fn(async () => true), stop: jest.fn(async () => true)};
    const session = createRadioMediaHub(native).open('long-radio', handlers);
    session.update({status: 'playing', playing: true, loading: false, title: 't', episode: 'e', index: 0, total: 3, rate: 1});
    for (let i = 0; i < 20; i++) await Promise.resolve();
    const calls = (native.sync as jest.Mock).mock.calls.filter(c => c[0]), sent = JSON.parse(calls[calls.length - 1][0]);
    expect(sent.canPrevious).toBe(true);
    listener({sessionId: sent.sessionId, commandId: 'c1', command: 'previous'});
    for (let i = 0; i < 20; i++) await Promise.resolve();
    expect(handlers.previous).toHaveBeenCalledTimes(1);
    session.clear();
  });
  test('출근 라디오는 예전대로 첫 녹음에서 ⏮이 꺼져 있다', async () => {
    const native: RadioMediaNative = {sync: jest.fn(async () => {}), completeCommand: jest.fn(async () => {}), addListener: jest.fn(() => ({remove: () => {}}))};
    const noop = async () => true;
    const session = createRadioMediaHub(native).open('commute-radio' as any, {play: noop, pause: noop, next: noop, previous: noop, stop: noop});
    session.update({status: 'playing', playing: true, loading: false, title: 't', episode: 'e', index: 0, total: 3, rate: 1});
    for (let i = 0; i < 20; i++) await Promise.resolve();
    const calls = (native.sync as jest.Mock).mock.calls.filter(c => c[0]);
    expect(JSON.parse(calls[calls.length - 1][0]).canPrevious).toBe(false);
    session.clear();
  });
});
