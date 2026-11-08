import type {Audio as AudioType} from 'expo-av';
import type {JapaneseNote} from './japaneseDeck';
import {RADIO_GAP_MS, type RadioStep} from './commuteRadio';
import {playbackAudioMode, setRadioKeepsAudioAlive} from './focusNoise';
import {cachedRemoteAudio} from './remoteStudyAudio';
import {resolveStudyAudio} from './studyAudio';

/**
 * BL-77: one radio player for the whole app. Recordings play one after another with a RADIO_GAP_MS gap.
 * The screen can be off: while playing, a silent looping sound (volume 0) keeps the audio session awake,
 * so the phone does not sleep in the short gaps between clips. Pause lets the app sleep again.
 * Nothing is saved: no record, no reward.
 */
export type RadioStatus = 'idle' | 'playing' | 'paused';
type Source = Parameters<typeof AudioType.Sound.createAsync>[0];
// expo-av is loaded only when sound is made, so the study home and the guard can be imported where it is missing (tests).
const av = (): typeof AudioType => require('expo-av').Audio;

let status: RadioStatus = 'idle', index = 0, queue: RadioStep[] = [], notes: ReadonlyMap<string, JapaneseNote> = new Map();
let clip: AudioType.Sound | null = null, keep: AudioType.Sound | null = null, between = false;
let run = 0; // bumps on stop/pause so old timers and loads do nothing
const listeners = new Set<() => void>();
export type RadioSnapshot = {status: RadioStatus; index: number; total: number; card: number; cards: number; step: RadioStep | null};
let snapshot: RadioSnapshot = {status, index, total: 0, card: 0, cards: 0, step: null};

/** Which card the recording at `index` belongs to, counted by card: some cards have no example recording. */
export function radioCardPlace(steps: readonly RadioStep[], index: number) {
  const seen = new Set<string>();
  let card = 0;
  steps.forEach((s, i) => { seen.add(s.noteId); if (i <= index) card = seen.size; });
  return {card, cards: seen.size};
}

function changed() {
  snapshot = {status, index, total: queue.length, ...radioCardPlace(queue, index), step: queue[index] ?? null};
  for (const fn of listeners) fn();
}
export const radioState = () => snapshot;
/** For useSyncExternalStore on the radio screen. */
export function subscribeRadio(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

async function setAlive(value: boolean) {
  setRadioKeepsAudioAlive(value);
  await av().setAudioModeAsync(playbackAudioMode()).catch(() => {});
}

async function unloadClip() {
  const old = clip; clip = null;
  if (old) { old.setOnPlaybackStatusUpdate(null); await old.unloadAsync().catch(() => {}); }
}

async function sourceFor(step: RadioStep): Promise<Source | null> {
  const note = notes.get(step.noteId);
  if (!note) return null;
  return resolveStudyAudio(note, step.kind) ?? await cachedRemoteAudio(note, step.kind).catch(() => null);
}

/**
 * When the clip ends: unload it, wait the gap, play the next step.
 * A clip that breaks while playing (bad file, failed cache) counts as ended too, or the radio would sit on
 * "playing" with the silent loop running (Felix review).
 */
function nextAfter(sound: AudioType.Sound, at: number, token: number) {
  sound.setOnPlaybackStatusUpdate(s => {
    const ended = s.isLoaded ? s.didJustFinish : !!s.error;
    if (token !== run || !ended) return;
    between = true;
    void unloadClip();
    setTimeout(() => { if (token === run) void playFrom(at + 1, token); }, RADIO_GAP_MS);
  });
}

async function playFrom(start: number, token: number) {
  for (let i = start; i < queue.length; i++) {
    if (token !== run) return;
    index = i; between = false; changed();
    const source = await sourceFor(queue[i]);
    if (token !== run) return;
    if (source === null) continue; // missing recording: skip it
    try {
      const {sound} = await av().Sound.createAsync(source, {shouldPlay: true});
      if (token !== run) { await sound.unloadAsync().catch(() => {}); return; }
      clip = sound;
      nextAfter(sound, i, token);
      return;
    } catch { continue; } // a clip that will not load is skipped too
  }
  if (token === run) await stopRadio();
}

/** Starts the radio from the first step. With nothing to play it stays idle. */
export async function startRadio(steps: RadioStep[], byNote: ReadonlyMap<string, JapaneseNote>,
  keepalive: Source = require('../../assets/sounds/noise/white.m4a')) {
  await stopRadio();
  if (!steps.length) return;
  const token = ++run;
  queue = steps; notes = byNote; index = 0; status = 'playing'; changed();
  await setAlive(true);
  try {
    const {sound} = await av().Sound.createAsync(keepalive, {shouldPlay: true, isLooping: true, volume: 0});
    if (token !== run) { await sound.unloadAsync().catch(() => {}); return; }
    keep = sound;
  } catch { /* without the silent loop the radio still plays with the screen on */ }
  await playFrom(0, token);
}

export async function pauseRadio() {
  if (status !== 'playing') return;
  run++; status = 'paused'; changed();
  await clip?.pauseAsync().catch(() => {});
  await keep?.pauseAsync().catch(() => {});
  await setAlive(false);
}

/** Goes on from the same clip (or the next one, if paused in the gap after a clip). */
export async function resumeRadio() {
  if (status !== 'paused') return;
  const token = ++run;
  status = 'playing'; changed();
  await setAlive(true);
  await keep?.playAsync().catch(() => {});
  if (clip && !between) {
    nextAfter(clip, index, token);
    await clip.playAsync().catch(() => {});
  } else {
    await playFrom(between ? index + 1 : index, token);
  }
}

export async function stopRadio() {
  run++;
  const wasOn = status !== 'idle' || keep !== null;
  status = 'idle'; index = 0; queue = []; between = false;
  await unloadClip();
  const old = keep; keep = null;
  await old?.unloadAsync().catch(() => {});
  if (wasOn) await setAlive(false); else setRadioKeepsAudioAlive(false);
  changed();
}
