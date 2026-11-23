const mockSounds: any[] = [];
jest.mock('expo-av', () => ({
  Audio: {
    setAudioModeAsync: jest.fn(async () => {}),
    Sound: {createAsync: jest.fn(async (source: unknown, status: any) => {
      const sound: any = {source, status: {...status}, listener: null as any, playAsync: jest.fn(async () => {}), pauseAsync: jest.fn(async () => {}), unloadAsync: jest.fn(async () => {}),
        setOnPlaybackStatusUpdate: jest.fn((fn: any) => { sound.listener = fn; }), setVolumeAsync: jest.fn(async () => {})};
      mockSounds.push(sound); return {sound};
    })},
  },
}));
jest.mock('../lib/studyAudio', () => ({resolveStudyAudio: (note: any, kind: string) => note.missing === kind ? null : `${note.ID}-${kind}`}));
jest.mock('../lib/remoteStudyAudio', () => ({cachedRemoteAudio: async () => null}));
import {Audio} from 'expo-av';
import {playbackAudioMode, setNoiseKeepsAudioAlive} from '../lib/focusNoise';
import {pauseRadio, radioCardPlace, radioState, resumeRadio, setRadioRepeat, skipRadioNote, startRadio, stopRadio} from '../lib/commuteRadioPlayer';

/** BL-77: one app-wide radio player. Recordings one after another with a 0.2 s gap; the screen can be off. */
const note = (id: string, missing?: string) => ({ID: id, Word: id, missing} as any);
const steps = [{wordId: 'a', noteId: 'a', kind: 'word', front: 'a'}, {wordId: 'a', noteId: 'a', kind: 'sentence', front: 'a'}, {wordId: 'b', noteId: 'b', kind: 'word', front: 'b'}] as const;
const notes = new Map([['a', note('a')], ['b', note('b')]]);
const flush = () => new Promise(r => setTimeout(r, 0));
const finish = async (s: any) => { s.listener?.({isLoaded: true, didJustFinish: true}); await new Promise(r => setTimeout(r, 260)); await flush(); };
const clips = () => mockSounds.filter(s => s.source !== 'keepalive');

beforeEach(() => { mockSounds.length = 0; jest.clearAllMocks(); });
afterEach(async () => { await stopRadio(); setRadioRepeat(false); setNoiseKeepsAudioAlive(false); });

test('repeat returns to the first recording and can be turned off during playback', async () => {
  setRadioRepeat(true);
  await startRadio([steps[0]], notes, 'keepalive');
  await finish(clips()[0]);
  expect(clips().map(s => s.source)).toEqual(['a-word', 'a-word']);
  expect(radioState()).toMatchObject({status: 'playing', index: 0, repeat: true});
  setRadioRepeat(false);
  await finish(clips()[1]);
  expect(radioState().status).toBe('idle');
});

test('repeat skips unavailable recordings at the end and restarts the queue', async () => {
  setRadioRepeat(true);
  const incompleteNotes = new Map([['a', note('a', 'sentence')]]);
  await startRadio([steps[0], steps[1]], incompleteNotes, 'keepalive');
  await finish(clips()[0]);
  expect(clips().map(s => s.source)).toEqual(['a-word', 'a-word']);
  expect(radioState()).toMatchObject({status: 'playing', index: 0, repeat: true});
});

test('counts cards, not recordings, also when a card has no example recording', () => {
  const mixed = [...steps, {wordId: 'c', noteId: 'c', kind: 'word', front: 'c'}, {wordId: 'c', noteId: 'c', kind: 'sentence', front: 'c'}] as any[];
  expect(mixed.map((_, i) => radioCardPlace(mixed, i).card)).toEqual([1, 1, 2, 3, 3]);
  expect(radioCardPlace(mixed, 0).cards).toBe(3);
  expect(radioCardPlace([], 0)).toEqual({card: 0, cards: 0});
});

test('plays the recordings in order, one after another, then stops by itself', async () => {
  await startRadio([...steps], notes, 'keepalive');
  expect(radioState()).toMatchObject({status: 'playing', index: 0, total: 3, card: 1, cards: 2});
  expect(clips().map(s => s.source)).toEqual(['a-word']);
  await finish(clips()[0]);
  expect(clips().map(s => s.source)).toEqual(['a-word', 'a-sentence']);
  expect(clips()[0].unloadAsync).toHaveBeenCalled();
  await finish(clips()[1]);
  await finish(clips()[2]);
  expect(radioState().status).toBe('idle');
});

test('keeps audio alive with the screen off, with a silent loop between clips (no sleep in the 0.2 s gaps)', async () => {
  await startRadio([...steps], notes, 'keepalive');
  expect(playbackAudioMode().staysActiveInBackground).toBe(true);
  const keep = mockSounds.find(s => s.source === 'keepalive');
  expect(keep.status).toMatchObject({isLooping: true, volume: 0, shouldPlay: false});
  expect(keep.playAsync).toHaveBeenCalled(); // start only after checking that the load still belongs to this run
  await stopRadio();
  expect(keep.unloadAsync).toHaveBeenCalled();
  expect(playbackAudioMode().staysActiveInBackground).toBe(false);
});

test('the focus sound turning off does not stop the radio in the background', async () => {
  await startRadio([...steps], notes, 'keepalive');
  setNoiseKeepsAudioAlive(false);
  expect(playbackAudioMode().staysActiveInBackground).toBe(true);
});

test('a recording that cannot be found is skipped', async () => {
  await startRadio([...steps], new Map([['a', note('a', 'word')], ['b', note('b')]]), 'keepalive');
  expect(clips().map(s => s.source)).toEqual(['a-sentence']);
  expect(radioState().index).toBe(1);
});

test('pause stops the clip and lets the app sleep; resume goes on from the same clip', async () => {
  await startRadio([...steps], notes, 'keepalive');
  await pauseRadio();
  expect(radioState().status).toBe('paused');
  expect(clips()[0].pauseAsync).toHaveBeenCalled();
  expect(playbackAudioMode().staysActiveInBackground).toBe(false);
  await resumeRadio();
  expect(radioState()).toMatchObject({status: 'playing', index: 0});
  expect(playbackAudioMode().staysActiveInBackground).toBe(true);
});

test('nothing to play: the radio does not start', async () => {
  await startRadio([], notes, 'keepalive');
  expect(radioState().status).toBe('idle');
  expect(Audio.Sound.createAsync).not.toHaveBeenCalled();
});

test('a recording that breaks while playing is treated as finished, so the radio goes on (no silent loop stuck on "playing")', async () => {
  await startRadio([...steps], notes, 'keepalive');
  clips()[0].listener?.({isLoaded: false, error: 'decode failed'});
  await new Promise(r => setTimeout(r, 260)); await flush();
  expect(clips().map(s => s.source)).toEqual(['a-word', 'a-sentence']);
  expect(clips()[0].unloadAsync).toHaveBeenCalled();
  expect(radioState()).toMatchObject({status: 'playing', index: 1});
});

/** #JHKTB: "이 단어 음성이 이상해요" takes the note out of the running queue. */
const four = [...steps, {wordId: 'c', noteId: 'c', kind: 'word', front: 'c'}] as any[];
const notes3 = new Map([['a', note('a')], ['b', note('b')], ['c', note('c')]]);

test('skipping the note that is playing drops both its recordings and goes straight to the next word', async () => {
  await startRadio([...four], notes3, 'keepalive');
  await skipRadioNote('a');
  expect(clips().map(s => s.source)).toEqual(['a-word', 'b-word']);
  expect(clips()[0].unloadAsync).toHaveBeenCalled();
  expect(radioState()).toMatchObject({status: 'playing', index: 0, total: 2, card: 1, cards: 2});
  expect(radioState().step?.noteId).toBe('b');
  await finish(clips()[1]);
  expect(clips().map(s => s.source)).toEqual(['a-word', 'b-word', 'c-word']);
});

test('skipping an earlier or later note keeps the current recording playing and the order right', async () => {
  await startRadio([...four], notes3, 'keepalive');
  await finish(clips()[0]); await finish(clips()[1]); // now on b-word (index 2)
  expect(radioState()).toMatchObject({index: 2});
  await skipRadioNote('a');
  expect(radioState()).toMatchObject({status: 'playing', index: 0, total: 2});
  expect(radioState().step?.noteId).toBe('b');
  expect(clips()).toHaveLength(3); // nothing reloaded
  await finish(clips()[2]);
  expect(clips().map(s => s.source)).toEqual(['a-word', 'a-sentence', 'b-word', 'c-word']);
  await skipRadioNote('zzz'); // unknown note: nothing happens
  expect(radioState()).toMatchObject({status: 'playing', index: 1, total: 2});
});

test('skipping the last word left stops the radio; skipping while paused resumes on the next word', async () => {
  await startRadio([...four], notes3, 'keepalive');
  await pauseRadio();
  await skipRadioNote('a');
  expect(radioState()).toMatchObject({status: 'paused', index: 0, total: 2});
  expect(radioState().step?.noteId).toBe('b');
  await resumeRadio();
  expect(clips().map(s => s.source)).toEqual(['a-word', 'b-word']);
  expect(radioState()).toMatchObject({status: 'playing', index: 0});
  await skipRadioNote('b');
  expect(radioState().step?.noteId).toBe('c');
  await skipRadioNote('c');
  expect(radioState()).toMatchObject({status: 'idle', total: 0});
  await skipRadioNote('c'); // idle: nothing happens
  expect(radioState().status).toBe('idle');
});
