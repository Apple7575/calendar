import {continuousListen} from '../lib/liveTranscript';

function fakeSpeech(){
 const listeners:Record<string,((e:any)=>void)[]>={};
 const module={start:jest.fn(),stop:jest.fn()};
 return {module,on:(name:string,fn:(e:any)=>void)=>{(listeners[name]??=[]).push(fn);return {remove:()=>{listeners[name]=listeners[name].filter(f=>f!==fn)}}},
  fire:(name:string,e:any={})=>[...(listeners[name]??[])].forEach(fn=>fn(e))};
}
beforeEach(()=>jest.useFakeTimers());
afterEach(()=>jest.useRealTimers());
const make=(s:ReturnType<typeof fakeSpeech>)=>continuousListen({start:s.module.start,stop:s.module.stop,on:s.on,onText:jest.fn(),onStopped:jest.fn()});

test('audioend uris of successive tasks are collected in order, null skipped',async()=>{
 const s=fakeSpeech(),l=make(s);
 s.fire('audioend',{uri:'file:///1.wav'});s.fire('end');jest.advanceTimersByTime(300);
 s.fire('audioend',{uri:null});s.fire('end');jest.advanceTimersByTime(300);
 s.fire('audioend',{uri:'file:///3.wav'});
 const p=l.stop();s.fire('end');await p;
 expect(l.audioUris()).toEqual(['file:///1.wav','file:///3.wav']);
});

test('an audioend arriving after stop() but before the wait ends is included',async()=>{
 const s=fakeSpeech(),l=make(s);
 s.fire('audioend',{uri:'file:///1.wav'});
 const p=l.stop();
 jest.advanceTimersByTime(300);
 s.fire('audioend',{uri:'file:///2.wav'});
 jest.advanceTimersByTime(1000);
 await p;
 expect(l.audioUris()).toEqual(['file:///1.wav','file:///2.wav']);
});

test('no audioend means no files',async()=>{
 const s=fakeSpeech(),l=make(s);
 const p=l.stop();s.fire('end');await p;
 expect(l.audioUris()).toEqual([]);
});
