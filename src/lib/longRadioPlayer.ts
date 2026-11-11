import {radioLibrary} from './longRadioLibrary';
import type {Audio as AudioType} from 'expo-av';
import {longRadioAudio} from '../../assets/radio/longRadioAudio';
import {FAKE_SENTENCE_MS, type LongSentence} from './longRadio';
import {playbackAudioMode, setRadioKeepsAudioAlive} from './focusNoise';

/**
 * BL-124: the long radio player. One program = sentences, one sound file per sentence, played one after another
 * with a short gap. Tapping a sentence plays from there. Same screen-off trick as the commute radio (BL-77):
 * a silent looping sound keeps the audio session awake. Both radios share one audio mode, so only one plays at a time
 * (the screens stop the other one before starting). Device-only episode bookmarks are saved separately; no learning record or reward.
 */
export type LongRadioStatus = 'idle' | 'playing' | 'paused';
type Source = Parameters<typeof AudioType.Sound.createAsync>[0];
/** What to play for one sentence. `maxMs` ends the clip by timer: used by the fake sound, whose file is much longer than a sentence. */
export type LongClip = {source: Source; maxMs?: number; volume?: number};
export type LongResolver = (sentence: LongSentence) => LongClip | null | Promise<LongClip | null>;
export const LONG_GAP_MS = 300;
/** No progress for this long while a real clip is 'playing' = interrupted (call, alarm, Siri) or stuck. Ian's list, items 2 and 3. */
export const STALL_MS = 6000;
const DOG_MS = 2000;
const av = (): typeof AudioType => require('expo-av').Audio;

let episodeId:string|undefined, positionMs=0, saveFailed=false, skipped=false, lastSaved=0;
function bookmark(completed=false){
 if(!episodeId)return;
 void radioLibrary.save(episodeId,{sentence:index,positionMs,completed}).catch(()=>{saveFailed=true;changed();});
}
let status: LongRadioStatus = 'idle', index = 0, queue: readonly LongSentence[] = [], resolver: LongResolver = () => null;
let rate = 1, stalled = false, keepFailed = false, lastAt = 0, lastPos = -1, dog: ReturnType<typeof setInterval> | null = null;
let clip: AudioType.Sound | null = null, clipFake = false, keep: AudioType.Sound | null = null, between = false, run = 0;
const listeners = new Set<() => void>();
/** stalled: the radio stopped itself because the sound went quiet (call, alarm...); keepFailed: the silent loop would not start, so the screen-off play may break. */
export type LongRadioSnapshot = {status: LongRadioStatus; index: number; total: number; sentence: LongSentence | null; stalled: boolean; keepFailed: boolean; rate: number;episodeId?:string;positionMs?:number;saveFailed?:boolean};
let snapshot: LongRadioSnapshot = {status, index, total: 0, sentence: null, stalled, keepFailed, rate};
function changed() { snapshot = {status, index, total: queue.length, sentence: queue[index] ?? null, stalled, keepFailed, rate,episodeId,positionMs,saveFailed}; for (const fn of listeners) fn(); }
export const longRadioState = () => snapshot;
export function subscribeLongRadio(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

async function setAlive(value: boolean) {
  setRadioKeepsAudioAlive(value);
  await av().setAudioModeAsync(playbackAudioMode()).catch(() => {});
}
async function unloadClip() {
  const old = clip; clip = null; clipFake = false;
  if (old) { old.setOnPlaybackStatusUpdate(null); await old.unloadAsync().catch(() => {}); }
}

/** A clip ended (or broke): unload it, wait the gap, play the next sentence. */
function advance(at: number, token: number, success=true) {
  if (token !== run) return;
  if(!success)skipped=true;
  if(success&&at===queue.length-1&&!skipped)bookmark(true);
  between = true;
  void unloadClip();
  setTimeout(() => { if (token === run) void playFrom(at + 1, token); }, LONG_GAP_MS);
}
function watch(sound: AudioType.Sound, at: number, token: number, maxMs?: number) {
  if (maxMs !== undefined) { setTimeout(() => { if (clip === sound) advance(at, token); }, maxMs); return; }
  lastAt = Date.now(); lastPos = -1;
  sound.setOnPlaybackStatusUpdate(s => {
    if(token!==run||clip!==sound)return;
    if(s.isLoaded&&Number.isFinite(s.positionMillis)){positionMs=s.positionMillis;if(Date.now()-lastSaved>=5000){lastSaved=Date.now();bookmark();}}
    if (s.isLoaded && (s.positionMillis !== lastPos || s.isBuffering)) { lastPos = s.positionMillis; lastAt = Date.now(); }
    if (s.isLoaded ? s.didJustFinish : !!s.error) advance(at, token, s.isLoaded&&s.didJustFinish===true);
  });
}

function stopDog() { if (dog) { clearInterval(dog); dog = null; } }
/** Checks every DOG_MS that a real clip is moving; if not, pause and say so (the user taps resume, which loads the sentence again). */
function startDog(token: number) {
  stopDog();
  dog = setInterval(() => {
    if (token !== run) { stopDog(); return; }
    if (!clip || clipFake || between || Date.now() - lastAt < STALL_MS) return;
    stopDog(); run++; stalled = true; status = 'paused'; changed();
    void clip.pauseAsync().catch(() => {});
  }, DOG_MS);
}

async function playFrom(start: number, token: number) {
  for (let i = start; i < queue.length; i++) {
    if (token !== run) return;
    if(i!==index)positionMs=0;
    index = i; between = false; changed();bookmark();
    let found: LongClip | null = null;
    try { found = await resolver(queue[i]); } catch { found = null; }
    if (token !== run) return;
    if (!found) {skipped=true;continue;} // no sound for this sentence: skip it
    try {
      const {sound} = await av().Sound.createAsync(found.source, {shouldPlay: true, positionMillis:positionMs, rate, shouldCorrectPitch: true, ...(found.volume !== undefined ? {volume: found.volume} : {})});
      if (token !== run) { await sound.unloadAsync().catch(() => {}); return; }
      clip = sound; clipFake = found.maxMs !== undefined;
      watch(sound, i, token, found.maxMs); startDog(token);
      return;
    } catch { skipped=true;continue; } // a clip that will not load is skipped too
  }
  if (token === run) await stopLongRadio();
}

/** Starts the program from `from` (a tapped sentence, or 0). With no sentences it stays idle. */
export async function startLongRadio(sentences: readonly LongSentence[], resolve: LongResolver, from = 0,
  keepalive: Source = require('../../assets/sounds/noise/white.m4a'), session?:{episodeId:string;fromMs?:number}) {
  await stopLongRadio();
  if (!sentences.length) return;
  episodeId=session?.episodeId;positionMs=Math.max(0,session?.fromMs??0);saveFailed=false;skipped=false;lastSaved=0;
  const token = ++run;
  queue = sentences; resolver = resolve; index = Math.min(Math.max(from, 0), sentences.length - 1); status = 'playing'; stalled = false; keepFailed = false; changed();
  await setAlive(true);
  try {
    const {sound} = await av().Sound.createAsync(keepalive, {shouldPlay: true, isLooping: true, volume: 0});
    if (token !== run) { await sound.unloadAsync().catch(() => {}); return; }
    keep = sound;
  } catch { keepFailed = true; changed(); /* without the silent loop it still plays with the screen on; the screen says so */ }
  await playFrom(index, token);
}

/** A sentence was tapped while a program is on (playing or paused): jump there and play. */
export async function seekLongRadio(to: number) {
  if (status === 'idle' || to < 0 || to >= queue.length) return;
  const token = ++run;
  bookmark();positionMs=0;skipped=true;
  status = 'playing'; stalled = false; changed();
  await setAlive(true);
  await keep?.playAsync().catch(() => {});
  await unloadClip();
  await playFrom(to, token);
}

export async function pauseLongRadio() {
  if (status !== 'playing') return;
  bookmark();
  run++; stopDog(); status = 'paused'; changed();
  await clip?.pauseAsync().catch(() => {});
  await keep?.pauseAsync().catch(() => {});
  await setAlive(false);
}

/** Goes on from the same clip; a fake clip (ended by timer) or a pause in the gap plays the sentence / the next one again. */
export async function resumeLongRadio() {
  if (status !== 'paused') return;
  const token = ++run;
  const reload = stalled; stalled = false;
  status = 'playing'; changed();
  await setAlive(true);
  await keep?.playAsync().catch(() => {});
  if (clip && !between && !clipFake && !reload) { watch(clip, index, token); startDog(token); await clip.playAsync().catch(() => {}); return; }
  await unloadClip();
  await playFrom(between ? index + 1 : index, token);
}

export async function stopLongRadio() {
  bookmark();episodeId=undefined;positionMs=0;
  run++; stopDog(); stalled = false; keepFailed = false;
  const wasOn = status !== 'idle' || keep !== null;
  status = 'idle'; index = 0; queue = []; between = false;
  await unloadClip();
  const old = keep; keep = null;
  await old?.unloadAsync().catch(() => {});
  if (wasOn) await setAlive(false); else setRadioKeepsAudioAlive(false);
  changed();
}

/** The fake sound for the test period: the quiet noise file, cut short per sentence. */
export const fakeLongResolver: LongResolver = () => ({source: require('../../assets/sounds/noise/white.m4a'), maxMs: FAKE_SENTENCE_MS, volume: 0.15});
/** The bundled sentence files (assets/radio): `sentence.audio` is the key, e.g. "ep01/014". */
export const realLongResolver: LongResolver = s => { const source = s.audio ? longRadioAudio[s.audio] : undefined; return source === undefined ? null : {source}; };

/** Speaking speed (0.8 / 1.0 / 1.2). Every new clip is made with this rate (a rate does not carry over to the next Sound), and the clip that is playing is changed now. */
export const LONG_RATES = [0.8, 1, 1.2] as const;
export async function setLongRate(value: number) {
  rate = value; changed();
  await clip?.setRateAsync(value, true).catch(() => {});
}

/** One word recording from the deck (already bundled), played once from the word sheet. Not part of the radio; the sheet only offers it while the radio is idle. */
export async function playWordSound(source: Source) {
  try {
    await av().setAudioModeAsync(playbackAudioMode()).catch(() => {});
    const {sound} = await av().Sound.createAsync(source, {shouldPlay: true});
    sound.setOnPlaybackStatusUpdate(s => { if (s.isLoaded ? s.didJustFinish : !!s.error) { sound.setOnPlaybackStatusUpdate(null); void sound.unloadAsync().catch(() => {}); } });
  } catch { /* a word that will not play is just silent */ }
}
