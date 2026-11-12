const mockListeners=new Set<(event:any)=>void>();
const mockNative={sync:jest.fn(async(_payload:string|null)=>{}),completeCommand:jest.fn(async(_sessionId:string,_commandId:string,_success:boolean)=>{}),addListener:jest.fn((_name:string,fn:(event:any)=>void)=>{mockListeners.add(fn);return {remove:()=>mockListeners.delete(fn)}})};
const mockSounds:any[]=[];
let mockLoad:{promise:Promise<void>;resolve:()=>void}|null=null;
let mockFail=false;
jest.mock('expo',()=>({requireOptionalNativeModule:()=>mockNative}));
jest.mock('react-native',()=>({Platform:{OS:'ios'}}));
jest.mock('expo-av',()=>({Audio:{setAudioModeAsync:jest.fn(async()=>{}),Sound:{createAsync:jest.fn(async(source:any,options:any)=>{
 if(source!=='keepalive'){await mockLoad?.promise;if(mockFail)throw Error('decode')}
 const sound:any={source,options,playing:!!options.shouldPlay,loaded:true,listener:null,
  playAsync:jest.fn(async()=>{sound.playing=true;return {isLoaded:true,isPlaying:true,isBuffering:false,positionMillis:0,shouldPlay:true}}),
  pauseAsync:jest.fn(async()=>{sound.playing=false}),unloadAsync:jest.fn(async()=>{sound.playing=false;sound.loaded=false}),setRateAsync:jest.fn(async()=>{}),getStatusAsync:jest.fn(async()=>sound.loaded?{isLoaded:true,isPlaying:sound.playing}:{isLoaded:false}),
  setOnPlaybackStatusUpdate:(fn:any)=>{sound.listener=fn}};
 mockSounds.push(sound);return {sound};
})}}}));
import {Audio} from 'expo-av';
import {longRadioPrograms} from '../lib/longRadio';
import {longRadioState,startLongRadio,stopLongRadio} from '../lib/longRadioPlayer';
import {startRadio,stopRadio,radioState} from '../lib/commuteRadioPlayer';
jest.mock('../lib/studyAudio',()=>({resolveStudyAudio:(note:any,kind:string)=>`${note.ID}-${kind}`}));
jest.mock('../lib/remoteStudyAudio',()=>({cachedRemoteAudio:async()=>null}));
const flush=async()=>{for(let i=0;i<70;i++)await Promise.resolve()};
const payload=()=>{const calls=mockNative.sync.mock.calls.filter(c=>c[0]);return calls.length?JSON.parse(calls[calls.length-1][0]!):null};
let request=0;
const send=async(command:string)=>{const p=payload();const id=`request-${++request}`;for(const fn of mockListeners)fn({sessionId:p?.sessionId,commandId:id,command});await flush();return id};
const sentences=['a','b','c'].map(id=>({id,ja:id})),resolver=(s:any)=>({source:('file-'+s.id) as any});
const clips=()=>mockSounds.filter(s=>s.source!=='keepalive');
beforeEach(()=>{mockSounds.length=0;mockFail=false;mockLoad=null;jest.clearAllMocks()});
afterEach(async()=>{mockLoad?.resolve();await stopLongRadio();await stopRadio();await flush()});

test('remote controls operate actual retained AV Sound without any mounted radio screen',async()=>{
 await startLongRadio(sentences,resolver,0,'keepalive' as any);await flush();
 expect(clips()[0].playing).toBe(true);expect(payload()).toMatchObject({playing:true,loading:false,index:0,total:3});
 expect(clips()[0].options.shouldPlay).toBe(false);
 expect(Audio.setAudioModeAsync).toHaveBeenCalledWith(expect.objectContaining({interruptionModeIOS:1}));
 const pauseId=await send('pause');expect(longRadioState().status).toBe('paused');expect(clips()[0].playing).toBe(false);expect(payload().playing).toBe(false);expect(mockNative.completeCommand).toHaveBeenCalledWith(payload().sessionId,pauseId,true);
 await send('play');expect(clips()[0].playing).toBe(true);expect(payload().playing).toBe(true);
 await send('next');expect(longRadioState().index).toBe(1);expect(clips()[0].playing).toBe(false);expect(clips()[1].source).toBe('file-b');
 await send('previous');expect(longRadioState().index).toBe(0);expect(clips()[2].source).toBe('file-a');
 const sessionId=payload().sessionId,stopId=await send('stop');expect(longRadioState().status).toBe('idle');expect(mockSounds.every(s=>!s.playing)).toBe(true);expect(mockNative.sync).toHaveBeenLastCalledWith(null);expect(mockNative.completeCommand).toHaveBeenCalledWith(sessionId,stopId,true);
});
test('pause while an AV clip is loading cancels autoplay and explicit play loads it again',async()=>{
 let resolve!:()=>void;mockLoad={promise:new Promise<void>(r=>{resolve=r}),resolve:()=>resolve()};
 const start=startLongRadio(sentences,resolver,0,'keepalive' as any);await flush();
 expect(payload()).toMatchObject({playing:false,loading:true});await send('pause');mockLoad.resolve();await start;await flush();
 expect(longRadioState().status).toBe('paused');expect(mockSounds.every(s=>!s.playing)).toBe(true);
 mockLoad=null;await send('play');expect(longRadioState().status).toBe('playing');expect(clips().some(s=>s.playing)).toBe(true);expect(payload().playing).toBe(true);
});
test('metadata uses the actual selected N2 episode, and stale previous-session commands cannot pause a new queue',async()=>{
 const program=longRadioPrograms()[1];await startLongRadio(program.sentences,resolver,0,'keepalive' as any);await flush();
 expect(payload()).toMatchObject({title:program.title});expect(payload().episode).toContain(program.id);
 const old=Array.from(mockListeners)[0],oldId=payload().sessionId;
 await stopLongRadio();await startLongRadio(sentences,resolver,0,'keepalive' as any);await flush();
 old({sessionId:oldId,commandId:'obsolete',command:'pause'});await flush();expect(longRadioState().status).toBe('playing');expect(clips()[clips().length-1].playing).toBe(true);
});
test('commute controls seek real recordings, and owner replacement stops the old long-radio engine',async()=>{
 await startLongRadio(sentences,resolver,0,'keepalive' as any);await flush();const old=clips()[0];
 const steps:any[]=[{wordId:'a',noteId:'a',kind:'word',front:'a'},{wordId:'b',noteId:'b',kind:'word',front:'b'}];
 await startRadio(steps,new Map([['a',{ID:'a'}],['b',{ID:'b'}]]) as any,'keepalive');await flush();
 expect(longRadioState().status).toBe('idle');expect(old.playing).toBe(false);expect(payload()).toMatchObject({playing:true,title:'a',index:0,total:2});
 const previousSession=payload().sessionId;
 const nextId=await send('next');expect(radioState().index).toBe(1);expect(clips()[clips().length-1].source).toBe('b-word');expect(mockNative.completeCommand).toHaveBeenCalledWith(previousSession,nextId,true);
 await send('previous');expect(radioState().index).toBe(0);await send('pause');expect(radioState().status).toBe('paused');expect(mockSounds.every(s=>!s.playing)).toBe(true);
 await send('play');expect(radioState().status).toBe('playing');expect(clips()[clips().length-1].playing).toBe(true);
});
test('the command completion waits for AV pause, reports a native failure honestly, and can retry',async()=>{
 await startLongRadio(sentences,resolver,0,'keepalive' as any);await flush();const sound=clips()[0];
 sound.pauseAsync.mockRejectedValueOnce(Error('native pause failed'));
 const failed=await send('pause');expect(mockNative.completeCommand).toHaveBeenCalledWith(payload().sessionId,failed,false);
 expect(sound.playing).toBe(true);expect(longRadioState()).toMatchObject({status:'playing',loading:false});expect(payload().playing).toBe(true);
 expect(Audio.setAudioModeAsync).toHaveBeenLastCalledWith(expect.objectContaining({interruptionModeIOS:1}));
 let resolve!:()=>void;const wait=new Promise<void>(r=>{resolve=r});sound.pauseAsync.mockImplementationOnce(async()=>{await wait;sound.playing=false});
 const pending=await send('pause');expect(mockNative.completeCommand.mock.calls.some(c=>c[1]===pending)).toBe(false);
 resolve();await flush();expect(sound.playing).toBe(false);expect(mockNative.completeCommand).toHaveBeenCalledWith(payload().sessionId,pending,true);
 await send('play');sound.getStatusAsync.mockRejectedValueOnce(Error('status failed'));
 const unknown=await send('pause');expect(mockNative.completeCommand).toHaveBeenCalledWith(payload().sessionId,unknown,false);expect(longRadioState().error).toContain('상태를 확인하지 못했어요');
});
test('timeout during a remote seek cancels its token and a late load cannot autoplay or acknowledge success',async()=>{
 await startLongRadio(sentences,resolver,0,'keepalive' as any);await flush();
 let resolve!:()=>void;mockLoad={promise:new Promise<void>(r=>{resolve=r}),resolve:()=>resolve()};
 const pending=await send('next'),sessionId=payload().sessionId;
 expect(payload()).toMatchObject({playing:false,loading:true});
 for(const fn of mockListeners)fn({sessionId,commandId:pending,command:'cancel'});await flush();mockLoad.resolve();mockLoad=null;await flush();
 expect(longRadioState().status).toBe('paused');expect(mockSounds.every(s=>!s.playing)).toBe(true);
 expect(mockNative.completeCommand).toHaveBeenCalledWith(sessionId,pending,false);
 await send('play');expect(payload().playing).toBe(true);
});
test('failed recordings never publish playing metadata and release all handlers',async()=>{
 mockFail=true;await startLongRadio(sentences,resolver,0,'keepalive' as any);await flush();
 expect(longRadioState().status).toBe('idle');expect(mockNative.sync.mock.calls.filter(c=>c[0]).map(c=>JSON.parse(c[0]!)).some(p=>p.playing)).toBe(false);
 expect(mockNative.sync).toHaveBeenLastCalledWith(null);expect(mockListeners.size).toBe(0);
});
