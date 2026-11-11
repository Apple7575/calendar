const mockSounds:any[]=[];
const deferred=()=>{let resolve!:()=>void;const promise=new Promise<void>(r=>resolve=r);return {promise,resolve}};
jest.mock('expo-av',()=>({Audio:{setAudioModeAsync:jest.fn(async()=>{}),Sound:{createAsync:jest.fn(async(source:any,status:any)=>{
 const sound:any={source,playing:!!status.shouldPlay,listener:null,status,pauseDelay:null,playError:false,
  pauseAsync:jest.fn(async()=>{await sound.pauseDelay?.promise;sound.playing=false}),playAsync:jest.fn(async()=>{if(sound.playError)throw Error('interrupted');sound.playing=true}),
  unloadAsync:jest.fn(async()=>{sound.playing=false}),setOnPlaybackStatusUpdate:(fn:any)=>sound.listener=fn,setRateAsync:jest.fn(async()=>{})};mockSounds.push(sound);return {sound};
})}}}));
jest.mock('../lib/studyAudio',()=>({resolveStudyAudio:(note:any,kind:string)=>note.ID+'-'+kind}));
jest.mock('../lib/remoteStudyAudio',()=>({cachedRemoteAudio:async()=>null}));
import {startRadio,pauseRadio,resumeRadio,stopRadio,radioState} from '../lib/commuteRadioPlayer';
import {playbackAudioMode} from '../lib/focusNoise';
const steps:any[]=[{wordId:'a',noteId:'a',kind:'word',front:'a'}],notes:any=new Map([['a',{ID:'a'}]]);
const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
beforeEach(()=>{mockSounds.length=0});
afterEach(async()=>{await stopRadio()});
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
