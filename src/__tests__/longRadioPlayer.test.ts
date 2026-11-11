const mockSounds: any[] = [];
jest.mock('expo-av', () => ({
  Audio: {
    setAudioModeAsync: jest.fn(async () => {}),
    Sound: {createAsync: jest.fn(async (source: unknown, status: any) => {
      const sound: any = {source, status: {...status}, listener: null as any, playAsync: jest.fn(async () => {}), pauseAsync: jest.fn(async () => {}), setRateAsync: jest.fn(async () => {}), unloadAsync: jest.fn(async () => {}),
        setOnPlaybackStatusUpdate: jest.fn((fn: any) => { sound.listener = fn; })};
      mockSounds.push(sound); return {sound};
    })},
  },
}));
import {playbackAudioMode, setNoiseKeepsAudioAlive} from '../lib/focusNoise';
import {LONG_GAP_MS, STALL_MS, longRadioState, pauseLongRadio, resumeLongRadio, seekLongRadio, startLongRadio, stopLongRadio, type LongResolver} from '../lib/longRadioPlayer';

/** BL-124: sentence files one after another; tap a sentence to play from there; screen-off keep-alive like BL-77. */
const sentences = ['a', 'b', 'c'].map(id => ({id, ja: id}));
const files: LongResolver = s => ({source: `file-${s.id}` as any});
const flush = () => new Promise(r => setTimeout(r, 0));
const finish = async (s: any) => { s.listener?.({isLoaded: true, didJustFinish: true}); await new Promise(r => setTimeout(r, LONG_GAP_MS + 60)); await flush(); };
const clips = () => mockSounds.filter(s => s.source !== 'keepalive');

beforeEach(() => { mockSounds.length = 0; jest.clearAllMocks(); });
afterEach(async () => { await stopLongRadio(); setNoiseKeepsAudioAlive(false); });

test('plays the sentences in order and stops by itself at the end', async () => {
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  expect(longRadioState()).toMatchObject({status: 'playing', index: 0, total: 3});
  expect(clips().map(s => s.source)).toEqual(['file-a']);
  await finish(clips()[0]);
  expect(longRadioState().index).toBe(1);
  expect(clips()[0].unloadAsync).toHaveBeenCalled();
  await finish(clips()[1]);
  await finish(clips()[2]);
  expect(clips().map(s => s.source)).toEqual(['file-a', 'file-b', 'file-c']);
  expect(longRadioState().status).toBe('idle');
});

test('starting from a tapped sentence plays from there', async () => {
  await startLongRadio(sentences, files, 2, 'keepalive' as any);
  expect(longRadioState().index).toBe(2);
  expect(clips().map(s => s.source)).toEqual(['file-c']);
});

test('tapping another sentence while playing or paused jumps there and plays', async () => {
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  const first = clips()[0];
  await seekLongRadio(2);
  expect(first.unloadAsync).toHaveBeenCalled();
  expect(longRadioState()).toMatchObject({status: 'playing', index: 2});
  expect(clips().map(s => s.source)).toEqual(['file-a', 'file-c']);
  await pauseLongRadio();
  await seekLongRadio(1);
  expect(longRadioState()).toMatchObject({status: 'playing', index: 1});
  expect(clips().map(s => s.source)).toEqual(['file-a', 'file-c', 'file-b']);
});

test('seek does nothing while idle or out of range', async () => {
  await seekLongRadio(1);
  expect(clips()).toHaveLength(0);
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  await seekLongRadio(9);
  expect(longRadioState().index).toBe(0);
});

test('pause stops the clip, resume goes on from the same clip; a stale end after pause does nothing', async () => {
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  const a = clips()[0];
  await pauseLongRadio();
  expect(longRadioState().status).toBe('paused');
  expect(a.pauseAsync).toHaveBeenCalled();
  await finish(a);
  expect(clips()).toHaveLength(1);
  await resumeLongRadio();
  expect(a.playAsync).toHaveBeenCalled();
  await finish(a);
  expect(clips().map(s => s.source)).toEqual(['file-a', 'file-b']);
});

test('keeps audio alive with the screen off, and lets go on pause and stop', async () => {
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  expect(playbackAudioMode().staysActiveInBackground).toBe(true);
  expect(mockSounds.find(s => s.source === 'keepalive').status).toMatchObject({isLooping: true, volume: 0});
  await pauseLongRadio();
  expect(playbackAudioMode().staysActiveInBackground).toBe(false);
  await resumeLongRadio();
  expect(playbackAudioMode().staysActiveInBackground).toBe(true);
  await stopLongRadio();
  expect(playbackAudioMode().staysActiveInBackground).toBe(false);
  expect(longRadioState().status).toBe('idle');
});

test('a sentence without a sound is skipped; a broken clip counts as ended', async () => {
  const skip: LongResolver = s => (s.id === 'b' ? null : {source: `file-${s.id}` as any});
  await startLongRadio(sentences, skip, 0, 'keepalive' as any);
  clips()[0].listener({isLoaded: false, error: 'bad file'});
  await new Promise(r => setTimeout(r, LONG_GAP_MS + 60)); await flush();
  expect(clips().map(s => s.source)).toEqual(['file-a', 'file-c']);
  expect(longRadioState().index).toBe(2);
});

test('fake clips end by timer, and resuming a paused fake clip plays that sentence again', async () => {
  jest.useFakeTimers();
  try {
    const fake: LongResolver = s => ({source: `fake-${s.id}` as any, maxMs: 1000});
    await startLongRadio(sentences, fake, 0, 'keepalive' as any);
    await jest.advanceTimersByTimeAsync(1000 + LONG_GAP_MS + 10);
    expect(longRadioState().index).toBe(1);
    await pauseLongRadio();
    await jest.advanceTimersByTimeAsync(5000);
    expect(longRadioState()).toMatchObject({status: 'paused', index: 1});
    await resumeLongRadio();
    expect(clips().map(s => s.source)).toEqual(['fake-a', 'fake-b', 'fake-b']);
    await jest.advanceTimersByTimeAsync(3 * 1000 + 3 * LONG_GAP_MS);
    expect(longRadioState().status).toBe('idle');
  } finally { jest.useRealTimers(); }
});

test('a real clip that stops moving (call, alarm) pauses the radio with a notice, and resume loads that sentence again', async () => {
  jest.useFakeTimers();
  try {
    await startLongRadio(sentences, files, 0, 'keepalive' as any);
    const a = clips()[0];
    a.listener({isLoaded: true, positionMillis: 500, isBuffering: false});
    await jest.advanceTimersByTimeAsync(3000);
    expect(longRadioState().status).toBe('playing');
    await jest.advanceTimersByTimeAsync(STALL_MS + 3000);
    expect(longRadioState()).toMatchObject({status: 'paused', stalled: true, index: 0});
    await resumeLongRadio();
    expect(longRadioState()).toMatchObject({status: 'playing', stalled: false});
    expect(clips().map(s => s.source)).toEqual(['file-a', 'file-a']);
  } finally { jest.useRealTimers(); }
});

test('a clip that keeps moving is not stopped by the watchdog', async () => {
  jest.useFakeTimers();
  try {
    await startLongRadio(sentences, files, 0, 'keepalive' as any);
    for (let p = 1; p <= 6; p++) { clips()[0].listener({isLoaded: true, positionMillis: p * 1000, isBuffering: false}); await jest.advanceTimersByTimeAsync(2000); }
    expect(longRadioState()).toMatchObject({status: 'playing', stalled: false});
  } finally { jest.useRealTimers(); }
});

test('when the silent loop will not start the state says so', async () => {
  const mod = require('expo-av').Audio.Sound.createAsync as jest.Mock;
  mod.mockImplementationOnce(async () => { throw new Error('no loop'); });
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  expect(longRadioState()).toMatchObject({status: 'playing', keepFailed: true});
  expect(clips()).toHaveLength(1);
});

test('speed: new clips start at the chosen rate with pitch kept, and the playing clip is changed now', async () => {
  const {setLongRate, realLongResolver} = require('../lib/longRadioPlayer');
  const {EP01_PROGRAM} = require('../lib/longRadio');
  await startLongRadio(sentences, files, 0, 'keepalive' as any);
  await setLongRate(1.2);
  expect(longRadioState().rate).toBe(1.2);
  expect(clips()[0].setRateAsync).toHaveBeenCalledWith(1.2, true);
  await seekLongRadio(1);
  expect(clips()[1].status).toMatchObject({rate: 1.2, shouldCorrectPitch: true});
  expect(realLongResolver(EP01_PROGRAM.sentences[0])).toHaveProperty('source');
  expect(realLongResolver({id: 'x', ja: 'x'})).toBeNull();
  await setLongRate(1);
});

test('a word recording plays once and is unloaded when it ends', async () => {
  const {playWordSound} = require('../lib/longRadioPlayer');
  await playWordSound(7 as any);
  const word = mockSounds[mockSounds.length - 1];
  expect(word.source).toBe(7);
  expect(word.status).toMatchObject({shouldPlay: true});
  word.listener({isLoaded: true, didJustFinish: true});
  expect(word.unloadAsync).toHaveBeenCalled();
});

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const {radioLibrary}=require('../lib/longRadioLibrary');
test('saves exact sentence position, restores it after stop, and marks only natural completion',async()=>{
 await startLongRadio(sentences,files,1,'keepalive' as any,{episodeId:'ep01',fromMs:1700});
 expect(clips()[0].status.positionMillis).toBe(1700);
 clips()[0].listener({isLoaded:true,positionMillis:3500,didJustFinish:false});
 await pauseLongRadio();await stopLongRadio();
 await radioLibrary.save('ep02',{sentence:0,positionMs:0,completed:false}); // drains preceding queued saves
 expect(radioLibrary.get('ep01')).toMatchObject({sentence:1,positionMs:3500,completed:false});
 await startLongRadio(sentences,files,0,'keepalive' as any,{episodeId:'ep02'});
 for(const c of clips().slice(-1))await finish(c);
 await finish(clips()[clips().length-1]);await finish(clips()[clips().length-1]);
 await radioLibrary.save('ep03',{sentence:0,positionMs:0,completed:false});
 expect(radioLibrary.get('ep02').completed).toBe(true);
});
test('a missing clip or seek to final sentence does not claim full listening',async()=>{
 await startLongRadio(sentences,s=>s.id==='b'?null:files(s),0,'keepalive' as any,{episodeId:'ep03'});
 await finish(clips()[0]);await finish(clips()[1]);
 await radioLibrary.save('ep04',{sentence:0,positionMs:0,completed:false});
 expect(radioLibrary.get('ep03').completed).toBe(false);
 await startLongRadio(sentences,files,0,'keepalive' as any,{episodeId:'ep04'});
 await seekLongRadio(2);await finish(clips()[clips().length-1]);
 await radioLibrary.save('ep05',{sentence:0,positionMs:0,completed:false});
 expect(radioLibrary.get('ep04').completed).toBe(false);
});
