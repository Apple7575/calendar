const mockSounds:any[]=[];
let mockLoadDelay:{promise:Promise<void>;resolve:()=>void}|null=null;
const mockCreateErrors=new Set<string>();
const deferred=()=>{let resolve!:()=>void;const promise=new Promise<void>(r=>resolve=r);return {promise,resolve}};
jest.mock('expo-av',()=>({Audio:{PitchCorrectionQuality:{High:'spectral'},setAudioModeAsync:jest.fn(async()=>{}),Sound:{createAsync:jest.fn(async(source:any,status:any)=>{
 if(mockCreateErrors.has(source))throw Error('decode failed');
 if(source==='a-word')await mockLoadDelay?.promise;
 const sound:any={source,playing:!!status.shouldPlay,listener:null,status,pauseDelay:null,playError:false,
  pauseAsync:jest.fn(async()=>{await sound.pauseDelay?.promise;sound.playing=false}),playAsync:jest.fn(async()=>{if(sound.playError)throw Error('interrupted');sound.playing=true}),
  unloadAsync:jest.fn(async()=>{sound.playing=false}),setOnPlaybackStatusUpdate:(fn:any)=>sound.listener=fn,setRateAsync:jest.fn(async()=>{})};mockSounds.push(sound);return {sound};
})}}}));
jest.mock('../lib/studyAudio',()=>({resolveStudyAudio:(note:any,kind:string)=>note.ID+'-'+kind}));
jest.mock('../lib/remoteStudyAudio',()=>({cachedRemoteAudio:async()=>null}));
import {startRadio,pauseRadio,resumeRadio,stopRadio,radioState,setRadioRate,RADIO_STALL_MS} from '../lib/commuteRadioPlayer';
import {playbackAudioMode,setRadioKeepsAudioAlive} from '../lib/focusNoise';
import {Audio} from 'expo-av';
const steps:any[]=[{wordId:'a',noteId:'a',kind:'word',front:'a'}],notes:any=new Map([['a',{ID:'a'}]]);
const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
beforeEach(()=>{mockSounds.length=0;mockLoadDelay=null;mockCreateErrors.clear();jest.clearAllMocks()});
afterEach(async()=>{mockLoadDelay?.resolve();await stopRadio();setRadioKeepsAudioAlive(false)});
test('a delayed pause cannot finish after resume and silence a playing snapshot',async()=>{
 await startRadio(steps,notes,'keepalive');const clip=mockSounds.find(s=>s.source==='a-word');clip.pauseDelay=deferred();
 const paused=pauseRadio();await tick();const resumed=resumeRadio();await tick();
 clip.pauseDelay.resolve();await Promise.all([paused,resumed]);
 expect(radioState().status).toBe('playing');expect(clip.playing).toBe(true);expect(playbackAudioMode().staysActiveInBackground).toBe(true);
});
test('failed resume cannot leave a silent playing snapshot',async()=>{
 await startRadio(steps,notes,'keepalive');await pauseRadio();const clip=mockSounds.find(s=>s.source==='a-word');clip.playError=true;
 await resumeRadio();expect(radioState().status==='paused'||mockSounds.some(s=>s.source==='a-word'&&s.playing)).toBe(true);
});
test('pause during a pending load prevents obsolete autoplay and can resume',async()=>{
 mockLoadDelay=deferred();const started=startRadio(steps,notes,'keepalive');await tick();const paused=pauseRadio();mockLoadDelay.resolve();await Promise.all([started,paused]);
 expect(radioState().status).toBe('paused');expect(mockSounds.some(s=>s.playing)).toBe(false);
 await resumeRadio();expect(radioState().status).toBe('playing');expect(mockSounds.filter(s=>s.source==='a-word').some(s=>s.playing)).toBe(true);
 expect(mockSounds.filter(s=>s.source==='a-word').every(s=>s.status.shouldPlay===false)).toBe(true);
});
test('long-radio release and commute release do not clear the other owner',async()=>{
 setRadioKeepsAudioAlive(true);await startRadio(steps,notes,'keepalive');setRadioKeepsAudioAlive(false);
 expect(playbackAudioMode().staysActiveInBackground).toBe(true);
 setRadioKeepsAudioAlive(true);await stopRadio();expect(playbackAudioMode().staysActiveInBackground).toBe(true);
 setRadioKeepsAudioAlive(false);expect(playbackAudioMode().staysActiveInBackground).toBe(false);
});
test('rate changes the current clip and is applied to subsequent loads, invalid rates are ignored',async()=>{
 await setRadioRate(1.2);await startRadio(steps,notes,'keepalive');const clip=mockSounds.find(s=>s.source==='a-word');expect(clip.status).toMatchObject({rate:1.2,shouldCorrectPitch:true});
 await setRadioRate(1.5);expect(clip.setRateAsync).toHaveBeenCalledWith(1.5,true,'spectral');await setRadioRate(99);expect(radioState().rate).toBe(1.5);
 // #SB23B: 1.75배·2배도 고를 수 있다(그 위는 여전히 무시).
 await setRadioRate(1.75);expect(clip.setRateAsync).toHaveBeenLastCalledWith(1.75,true,'spectral');await setRadioRate(2);expect(radioState().rate).toBe(2);await setRadioRate(2.5);expect(radioState().rate).toBe(2);await setRadioRate(1);
});
test('native interruption updates the snapshot instead of leaving a silent playing label',async()=>{
 await startRadio(steps,notes,'keepalive');const clip=mockSounds.find(s=>s.source==='a-word');clip.listener({isLoaded:true,isPlaying:false,isBuffering:false,shouldPlay:false});await tick();
 expect(radioState().status).toBe('paused');
});
test('a frozen media clock pauses with an honest message and reloads on resume',async()=>{
 jest.useFakeTimers();try{
  await startRadio(steps,notes,'keepalive');const old=mockSounds.find(s=>s.source==='a-word');
  old.listener({isLoaded:true,isPlaying:false,shouldPlay:true,isBuffering:false,positionMillis:0});
  jest.advanceTimersByTime(RADIO_STALL_MS);await tick();expect(radioState().status).toBe('paused');expect(radioState().error).toContain('재생이 멈췄어요');
  await resumeRadio();expect(old.unloadAsync).toHaveBeenCalled();expect(mockSounds.filter(s=>s.source==='a-word')).toHaveLength(2);expect(radioState().status).toBe('playing');
 }finally{await stopRadio();jest.useRealTimers()}
});
test('keepalive load failure is reported while foreground recording still plays',async()=>{
 mockCreateErrors.add('keepalive');await startRadio(steps,notes,'keepalive');
 expect(radioState()).toMatchObject({status:'playing',keepFailed:true});expect(mockSounds.some(s=>s.source==='a-word'&&s.playing)).toBe(true);
});
test('when every recording fails the silent loop stops and an actionable error replaces playing',async()=>{
 mockCreateErrors.add('a-word');await startRadio(steps,notes,'keepalive');
 expect(radioState().status).toBe('idle');expect(radioState().error).toContain('재생하지 못했어요');expect(mockSounds.every(s=>!s.playing)).toBe(true);expect(playbackAudioMode().staysActiveInBackground).toBe(false);
});
test('stopping the unused guard does not initialize native audio or change another owner',async()=>{
 setRadioKeepsAudioAlive(true);await stopRadio();
 expect(Audio.setAudioModeAsync).not.toHaveBeenCalled();expect(Audio.Sound.createAsync).not.toHaveBeenCalled();expect(playbackAudioMode().staysActiveInBackground).toBe(true);
});
