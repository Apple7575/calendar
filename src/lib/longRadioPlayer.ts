import type {Audio as AudioType} from 'expo-av';
import {longRadioAudio} from '../../assets/radio/longRadioAudio';
import {FAKE_SENTENCE_MS, longRadioPrograms, type LongSentence} from './longRadio';
import {playbackAudioMode, setRadioKeepsAudioAlive} from './focusNoise';
import {createRadioMediaControls,type RadioMediaSession} from './radioMediaControls';

/**
 * BL-124: the long radio player. One program = sentences, one sound file per sentence, played one after another
 * with a short gap. Tapping a sentence plays from there. Same screen-off trick as the commute radio (BL-77):
 * a silent looping sound keeps the audio session awake. Both radios share one audio mode, so only one plays at a time
 * (the screens stop the other one before starting). Nothing is saved: no record, no reward.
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
/** Keep the voice's pitch when the speed changes: iOS otherwise defaults to Varispeed (faster = higher, like a sped-up record). Spectral (High) is the best algorithm for speech. */
export const speechPitch=()=>av().PitchCorrectionQuality?.High;

let status: LongRadioStatus = 'idle', index = 0, queue: readonly LongSentence[] = [], resolver: LongResolver = () => null;
let rate = 1, stalled = false, keepFailed = false, lastAt = 0, lastPos = -1, dog: ReturnType<typeof setInterval> | null = null;
let clip: AudioType.Sound | null = null, clipFake = false, keep: AudioType.Sound | null = null, between = false, run = 0;
const listeners = new Set<() => void>();
let commands:Promise<void>=Promise.resolve(),media:RadioMediaSession|null=null;
let mediaPlaying=false,mediaLoading=false,mediaError:string|null=null,mediaTitle='긴 라디오',mediaEpisode='긴 라디오';
function command(task:()=>Promise<void>){const work=commands.catch(()=>{}).then(task);commands=work;return work}
async function mediaTransport(action:()=>Promise<void>,expected:LongRadioStatus){
  const before=[clip,keep].filter((sound):sound is AudioType.Sound=>sound!==null);
  const work=action(),token=run;await work;
  if(token!==run||status!==expected)return false;
  const sounds=expected==='playing'?(clip?[clip]:[]):before;
  if(expected==='playing'&&!sounds.length)return false;
  let results;
  try{results=await Promise.all(sounds.map(sound=>sound.getStatusAsync()))}catch{if(token===run){mediaError='재생 상태를 확인하지 못했어요. 앱에서 확인해 주세요.';changed()}return false}
  const success=token===run&&status===expected&&results.every(s=>expected==='playing'?s.isLoaded&&s.isPlaying:!s.isLoaded||!s.isPlaying);
  if(!success&&token===run&&expected==='paused'&&clip){
    const actual=results[sounds.indexOf(clip)];
    if(actual?.isLoaded&&actual.isPlaying){await command(async()=>{if(token===run)await setAlive(true)});if(token!==run)return false;status='playing';mediaPlaying=true;mediaLoading=false;mediaError='일시정지하지 못했어요. 다시 눌러 주세요.';watch(clip,index,token);startDog(token);changed()}
  }
  return success;
}
/** stalled: the radio stopped itself because the sound went quiet (call, alarm...); keepFailed: the silent loop would not start, so the screen-off play may break. */
export type LongRadioSnapshot = {status: LongRadioStatus; index: number; total: number; sentence: LongSentence | null; stalled: boolean; keepFailed: boolean; rate: number;loading:boolean;error:string|null};
let snapshot: LongRadioSnapshot = {status, index, total: 0, sentence: null, stalled, keepFailed, rate,loading:mediaLoading,error:mediaError};
function changed() {
  snapshot = {status, index, total: queue.length, sentence: queue[index] ?? null, stalled, keepFailed, rate,loading:mediaLoading,error:mediaError};
  media?.update({status,playing:mediaPlaying,loading:mediaLoading,title:mediaTitle,episode:`${mediaEpisode} · ${index+1}/${queue.length}`,index,total:queue.length,rate});
  for (const fn of listeners) fn();
}
export const longRadioState = () => snapshot;
export function subscribeLongRadio(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

async function setAlive(value: boolean) {
  setRadioKeepsAudioAlive(value);
  await av().setAudioModeAsync({...playbackAudioMode(),...(value?{interruptionModeIOS:1}:{})}).catch(() => {});
}
async function unloadClip() {
  const old = clip; clip = null; clipFake = false; mediaPlaying=false;
  if (old) { old.setOnPlaybackStatusUpdate(null);await old.pauseAsync().catch(()=>{});await old.unloadAsync().catch(() => {}); }
}

/** A clip ended (or broke): unload it, wait the gap, play the next sentence. */
function advance(at: number, token: number) {
  if (token !== run) return;
  between = true;mediaPlaying=false;mediaLoading=true;changed();
  void unloadClip();
  setTimeout(() => { if (token === run) void command(()=>playFrom(at + 1, token)); }, LONG_GAP_MS);
}
function watch(sound: AudioType.Sound, at: number, token: number, maxMs?: number) {
  if (maxMs !== undefined) { setTimeout(() => { if (clip === sound) advance(at, token); }, maxMs); return; }
  lastAt = Date.now(); lastPos = -1;
  sound.setOnPlaybackStatusUpdate(s => {
    if(token!==run||clip!==sound||status!=='playing')return;
    if(s.isLoaded&&typeof s.isPlaying==='boolean'){mediaPlaying=s.isPlaying;if(s.isPlaying||s.isBuffering||!mediaLoading)mediaLoading=s.isBuffering;changed()}
    if (s.isLoaded && (s.positionMillis !== lastPos || s.isBuffering)) { lastPos = s.positionMillis; lastAt = Date.now(); }
    if (s.isLoaded ? s.didJustFinish : !!s.error) advance(at, token);
    else if(s.isLoaded&&!mediaLoading&&!s.isPlaying&&!s.isBuffering&&s.shouldPlay===false)void pauseLongRadio();
  });
}

function stopDog() { if (dog) { clearInterval(dog); dog = null; } }
/** Checks every DOG_MS that a real clip is moving; if not, pause and say so (the user taps resume, which loads the sentence again). */
function startDog(token: number) {
  stopDog();
  dog = setInterval(() => {
    if (token !== run) { stopDog(); return; }
    if (!clip || clipFake || between || Date.now() - lastAt < STALL_MS) return;
    stalled = true;void pauseLongRadio();
  }, DOG_MS);
}

async function playFrom(start: number, token: number) {
  for (let i = start; i < queue.length; i++) {
    if (token !== run) return;
    index = i; between = false; mediaLoading=true;mediaPlaying=false;changed();
    let found: LongClip | null = null;
    try { found = await resolver(queue[i]); } catch { found = null; }
    if (token !== run) return;
    if (!found) continue; // no sound for this sentence: skip it
    try {
      const {sound} = await av().Sound.createAsync(found.source, {shouldPlay: false, rate, shouldCorrectPitch: true, pitchCorrectionQuality: speechPitch(), ...(found.volume !== undefined ? {volume: found.volume} : {})});
      if (token !== run) { await sound.unloadAsync().catch(() => {}); return; }
      clip = sound; clipFake = found.maxMs !== undefined;
      watch(sound, i, token, found.maxMs);
      const result=await sound.playAsync();
      if(token!==run)return;
      mediaPlaying=!!(result?.isLoaded&&result.isPlaying);mediaLoading=false;mediaError=null;changed();startDog(token);
      if(result&&(!result.isLoaded||(!result.isPlaying&&!result.isBuffering))){stalled=true;void pauseLongRadio()}
      return;
    } catch { await unloadClip();continue; } // a clip that will not load is skipped too
  }
  if (token === run) {if(start<queue.length)mediaError='녹음을 재생하지 못했어요. 다시 시작해 주세요.';run++;stopDog();status='idle';index=0;queue=[];between=false;stalled=false;keepFailed=false;mediaPlaying=false;mediaLoading=false;changed();await clearSounds();await setAlive(false)}
}

async function clearSounds(){await unloadClip();const old=keep;keep=null;await old?.unloadAsync().catch(()=>{})}

/** Starts the program from `from` (a tapped sentence, or 0). With no sentences it stays idle. */
export function startLongRadio(sentences: readonly LongSentence[], resolve: LongResolver, from = 0,
  keepalive: Source = require('../../assets/sounds/noise/white.m4a')) {
  if(!sentences.length)return stopLongRadio();
  const token=++run;stopDog();media?.clear();
  const program=longRadioPrograms().find(p=>p.sentences.some(s=>s===sentences[0]||!!s.audio&&s.audio===sentences[0]?.audio));
  mediaTitle=program?.title??'긴 라디오';mediaEpisode=program?.id??'긴 라디오';
  media=createRadioMediaControls('long-radio',{
    play:()=>mediaTransport(resumeLongRadio,'playing'),pause:()=>mediaTransport(pauseLongRadio,'paused'),
    next:()=>mediaTransport(()=>seekLongRadio(index+1),'playing'),previous:()=>mediaTransport(()=>seekLongRadio(index-1),'playing'),stop:()=>mediaTransport(stopLongRadio,'idle')});
  const mediaSession=media;
  queue = sentences; resolver = resolve; index = Math.min(Math.max(from, 0), sentences.length - 1); status = 'playing'; stalled = false; keepFailed = false;mediaPlaying=false;mediaLoading=true;mediaError=null;changed();
  return command(async()=>{
    try{await mediaSession.ready}catch{if(token===run){status='idle';mediaLoading=false;mediaError='이전 라디오를 멈추지 못했어요. 다시 시작해 주세요.';changed()}return}
    await clearSounds();if(token!==run)return;await setAlive(true);if(token!==run)return;
    try {
      const {sound}=await av().Sound.createAsync(keepalive,{shouldPlay:false,isLooping:true,volume:0});
      if(token!==run){await sound.unloadAsync().catch(()=>{});return}keep=sound;await keep.playAsync();
    }catch{if(token===run){keepFailed=true;changed()}}
    if(token===run)await playFrom(index,token);
  });
}

/** A sentence was tapped while a program is on (playing or paused): jump there and play. */
export function seekLongRadio(to: number) {
  if (status === 'idle' || to < 0 || to >= queue.length) return Promise.resolve();
  const token = ++run;
  stopDog();status = 'playing'; stalled = false;index=to;mediaPlaying=false;mediaLoading=true;mediaError=null;changed();
  return command(async()=>{if(token!==run)return;await setAlive(true);if(token!==run)return;await keep?.playAsync().catch(()=>{});await unloadClip();if(token===run)await playFrom(to,token)});
}

export function pauseLongRadio() {
  if (status !== 'playing') return Promise.resolve();
  const token=++run;stopDog();status='paused';mediaPlaying=false;mediaLoading=false;mediaError=null;changed();
  return command(async()=>{if(token!==run)return;await clip?.pauseAsync().catch(()=>{});await keep?.pauseAsync().catch(()=>{});await setAlive(false)});
}

/** Goes on from the same clip; a fake clip (ended by timer) or a pause in the gap plays the sentence / the next one again. */
export function resumeLongRadio() {
  if (status !== 'paused') return Promise.resolve();
  const token = ++run;
  const reload = stalled; stalled = false;
  status = 'playing';mediaPlaying=false;mediaLoading=true;mediaError=null;changed();
  return command(async()=>{
    if(token!==run)return;await setAlive(true);if(token!==run)return;await keep?.playAsync().catch(()=>{});if(token!==run)return;
    if(clip&&!between&&!clipFake&&!reload){
      watch(clip,index,token);
      try{const result=await clip.playAsync();if(token===run){mediaPlaying=!!(result?.isLoaded&&result.isPlaying);mediaLoading=false;changed();startDog(token);if(result&&(!result.isLoaded||(!result.isPlaying&&!result.isBuffering))){stalled=true;void pauseLongRadio()}}return}catch{/* reload current sentence */}
    }
    await unloadClip();if(token===run)await playFrom(between?index+1:index,token);
  });
}

export function stopLongRadio() {
  const token=++run;stopDog();stalled = false; keepFailed = false;
  const wasOn = status !== 'idle' || keep !== null;
  status = 'idle'; index = 0; queue = []; between = false;mediaPlaying=false;mediaLoading=false;mediaError=null;media?.clear();media=null;changed();
  return command(async()=>{if(token!==run)return;await clearSounds();if(wasOn)await setAlive(false);else setRadioKeepsAudioAlive(false)});
}

/** The fake sound for the test period: the quiet noise file, cut short per sentence. */
export const fakeLongResolver: LongResolver = () => ({source: require('../../assets/sounds/noise/white.m4a'), maxMs: FAKE_SENTENCE_MS, volume: 0.15});
/** The bundled sentence files (assets/radio): `sentence.audio` is the key, e.g. "ep01/014". */
// 링크 라디오 문장 음성은 기기 문서 폴더의 파일(file://)이다.
export const realLongResolver: LongResolver = s => { if (s.audio?.startsWith('file:')) return {source: {uri: s.audio}}; const source = s.audio ? longRadioAudio[s.audio] : undefined; return source === undefined ? null : {source}; };

/** CEO exact rates. Serialize with clip transitions, preserve pitch, and use the same rate on subsequent clips. */
export const LONG_RATES = [1, 1.25, 1.5, 1.75, 2] as const;
export function setLongRate(value: number) {
  if(!(LONG_RATES as readonly number[]).includes(value))return Promise.resolve();
  return command(async()=>{
    const previous=rate;rate=value;
    try{await clip?.setRateAsync(value,true,speechPitch())}catch{rate=previous;mediaError='배속을 바꾸지 못했어요. 다시 선택해 주세요.'}
    changed();
  });
}

/** One word recording from the deck (already bundled), played once from the word sheet. Not part of the radio; the sheet only offers it while the radio is idle. */
export async function playWordSound(source: Source) {
  try {
    await av().setAudioModeAsync(playbackAudioMode()).catch(() => {});
    const {sound} = await av().Sound.createAsync(source, {shouldPlay: true});
    sound.setOnPlaybackStatusUpdate(s => { if (s.isLoaded ? s.didJustFinish : !!s.error) { sound.setOnPlaybackStatusUpdate(null); void sound.unloadAsync().catch(() => {}); } });
  } catch { /* a word that will not play is just silent */ }
}
