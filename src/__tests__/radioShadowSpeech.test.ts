import {createRadioSpeechSession,RADIO_STT_DRAIN_TIMEOUT_MS,RADIO_STT_START_TIMEOUT_MS} from '../features/routine/radioShadowSpeech';

function nativeBus(){
 const bus=new Map<string,Set<(event:any)=>void>>();let state='inactive',autoStart=true,autoEnd=true;
 const emit=(name:string,event:any={})=>[...(bus.get(name)??[])].forEach(fn=>fn(event));
 const native={supportsOnDeviceRecognition:jest.fn(()=>true),isRecognitionAvailable:jest.fn(()=>true),getStateAsync:jest.fn(async()=>state),requestPermissionsAsync:jest.fn(async()=>({granted:true})),
  start:jest.fn(()=>{state='recognizing';if(autoStart)emit('start')}),
  stop:jest.fn(()=>{state='inactive';if(autoEnd)emit('end')}),
  abort:jest.fn(()=>{state='inactive';if(autoEnd){emit('error',{error:'aborted'});emit('end')}}),
  addListener:jest.fn((name:string,fn:(event:any)=>void)=>{const listeners=bus.get(name)??new Set();listeners.add(fn);bus.set(name,listeners);return {remove:()=>listeners.delete(fn)}})};
 return {native,emit,state:(value:string)=>{state=value},autoStart:(value:boolean)=>{autoStart=value},autoEnd:(value:boolean)=>{autoEnd=value},listeners:()=>[...bus.values()].reduce((n,set)=>n+set.size,0)};
}
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
const session=(f:ReturnType<typeof nativeBus>,heard=jest.fn(),error=jest.fn(),end=jest.fn())=>createRadioSpeechSession(f.native as any,heard,error,end);

test('Japanese local recognition requires native start ack, consumes actual results, and drains stop before finish',async()=>{
 const f=nativeBus(),heard=jest.fn(),s=session(f,heard);expect(await s.start()).toBe(true);
 expect(f.native.start).toHaveBeenCalledWith(expect.objectContaining({lang:'ja-JP',requiresOnDeviceRecognition:true,recordingOptions:{persist:false}}));
 f.emit('result',{results:[{transcript:'皆さん、こんにちは。'}]});expect(heard).toHaveBeenCalledWith('皆さん、こんにちは。');
 expect(await s.finish()).toBe('皆さん、こんにちは。');await s.cancel();expect(f.native.stop).toHaveBeenCalledTimes(1);expect(f.native.abort).not.toHaveBeenCalled();expect(f.listeners()).toBe(0);
});

test('global bus A abort can report inactive before delayed error/end; B cannot subscribe until A drain completes',async()=>{
 const f=nativeBus();f.autoEnd(false);const a=session(f);await a.start();
 const closing=a.cancel();expect(f.native.abort).toHaveBeenCalledTimes(1);expect(f.listeners()).toBe(4);
 const bHeard=jest.fn(),bError=jest.fn(),b=session(f,bHeard,bError);await expect(b.start()).rejects.toThrow(/정리 중/);await b.cancel();
 expect(f.native.start).toHaveBeenCalledTimes(1);expect(f.native.addListener).toHaveBeenCalledTimes(4);
 f.emit('result',{results:[{transcript:'late A'}]});f.emit('error',{error:'aborted'});expect(bHeard).not.toHaveBeenCalled();expect(bError).not.toHaveBeenCalled();expect(f.native.abort).toHaveBeenCalledTimes(1);
 f.emit('end');await closing;expect(f.listeners()).toBe(0);
 f.autoEnd(true);const cHeard=jest.fn(),c=session(f,cHeard);await c.start();f.emit('result',{results:[{transcript:'B 새 발화'}]});expect(cHeard).toHaveBeenCalledWith('B 새 발화');await c.cancel();
});

test('permission-pending cancellation issues no native abort and does not prevent an independent B start',async()=>{
 const f=nativeBus();let grant!:(value:{granted:boolean})=>void;f.native.requestPermissionsAsync.mockImplementationOnce(()=>new Promise(resolve=>{grant=resolve}));
 const a=session(f),starting=a.start();await a.cancel();const b=session(f);expect(await b.start()).toBe(true);
 grant({granted:true});expect(await starting).toBe(false);expect(f.native.start).toHaveBeenCalledTimes(1);expect(f.native.abort).not.toHaveBeenCalled();await b.cancel();
});

test('cancel while native start Task is pending waits for start acknowledgement before aborting its own task',async()=>{
 const f=nativeBus();f.autoStart(false);const a=session(f),starting=a.start();await flush();const closing=a.cancel();
 expect(f.native.abort).not.toHaveBeenCalled();expect(await starting).toBe(false);
 f.emit('start');await closing;expect(f.native.abort).toHaveBeenCalledTimes(1);expect(f.listeners()).toBe(0);
});

test('a global error never calls abort; old owner remains until end plus inactive',async()=>{
 const f=nativeBus(),error=jest.fn(),a=session(f,jest.fn(),error);await a.start();f.emit('error',{error:'network'});
 expect(error).toHaveBeenCalledTimes(1);expect(f.native.abort).not.toHaveBeenCalled();await expect(session(f).start()).rejects.toThrow(/정리 중/);
 f.state('inactive');f.emit('end');await flush();expect(f.listeners()).toBe(0);expect(f.native.abort).not.toHaveBeenCalled();
});

test('missing terminal end times out fail closed even if native state already reports inactive',async()=>{
 jest.useFakeTimers();try{
  const f=nativeBus();f.autoEnd(false);const a=session(f);await a.start();const closing=a.cancel();const rejected=expect(closing).rejects.toThrow(/확인하지 못/);
  await jest.advanceTimersByTimeAsync(RADIO_STT_DRAIN_TIMEOUT_MS+1);await rejected;
  await expect(session(f).start()).rejects.toThrow(/정리 중/);expect(f.native.start).toHaveBeenCalledTimes(1);expect(f.native.abort).toHaveBeenCalledTimes(1);expect(f.listeners()).toBe(4);
  f.emit('error',{error:'aborted'});f.emit('end');await flush();expect(f.listeners()).toBe(0);
 }finally{jest.useRealTimers()}
});

test('native start acceptance without start event is not active and timeout cannot transfer ownership to B',async()=>{
 jest.useFakeTimers();try{
  const f=nativeBus();f.autoStart(false);const a=session(f),starting=a.start();const rejected=expect(starting).rejects.toThrow(/확인하지 못/);await flush();
  expect(f.native.start).toHaveBeenCalledTimes(1);await jest.advanceTimersByTimeAsync(RADIO_STT_START_TIMEOUT_MS+1);await rejected;
  await expect(session(f).start()).rejects.toThrow(/정리 중/);expect(f.native.abort).not.toHaveBeenCalled();
  f.emit('start');await flush();expect(f.native.abort).toHaveBeenCalledTimes(1);expect(f.listeners()).toBe(0);
 }finally{jest.useRealTimers()}
});

test('denied permission, unavailable ondevice recognition and a non-radio active native owner remain untouched',async()=>{
 const f=nativeBus();f.native.requestPermissionsAsync.mockResolvedValueOnce({granted:false});await expect(session(f).start()).rejects.toThrow(/권한/);
 f.native.supportsOnDeviceRecognition.mockReturnValueOnce(false);await expect(session(f).start()).rejects.toThrow(/기기/);
 f.state('recognizing');const blocked=session(f);await expect(blocked.start()).rejects.toThrow(/다른 인식/);await blocked.cancel();expect(f.native.start).not.toHaveBeenCalled();expect(f.native.abort).not.toHaveBeenCalled();expect(f.listeners()).toBe(0);
});

test('record mode keeps only a cache recording on the phone: persist start, audioend uri goes to onAudio, sync record start failure falls back to no recording',async()=>{
 const f=nativeBus(),audio=jest.fn();
 const a=createRadioSpeechSession(f.native as any,jest.fn(),jest.fn(),jest.fn(),'ja-JP',{record:true,onAudio:audio});expect(await a.start()).toBe(true);
 expect(f.native.start).toHaveBeenCalledWith(expect.objectContaining({recordingOptions:expect.objectContaining({persist:true,outputSampleRate:8000})}));expect(a.recording()).toBe(true);
 f.emit('audioend',{uri:'file:///cache/take.wav'});expect(audio).toHaveBeenCalledWith('file:///cache/take.wav');f.emit('audioend',{uri:null});expect(audio).toHaveBeenCalledTimes(1);
 await a.finish();expect(f.listeners()).toBe(0);
 f.native.start.mockImplementationOnce(()=>{throw new Error('record failed')});
 const b=createRadioSpeechSession(f.native as any,jest.fn(),jest.fn(),jest.fn(),'ja-JP',{record:true,onAudio:audio});expect(await b.start()).toBe(true);
 expect(f.native.start).toHaveBeenLastCalledWith(expect.objectContaining({recordingOptions:{persist:false}}));expect(b.recording()).toBe(false);await b.cancel();
});
