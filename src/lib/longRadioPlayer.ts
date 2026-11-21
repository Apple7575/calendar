import type {Audio as AudioType} from 'expo-av';
import {longRadioAudio} from '../../assets/radio/longRadioAudio';
import {FAKE_SENTENCE_MS, longRadioPrograms, type LongSentence} from './longRadio';
import {playbackAudioMode, setRadioKeepsAudioAlive} from './focusNoise';
import {createRadioMediaControls,type RadioMediaSession} from './radioMediaControls';
import {isLinkAudio,linkAudioUri} from './linkRadio';
import {isKoAudio,koAudioUri,koBundledAudio} from './koRadio';
import {KO_BUNDLED_EPISODES} from '../../assets/radio/ko/koRadioEpisodes';
import {previousAction} from './radioPrevious';

/**
 * BL-124: the long radio player. One program = sentences, one sound file per sentence, played one after another
 * (Task R: the next one is loaded while this one plays, so it starts with no gap). Tapping a sentence plays from there. Same screen-off trick as the commute radio (BL-77):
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
/** Task R: still loading (or between sentences) this long = stuck. Try the sentence once more, then skip it. */
export const LOAD_STUCK_MS = 3000;
/** Task R: buffering may hold the stall watch back for at most this long. */
export const BUFFER_GRACE_MS = 4000;
/** Task R: this close to the end, the sentence counts as ended even when the finish event never comes. */
export const END_SLACK_MS = 300;
/** How long to wait at the end for the real finish event before moving on by position. */
const END_WAIT_MS = 800;
const DOG_MS = 500;
const av = (): typeof AudioType => require('expo-av').Audio;
/** Keep the voice's pitch when the speed changes: iOS otherwise defaults to Varispeed (faster = higher, like a sped-up record). Spectral (High) is the best algorithm for speech. */
export const speechPitch=()=>av().PitchCorrectionQuality?.High;

let status: LongRadioStatus = 'idle', index = 0, queue: readonly LongSentence[] = [], resolver: LongResolver = () => null;
let rate = 1, stalled = false, keepFailed = false, lastAt = 0, lastPos = -1, dog: ReturnType<typeof setInterval> | null = null;
/** Task R watch state: clip length, when buffering began, when the current load began (0 = not loading), the sentence already retried once. */
let lastDur = 0, bufferSince = 0, loadingSince = 0, retried = -1, moved = false;
/** Watchdog skips in a row (reset by real progress or a user action), and when the silent loop was last retried. */
let skips = 0, keepRetryAt = 0;
/** ⏮ 판단용: 지금 문장에서 들은 자리(ms). 가짜 소리는 위치를 알려 주지 않아 재생 시작 시각(fakeAt)으로 잰다. */
let clipPos = 0, clipDur = 0, fakeAt = 0;
/** Why the program last stopped: 'finished' = played to the end; 'failed' = nothing more would play; 'stuck' = the watchdog gave up (paused, not finished). null while on. */
export type LongRadioEndReason = 'finished' | 'failed' | 'stuck' | null;
let endReason: LongRadioEndReason = null;
/** Task R: the watchdog skips at most this many stuck sentences in a row, then pauses with an error. */
export const MAX_DOG_SKIPS = 2;
/** Task R: the silent loop is retried at most once per this long. */
export const KEEP_RETRY_MS = 30000;
let clip: AudioType.Sound | null = null, clipFake = false, keep: AudioType.Sound | null = null, keepSource: Source | null = null, between = false, run = 0;
const listeners = new Set<() => void>();
let commands:Promise<void>=Promise.resolve(),media:RadioMediaSession|null=null;
let playedAny=false,mediaPlaying=false,mediaLoading=false,mediaError:string|null=null,mediaTitle='긴 라디오',mediaEpisode='긴 라디오';
function command(task:()=>Promise<void>){const work=commands.catch(()=>{}).then(task);commands=work;return work}

// ---- Task R: transition log. Memory only (last 200 lines), never sent anywhere. Read with longRadioLog(). ----
const LOG_MAX = 200;
const logLines: string[] = [];
let logPrev = 0;
const pad = (n: number, width = 2) => String(n).padStart(width, '0');
function note(event: string, detail = '') {
  const now = Date.now(), d = new Date(now), gap = logPrev ? now - logPrev : 0; logPrev = now;
  logLines.push(`${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)} +${gap}ms ${event} @${index}${detail ? ` ${detail}` : ''}`);
  if (logLines.length > LOG_MAX) logLines.splice(0, logLines.length - LOG_MAX);
}
/** Oldest first. Each line: clock time, ms since the line before, event, current sentence index (@n), detail. */
export const longRadioLog = (): readonly string[] => logLines.slice();
export const longRadioLogText = () => logLines.join('\n');

// ---- Task R: cancellable waits. A new token lets every await on the old one go at once, so a hung load never blocks the queue. ----
const CANCELLED = Symbol('cancelled');
type Gate = {promise: Promise<typeof CANCELLED>; open: () => void};
const gate = (): Gate => { let open!: () => void; const promise = new Promise<typeof CANCELLED>(r => { open = () => r(CANCELLED); }); return {promise, open}; };
let cancelGate = gate();
/** Every invalidation (seek, pause, stop, start, retry, end) goes through here: new token, old waits released, preloaded next sound unloaded. */
function bump() { run++; cancelGate.open(); cancelGate = gate(); dropPrepared(); return run; }
/** Waits for `work` unless the token changes first. If it changes, a late result goes to `late` (to unload a sound nobody will play). */
async function until<T>(work: Promise<T>, token: number, late?: (value: T) => void): Promise<T | typeof CANCELLED> {
  let lost = token !== run;
  const kept = work.then(value => { if (lost) late?.(value); return value; });
  if (lost) { kept.catch(() => {}); return CANCELLED; }
  const cancelled = cancelGate.promise.then((): typeof CANCELLED => { lost = true; return CANCELLED; });
  return Promise.race([kept, cancelled]) as Promise<T | typeof CANCELLED>;
}
/** Waits at most `ms` for native cleanup, so a stuck pause/unload cannot block the next sentence. */
const settle = (work: unknown, ms = 1000) => new Promise<'ok' | 'fail' | 'timeout'>(done => {
  const timer = setTimeout(() => done('timeout'), ms);
  Promise.resolve(work).then(() => { clearTimeout(timer); done('ok'); }, () => { clearTimeout(timer); done('fail'); });
});
const soft = async (work: unknown, ms = 1000) => { await settle(work, ms); };
const quiet = (sound: AudioType.Sound) => { try { sound.setOnPlaybackStatusUpdate(null); } catch { /* already gone */ } void Promise.resolve().then(() => sound.unloadAsync()).catch(() => {}); };

// ---- Task R: the next sentence, loaded (paused, current speed) while this one plays. ----
type Prepared = {sound: AudioType.Sound; at: number; token: number; rate: number};
let prepared: Prepared | null = null, preparing: {at: number; token: number; rate: number; promise: Promise<Prepared | null>} | null = null, prepGen = 0, prepTried = '';
function dropPrepared() {
  prepGen++; preparing = null; prepTried = '';
  const old = prepared; prepared = null;
  if (old) { note('prep-drop', `#${old.at}`); quiet(old.sound); }
}
function prepareNext(at: number, token: number) {
  const next = at + 1;
  if (token !== run || status !== 'playing' || clipFake || between || next >= queue.length) return;
  const key = `${token}:${next}:${rate}`;
  if (prepTried === key) return;
  if (prepared || preparing) dropPrepared();
  prepTried = key;
  const gen = prepGen, speed = rate, sentence = queue[next];
  note('prep-start', `#${next}`);
  const promise = (async (): Promise<Prepared | null> => {
    let found: LongClip | null = null;
    try { found = await resolver(sentence); } catch { found = null; }
    if (gen !== prepGen || token !== run) return null;
    if (!found || found.maxMs !== undefined) { note('prep-none', `#${next}`); return null; } // no sound / fake: the old way
    try {
      const {sound} = await av().Sound.createAsync(found.source, clipOptions(found, speed));
      if (gen !== prepGen || token !== run) { quiet(sound); return null; }
      prepared = {sound, at: next, token, rate: speed}; note('prep-ready', `#${next}`);
      return prepared;
    } catch { if (gen === prepGen) note('prep-fail', `#${next}`); return null; }
  })();
  preparing = {at: next, token, rate: speed, promise};
}
/** The preload for `next`, if there is one for this token and speed. Resolves null when it failed or was dropped meanwhile. */
function takeNext(next: number, token: number): Promise<Prepared | null> | null {
  const p = preparing;
  if (!p || p.at !== next || p.token !== token || p.rate !== rate) return null;
  preparing = null;
  const gen = prepGen;
  return p.promise.then(found => {
    if (!found || prepared !== found || gen !== prepGen) return null;
    prepared = null; return found;
  });
}
const clipOptions = (found: LongClip, speed: number) => ({shouldPlay: false, rate: speed, shouldCorrectPitch: true, pitchCorrectionQuality: speechPitch(), progressUpdateIntervalMillis: 250, ...(found.volume !== undefined ? {volume: found.volume} : {})});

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
/** starting: 회차를 막 시작해 아직 한 문장도 소리 나지 않은 채 불러오는 중. 문장이 넘어갈 때의 짧은 loading과 가른다(화면의 "불러오는 중"은 이것만 보인다). */
export type LongRadioSnapshot = {status: LongRadioStatus; index: number; total: number; sentence: LongSentence | null; stalled: boolean; keepFailed: boolean; rate: number;loading:boolean;starting:boolean;error:string|null;endReason:LongRadioEndReason};
let snapshot: LongRadioSnapshot = {status, index, total: 0, sentence: null, stalled, keepFailed, rate,loading:mediaLoading,starting:false,error:mediaError,endReason};
function pushMedia(){media?.update({status,playing:mediaPlaying,loading:mediaLoading,title:mediaTitle,episode:`${mediaEpisode} · ${index+1}/${queue.length}`,index,total:queue.length,rate})}
/** 잠금화면 제목을 실제 회차로(링크 라디오처럼 기본 목록에 없는 회차). 화면 알림은 보내지 않는다. */
export function setLongRadioMediaTitle(title:string,episode:string){if(title===mediaTitle&&episode===mediaEpisode)return;mediaTitle=title;mediaEpisode=episode;pushMedia()}
function changed() {
  snapshot = {status, index, total: queue.length, sentence: queue[index] ?? null, stalled, keepFailed, rate,loading:mediaLoading,starting:mediaLoading&&!playedAny&&status==='playing',error:mediaError,endReason};
  pushMedia();
  for (const fn of listeners) fn();
}
export const longRadioState = () => snapshot;
export function subscribeLongRadio(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

async function setAlive(value: boolean) {
  setRadioKeepsAudioAlive(value);
  await soft(av().setAudioModeAsync({...playbackAudioMode(),...(value?{interruptionModeIOS:1}:{})}), 2000);
}
async function unloadClip() {
  const old = clip; clip = null; clipFake = false; mediaPlaying=false;
  if (old) { old.setOnPlaybackStatusUpdate(null);await soft(old.pauseAsync());await soft(old.unloadAsync()); }
}
/** Task R: the silent loop failed earlier (keepFailed). Before the next sentence, set the audio mode again and try the loop once more. */
async function ensureKeep(token: number) {
  if (!keepFailed || !keepSource || token !== run) return;
  if (keepRetryAt && Date.now() - keepRetryAt < KEEP_RETRY_MS) return;
  keepRetryAt = Date.now();
  note('keep-retry');
  await setAlive(true); if (token !== run) return;
  try {
    const made = await until(av().Sound.createAsync(keepSource, {shouldPlay: false, isLooping: true, volume: 0}), token, ({sound}) => quiet(sound));
    if (made === CANCELLED) return;
    if (token !== run) { quiet(made.sound); return; }
    const old = keep; keep = made.sound; if (old) quiet(old);
    const played = await settle(keep.playAsync(), 1500);
    if (played !== 'ok') { note('keep-failed', played); return; }
    keepFailed = false; note('keep-ok'); changed();
  } catch { note('keep-failed'); }
}

/** A clip ended (or broke): unload it and play the next sentence — the preloaded one at once, otherwise after the short gap. Only once per clip. */
function advance(sound: AudioType.Sound, at: number, token: number, why: string) {
  if (token !== run || clip !== sound) return;
  note('end', why);
  between = true;mediaPlaying=false;mediaLoading=true;loadingSince=Date.now();changed();
  void unloadClip();
  const ready = takeNext(at + 1, token);
  if (ready) {
    void command(async () => {
      await ensureKeep(token);
      const found = await until(ready, token, late => { if (late) quiet(late.sound); });
      if (found === CANCELLED) return;
      if (token !== run) { if (found) quiet(found.sound); return; }
      if (found) await playPrepared(found, token); else { note('prep-missed', `#${at + 1}`); await playFrom(at + 1, token); }
    });
    return;
  }
  setTimeout(() => { if (token !== run) return; note('gap-timer'); void command(async () => { await ensureKeep(token); if (token === run) await playFrom(at + 1, token); }); }, LONG_GAP_MS);
}
function watch(sound: AudioType.Sound, at: number, token: number, maxMs?: number) {
  if (maxMs !== undefined) { setTimeout(() => { if (clip === sound) advance(sound, at, token, 'timer'); }, maxMs); return; }
  lastAt = Date.now(); lastPos = -1; lastDur = 0; bufferSince = 0; moved = false;
  sound.setOnPlaybackStatusUpdate(s => {
    if(token!==run||clip!==sound||status!=='playing')return;
    if (!s.isLoaded) { if (s.error) advance(sound, at, token, `error ${String(s.error).slice(0, 60)}`); return; }
    // 상태 알림은 1초에 4번 온다. 재생·불러오기 표시가 실제로 바뀔 때만 알린다(화면 다시 그리기 줄이기).
    if(typeof s.isPlaying==='boolean'){const wasPlaying=mediaPlaying,wasLoading=mediaLoading;mediaPlaying=s.isPlaying;if(s.isPlaying||s.isBuffering||!mediaLoading)mediaLoading=!!s.isBuffering;if(mediaPlaying!==wasPlaying||mediaLoading!==wasLoading)changed()}
    const now = Date.now(), pos = s.positionMillis;
    if (typeof s.durationMillis === 'number' && s.durationMillis > 0) { lastDur = s.durationMillis; clipDur = s.durationMillis; }
    if (pos !== lastPos) {
      if (loadingSince && pos > 0) { note('first-pos', `${pos}ms`); loadingSince = 0; retried = -1; }
      if (pos > 0) { moved = true; skips = 0; }
      lastPos = pos; lastAt = now; bufferSince = 0; if (pos >= 0) clipPos = pos;
    } else if (s.isBuffering) {
      // Buffering counts as progress only for a while: a load that never starts must still be caught.
      if (!bufferSince) bufferSince = now;
      if (now - bufferSince <= BUFFER_GRACE_MS) lastAt = now;
    }
    if (s.didJustFinish) { advance(sound, at, token, 'finish'); return; }
    if (moved && lastDur && lastDur - pos <= END_SLACK_MS && !s.isPlaying && !s.isBuffering && s.shouldPlay !== false) { advance(sound, at, token, `stopped-at-end pos=${pos} dur=${lastDur}`); return; }
    if(!mediaLoading&&!s.isPlaying&&!s.isBuffering&&s.shouldPlay===false){void pauseLongRadio();return}
    if (s.isPlaying && pos > 0) prepareNext(at, token);
  });
}

function stopDog() { if (dog) { clearInterval(dog); dog = null; } }
/**
 * Checks every DOG_MS while playing. Stuck loading (or between sentences) over LOAD_STUCK_MS: try that sentence once more, then skip it.
 * At the end with no finish event: move on. A real clip not moving for STALL_MS mid-sentence (call, alarm): pause and say so.
 */
function startDog(token: number) {
  stopDog();
  dog = setInterval(() => {
    if (token !== run) { stopDog(); return; }
    if (status !== 'playing') return;
    const now = Date.now();
    if (loadingSince && now - loadingSince > LOAD_STUCK_MS) { recover(); return; }
    if (!clip || clipFake || between || loadingSince) return;
    if (lastDur && lastPos >= 0 && lastDur - lastPos <= END_SLACK_MS && now - lastAt >= END_WAIT_MS) { advance(clip, index, token, `dog-end pos=${lastPos} dur=${lastDur}`); return; }
    if (now - lastAt < STALL_MS) return;
    note('dog-stall', `pos=${lastPos} dur=${lastDur}`); stalled = true;void pauseLongRadio();
  }, DOG_MS);
}
function recover() {
  const target = between ? index + 1 : index;
  if (retried !== target) { retried = target; note('dog-retry', `#${target}`); restart(target); return; }
  retried = -1;
  // Never skip forever, and never end the program by skipping past the last sentence: that is not a real finish.
  if (skips >= MAX_DOG_SKIPS || target + 1 >= queue.length) { giveUp(target); return; }
  skips++; note('dog-skip', `#${target} (${skips}/${MAX_DOG_SKIPS})`); restart(target + 1);
}
/** The watchdog stops trying: paused on the stuck sentence with a notice. Resume loads it again. */
function giveUp(at: number) {
  const token = bump(); stopDog();
  note('dog-give-up', `#${at}`);
  status = 'paused'; stalled = true; endReason = 'stuck'; index = at; between = false; skips = 0; loadingSince = 0;
  mediaPlaying = false; mediaLoading = false; mediaError = '소리를 불러오지 못해 멈췄어요. 이어 듣기를 눌러 주세요.'; changed();
  void command(async () => { if (token !== run) return; await unloadClip(); await soft(keep?.pauseAsync()); if (token === run) await setAlive(false); });
}
/** Like a seek, but from the watchdog: drops whatever load is hanging and starts `to`. */
function restart(to: number) {
  const token = bump();
  stalled = false; between = false; mediaPlaying = false; mediaLoading = true; mediaError = null; loadingSince = Date.now(); changed();
  startDog(token);
  void command(async () => { if (token !== run) return; await unloadClip(); if (token === run) await playFrom(to, token); });
}

/** Plays `sound` (already set as `clip`). false = it would not play; the caller moves on. */
async function playClip(sound: AudioType.Sound, at: number, token: number, maxMs?: number): Promise<boolean> {
  watch(sound, at, token, maxMs);
  try {
    const result = await until(sound.playAsync(), token);
    if (result === CANCELLED || token !== run) return true;
    note('play', result ? (result.isLoaded ? `playing=${result.isPlaying} buffering=${result.isBuffering}` : 'not-loaded') : 'sent');
    if (maxMs !== undefined) { loadingSince = 0; fakeAt = Date.now(); clipDur = maxMs; } // a fake clip never reports a position
    playedAny=true;mediaPlaying=!!(result?.isLoaded&&result.isPlaying);mediaLoading=false;mediaError=null;changed();startDog(token);
    if(result&&(!result.isLoaded||(!result.isPlaying&&!result.isBuffering))){note('play-stopped');stalled=true;void pauseLongRadio()}
    return true;
  } catch {
    if (token !== run) return true;
    note('play-fail', `#${at}`); if (clip === sound) await unloadClip(); return false;
  }
}
async function playPrepared(p: Prepared, token: number) {
  if (token !== run) { quiet(p.sound); return; }
  index = p.at; between = false; clipPos = 0; clipDur = 0; fakeAt = 0; mediaLoading = true; mediaPlaying = false; changed();
  note('next-ready', `#${p.at}`);
  clip = p.sound; clipFake = false;
  if (await playClip(p.sound, p.at, token)) return;
  if (token === run) await playFrom(p.at, token); // the preloaded one would not play: load it the old way
}

async function playFrom(start: number, token: number) {
  for (let i = start; i < queue.length; i++) {
    if (token !== run) return;
    index = i; between = false; clipPos = 0; clipDur = 0; fakeAt = 0; mediaLoading=true;mediaPlaying=false;loadingSince=Date.now();changed();
    note('load', `#${i}`);
    let found: LongClip | null = null;
    try { const r = await until(Promise.resolve(resolver(queue[i])), token); if (r === CANCELLED) return; found = r; } catch { found = null; }
    if (token !== run) return;
    if (!found) { note('no-sound', `#${i}`); continue; } // no sound for this sentence: skip it
    let sound: AudioType.Sound;
    try {
      const made = await until(av().Sound.createAsync(found.source, clipOptions(found, rate)), token, ({sound: late}) => { note('late-load', `#${i}`); quiet(late); });
      if (made === CANCELLED) return;
      sound = made.sound;
    } catch { if (token !== run) return; note('load-fail', `#${i}`); continue; } // a clip that will not load is skipped too
    if (token !== run) { quiet(sound); return; }
    note('loaded', `#${i}`);
    clip = sound; clipFake = found.maxMs !== undefined;
    if (await playClip(sound, i, token, found.maxMs)) return;
    if (token !== run) return;
  }
  if (token === run) {const failed=start<queue.length&&!playedAny;endReason=failed?'failed':'finished';if(failed)mediaError='녹음을 재생하지 못했어요. 다시 시작해 주세요.';note('end-of-program',endReason);bump();stopDog();status='idle';index=0;queue=[];between=false;stalled=false;keepFailed=false;loadingSince=0;mediaPlaying=false;mediaLoading=false;changed();await clearSounds();await setAlive(false)}
}

async function clearSounds(){await unloadClip();const old=keep;keep=null;if(old)await soft(old.unloadAsync())}

/** Starts the program from `from` (a tapped sentence, or 0). With no sentences it stays idle. */
export function startLongRadio(sentences: readonly LongSentence[], resolve: LongResolver, from = 0,
  keepalive: Source = require('../../assets/sounds/noise/white.m4a')) {
  if(!sentences.length)return stopLongRadio();
  const token=bump();stopDog();media?.clear();
  const program=longRadioPrograms().find(p=>p.sentences.some(s=>s===sentences[0]||!!s.audio&&s.audio===sentences[0]?.audio));
  mediaTitle=program?.title??'긴 라디오';mediaEpisode=program?.id??'긴 라디오';
  media=createRadioMediaControls('long-radio',{
    play:()=>mediaTransport(resumeLongRadio,'playing'),pause:()=>mediaTransport(pauseLongRadio,'paused'),
    next:()=>mediaTransport(()=>seekLongRadio(index+1),'playing'),previous:()=>mediaTransport(previousLongRadio,'playing'),stop:()=>mediaTransport(stopLongRadio,'idle')});
  const mediaSession=media;
  queue = sentences; resolver = resolve; keepSource = keepalive; playedAny = false; retried = -1; skips = 0; keepRetryAt = 0; endReason = null; loadingSince = 0; clipPos = 0; clipDur = 0; fakeAt = 0; index = Math.min(Math.max(from, 0), sentences.length - 1); status = 'playing'; stalled = false; keepFailed = false;between=false;mediaPlaying=false;mediaLoading=true;mediaError=null;changed();
  note('start', `${sentences.length} sentences`);
  return command(async()=>{
    try{if(await until(mediaSession.ready,token)===CANCELLED)return}catch{if(token===run){status='idle';mediaLoading=false;mediaError='이전 라디오를 멈추지 못했어요. 다시 시작해 주세요.';changed()}return}
    await clearSounds();if(token!==run)return;await setAlive(true);if(token!==run)return;
    try {
      const made=await until(av().Sound.createAsync(keepalive,{shouldPlay:false,isLooping:true,volume:0}),token,({sound})=>quiet(sound));
      if(made===CANCELLED)return;
      if(token!==run){quiet(made.sound);return}keep=made.sound;if(await settle(keep.playAsync(),1500)!=='ok')throw Error('keepalive did not start');
    }catch{if(token===run){keepFailed=true;note('keep-failed');changed()}}
    if(token===run){startDog(token);await playFrom(index,token)}
  });
}

/** A sentence was tapped (or next/previous) while a program is on (playing or paused): drop any pending load, jump there and play. */
export function seekLongRadio(to: number) {
  if (status === 'idle' || to < 0 || to >= queue.length) return Promise.resolve();
  const token = bump();
  status = 'playing'; stalled = false;between=false;retried=-1;skips=0;endReason=null;index=to;clipPos=0;clipDur=0;fakeAt=0;loadingSince=Date.now();mediaPlaying=false;mediaLoading=true;mediaError=null;changed();
  note('seek', `#${to}`);startDog(token);
  return command(async()=>{if(token!==run)return;await setAlive(true);if(token!==run)return;await soft(keep?.playAsync());await unloadClip();if(token===run)await playFrom(to,token)});
}

/** 지금 문장에서 들은 시간(ms). 문장 사이·불러오는 중이면 0(막 시작한 셈). 멈춰 있으면 멈춘 자리. */
export function longRadioElapsedMs(now = Date.now()) {
  if (status === 'idle' || between) return 0;
  if (clipFake) return fakeAt ? Math.max(0, now - fakeAt) : clipPos;
  return Math.max(0, clipPos);
}
/**
 * #LJ2AU 진행 막대·시간용: 지금 문장에서 들은 비율 0..1. 문장이 끝나 다음을 부르는 사이는 1(뒤로 튀지 않게),
 * 길이를 아직 모르면 0. 화면이 재생 중에 짧은 간격으로 읽는다(위치마다 알림을 보내지 않아 다시 그리기를 늘리지 않는다).
 */
export function longRadioClipFraction(now = Date.now()) {
  if (status === 'idle') return 0;
  if (between) return 1;
  if (!(clipDur > 0)) return 0;
  return Math.min(Math.max(longRadioElapsedMs(now) / clipDur, 0), 1);
}
/** ⏮ (전체 플레이어·잠금화면 공통): 2초 넘게 들었으면 지금 문장 처음부터, 아니면 이전 문장. 첫 문장이면 처음부터. */
export function previousLongRadio() {
  if (status === 'idle') return Promise.resolve();
  const {kind, to} = previousAction(longRadioElapsedMs(), index);
  note('previous', `${kind} #${to}`);
  return seekLongRadio(to);
}

export function pauseLongRadio() {
  if (status !== 'playing') return Promise.resolve();
  if (clipFake && fakeAt) { clipPos = Date.now() - fakeAt; fakeAt = 0; }
  const token=bump();stopDog();status='paused';loadingSince=0;mediaPlaying=false;mediaLoading=false;mediaError=null;changed();
  note('pause');
  return command(async()=>{if(token!==run)return;await soft(clip?.pauseAsync(),2000);await soft(keep?.pauseAsync());await setAlive(false)});
}

/** Goes on from the same clip; a fake clip (ended by timer) or a pause in the gap plays the sentence / the next one again. */
export function resumeLongRadio() {
  if (status !== 'paused') return Promise.resolve();
  const token = bump();
  const reload = stalled; stalled = false;
  status = 'playing';retried=-1;skips=0;endReason=null;loadingSince=0;mediaPlaying=false;mediaLoading=true;mediaError=null;changed();
  note('resume', reload ? 'reload' : '');startDog(token);
  return command(async()=>{
    if(token!==run)return;await setAlive(true);if(token!==run)return;await soft(keep?.playAsync());if(token!==run)return;
    if(clip&&!between&&!clipFake&&!reload){
      watch(clip,index,token);
      try{const result=await until(clip.playAsync(),token);if(result===CANCELLED)return;if(token===run){mediaPlaying=!!(result?.isLoaded&&result.isPlaying);mediaLoading=false;changed();startDog(token);if(result&&(!result.isLoaded||(!result.isPlaying&&!result.isBuffering))){stalled=true;void pauseLongRadio()}}return}catch{/* reload current sentence */}
    }
    await unloadClip();if(token===run)await playFrom(between?index+1:index,token);
  });
}

export function stopLongRadio() {
  const token=bump();stopDog();stalled = false; keepFailed = false;loadingSince=0;retried=-1;skips=0;endReason=null;
  const wasOn = status !== 'idle' || keep !== null;
  if (wasOn) note('stop');
  status = 'idle'; index = 0; queue = []; between = false;mediaPlaying=false;mediaLoading=false;mediaError=null;media?.clear();media=null;changed();
  return command(async()=>{if(token!==run)return;await clearSounds();if(wasOn)await setAlive(false);else setRadioKeepsAudioAlive(false)});
}

/** The fake sound for the test period: the quiet noise file, cut short per sentence. */
export const fakeLongResolver: LongResolver = () => ({source: require('../../assets/sounds/noise/white.m4a'), maxMs: FAKE_SENTENCE_MS, volume: 0.15});
const documentDirectory = (): string | null => { try { return (require('expo-file-system/legacy') as {documentDirectory?: string | null}).documentDirectory ?? null; } catch { return null; } };
/** The bundled sentence files (assets/radio): `sentence.audio` is the key, e.g. "ep01/014". */
// 링크 라디오 문장 음성은 기기 문서 폴더의 파일이다. 저장은 문서 폴더 기준 이름(link-radio/…)이고, 재생 때 지금 문서 폴더로 경로를 만든다.
let koAudioMap: Record<string, number> | null = null;
const koAudio = () => koAudioMap ??= koBundledAudio(KO_BUNDLED_EPISODES);
export const realLongResolver: LongResolver = s => {
  if (isLinkAudio(s.audio)) { const uri = linkAudioUri(s.audio, documentDirectory()); return uri ? {source: {uri}} : null; }
  // 한국어 라디오: 기기에서 만든 회차(ko-radio/…)는 문서 폴더 파일, 번들 회차("ko-habit-01/s001")는 앱에 든 파일.
  if (isKoAudio(s.audio)) { const uri = koAudioUri(s.audio, documentDirectory()); return uri ? {source: {uri}} : null; }
  const source = s.audio ? longRadioAudio[s.audio] ?? koAudio()[s.audio] : undefined; return source === undefined ? null : {source};
};

/** CEO exact rates. Serialize with clip transitions, preserve pitch, and use the same rate on subsequent clips. */
export const LONG_RATES = [1, 1.25, 1.5, 1.75, 2] as const;
export function setLongRate(value: number) {
  if(!(LONG_RATES as readonly number[]).includes(value))return Promise.resolve();
  return command(async()=>{
    const previous=rate;rate=value;dropPrepared();note('rate',`${value}`);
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
