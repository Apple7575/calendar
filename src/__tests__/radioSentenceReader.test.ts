import {createRadioSentenceReader,radioSentenceClip} from '../features/routine/radioSentenceReader';
jest.mock('../../assets/radio/n2SentenceAudio',()=>({n2SentenceAudio:{'n2-01/s001':501},radioPrepAudio:{}}));
jest.mock('expo-av',()=>({Audio:{PitchCorrectionQuality:{High:'spectral'},Sound:{createAsync:jest.fn()}}}));
jest.mock('expo-speech',()=>({stop:jest.fn(async()=>{}),getAvailableVoicesAsync:jest.fn(async()=>[]),speak:jest.fn()}));
const mockApi={stop:jest.fn(async()=>{}),getAvailableVoicesAsync:jest.fn(async()=>[{identifier:'com.apple.ttsbundle.Kyoko-compact',language:'ja-JP',name:'Kyoko',quality:'Default'}]),speak:jest.fn((..._args:any[])=>{})};
beforeEach(()=>{jest.clearAllMocks();mockApi.getAvailableVoicesAsync.mockResolvedValue([{identifier:'com.apple.ttsbundle.Kyoko-compact',language:'ja-JP',name:'Kyoko',quality:'Default'}])});
test('reads one exact supplied sentence with an available Japanese device voice, not the paragraph or an audio alias',async()=>{
 const reader=createRadioSentenceReader(mockApi as any,true),started=jest.fn(),done=jest.fn();
 await reader.read('皆さん、こんにちは。',{onStart:started,onDone:done,onError:jest.fn()});
 expect(mockApi.stop).toHaveBeenCalled();expect(mockApi.speak).toHaveBeenCalledWith('皆さん、こんにちは。',expect.objectContaining({language:'ja-JP',voice:'com.apple.ttsbundle.Kyoko-compact'}));
 expect(done).not.toHaveBeenCalled();const options=mockApi.speak.mock.calls[0][1];options.onStart();expect(started).toHaveBeenCalledTimes(1);options.onDone();expect(done).toHaveBeenCalledTimes(1);
});
test('missing Japanese voice fails without fallback; cancellation during voice discovery blocks late synthesis',async()=>{
 mockApi.getAvailableVoicesAsync.mockResolvedValueOnce([]);const reader=createRadioSentenceReader(mockApi as any,true);await expect(reader.read('皆さん。',{onStart:jest.fn(),onDone:jest.fn(),onError:jest.fn()})).rejects.toThrow(/日本語|일본어/);expect(mockApi.speak).not.toHaveBeenCalled();
 let release!:(voices:any[])=>void;mockApi.getAvailableVoicesAsync.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve}));const reading=reader.read('皆さん。',{onStart:jest.fn(),onDone:jest.fn(),onError:jest.fn()});await Promise.resolve();await reader.stop();release([{identifier:'com.apple.ttsbundle.Kyoko',language:'ja-JP'}]);await reading;expect(mockApi.speak).not.toHaveBeenCalled();
});
test('stale done/error after stop cannot report completed reading; unsupported runtime never speaks',async()=>{
 const done=jest.fn(),error=jest.fn(),reader=createRadioSentenceReader(mockApi as any,true);await reader.read('皆さん。',{onStart:jest.fn(),onDone:done,onError:error});const options=mockApi.speak.mock.calls[0][1];await reader.stop();options.onDone();options.onError(new Error('late'));expect(done).not.toHaveBeenCalled();expect(error).not.toHaveBeenCalled();
 await expect(createRadioSentenceReader(mockApi as any,false).read('皆さん。',{onStart:jest.fn(),onDone:jest.fn(),onError:jest.fn()})).rejects.toThrow(/아이폰/);
});
const mockSound=()=>({unloadAsync:jest.fn(async()=>{}),playAsync:jest.fn(async()=>({isLoaded:true}))});
const mockPlayer=()=>{const calls:{source:any;status:any;update:(s:any)=>void;sound:ReturnType<typeof mockSound>}[]=[];let gate:Promise<void>|null=null;
 const api={PitchCorrectionQuality:{High:'spectral'},Sound:{createAsync:jest.fn(async(source:any,status:any,update:(s:any)=>void)=>{const sound=mockSound();calls.push({source,status,update,sound});if(gate)await gate;return {sound,status:{isLoaded:true}}})}};
 return {api,calls,hold:()=>{let open!:()=>void;gate=new Promise(r=>{open=r});return ()=>{gate=null;open()}}}};
test('a recorded sentence clip loads paused then plays through expo-av at rate 1 with spectral pitch, never TTS; finish unloads and reports done once',async()=>{
 const p=mockPlayer(),reader=createRadioSentenceReader(mockApi as any,false,()=>p.api as any),started=jest.fn(),done=jest.fn(),error=jest.fn();
 await reader.read('皆さん。',{onStart:started,onDone:done,onError:error},501);
 expect(p.api.Sound.createAsync).toHaveBeenCalledWith(501,expect.objectContaining({shouldPlay:false,rate:1,shouldCorrectPitch:true,pitchCorrectionQuality:'spectral'}),expect.any(Function));expect(p.calls[0].sound.playAsync).toHaveBeenCalledTimes(1);
 expect(mockApi.speak).not.toHaveBeenCalled();expect(mockApi.getAvailableVoicesAsync).not.toHaveBeenCalled();expect(started).toHaveBeenCalledTimes(1);expect(done).not.toHaveBeenCalled();
 p.calls[0].update({isLoaded:true,isPlaying:false,didJustFinish:true});await Promise.resolve();
 expect(done).toHaveBeenCalledTimes(1);expect(p.calls[0].sound.unloadAsync).toHaveBeenCalled();p.calls[0].update({isLoaded:true,didJustFinish:true});expect(done).toHaveBeenCalledTimes(1);expect(error).not.toHaveBeenCalled();
});
test('stop unloads a playing clip and silences its late finish/error',async()=>{
 const p=mockPlayer(),reader=createRadioSentenceReader(mockApi as any,true,()=>p.api as any),done=jest.fn(),error=jest.fn();
 await reader.read('皆さん。',{onStart:jest.fn(),onDone:done,onError:error},501);await reader.stop();
 expect(p.calls[0].sound.unloadAsync).toHaveBeenCalled();p.calls[0].update({isLoaded:true,didJustFinish:true});p.calls[0].update({isLoaded:false,error:'late'});expect(done).not.toHaveBeenCalled();expect(error).not.toHaveBeenCalled();
});
test('stop during clip load unloads the late sound without starting; a newer read owns the reader',async()=>{
 const p=mockPlayer(),reader=createRadioSentenceReader(mockApi as any,true,()=>p.api as any),started=jest.fn(),done=jest.fn();
 const release=p.hold(),reading=reader.read('皆さん。',{onStart:started,onDone:done,onError:jest.fn()},501);await new Promise(r=>setTimeout(r,0));
 expect(p.calls).toHaveLength(1);await reader.stop();release();await reading;
 expect(started).not.toHaveBeenCalled();expect(p.calls[0].sound.playAsync).not.toHaveBeenCalled();expect(p.calls[0].sound.unloadAsync).toHaveBeenCalled();p.calls[0].update({isLoaded:true,didJustFinish:true});expect(done).not.toHaveBeenCalled();
 const release2=p.hold(),first=reader.read('皆さん。',{onStart:started,onDone:done,onError:jest.fn()},501);await new Promise(r=>setTimeout(r,0));
 const second=jest.fn();release2();await Promise.all([first,reader.read('皆さん。',{onStart:second,onDone:jest.fn(),onError:jest.fn()},501)]);
 expect(started).not.toHaveBeenCalled();expect(second).toHaveBeenCalledTimes(1);expect(p.calls[1].sound.playAsync).not.toHaveBeenCalled();expect(p.calls[1].sound.unloadAsync).toHaveBeenCalled();expect(p.calls[2].sound.playAsync).toHaveBeenCalledTimes(1);expect(p.calls[2].sound.unloadAsync).not.toHaveBeenCalled();
});
test('clip load failure falls back to device TTS for that tap; mid-clip playback error is reported, not replaced',async()=>{
 const p=mockPlayer(),reader=createRadioSentenceReader(mockApi as any,true,()=>p.api as any),started=jest.fn(),error=jest.fn();
 p.api.Sound.createAsync.mockRejectedValueOnce(new Error('missing'));await reader.read('皆さん。',{onStart:started,onDone:jest.fn(),onError:error},501);
 expect(mockApi.speak).toHaveBeenCalledWith('皆さん。',expect.objectContaining({language:'ja-JP'}));mockApi.speak.mock.calls[0][1].onStart();expect(started).toHaveBeenCalledTimes(1);expect(error).not.toHaveBeenCalled();
 await reader.read('皆さん。',{onStart:jest.fn(),onDone:jest.fn(),onError:error},501);expect(mockApi.speak).toHaveBeenCalledTimes(1);p.calls[0].update({isLoaded:false,error:'decoder'});await Promise.resolve();expect(error).toHaveBeenCalledWith(expect.stringMatching(/문장 녹음/));expect(p.calls[0].sound.unloadAsync).toHaveBeenCalled();expect(mockApi.speak).toHaveBeenCalledTimes(1);
});
test('a clip that loads but will not start is unloaded and falls back; unsupported TTS reports the clip error instead',async()=>{
 const p=mockPlayer(),reader=createRadioSentenceReader(mockApi as any,true,()=>p.api as any);
 p.api.Sound.createAsync.mockImplementationOnce(async(source:any,status:any,update:any)=>{const sound={...mockSound(),playAsync:jest.fn(async()=>{throw new Error('busy')})};p.calls.push({source,status,update,sound});return {sound,status:{isLoaded:true}}});
 await reader.read('皆さん。',{onStart:jest.fn(),onDone:jest.fn(),onError:jest.fn()},501);expect(p.calls[0].sound.unloadAsync).toHaveBeenCalled();expect(mockApi.speak).toHaveBeenCalledTimes(1);
 p.api.Sound.createAsync.mockRejectedValueOnce(new Error('missing'));await expect(createRadioSentenceReader(mockApi as any,false,()=>p.api as any).read('皆さん。',{onStart:jest.fn(),onDone:jest.fn(),onError:jest.fn()},501)).rejects.toThrow(/문장 녹음/);expect(mockApi.speak).toHaveBeenCalledTimes(1);
});
test('stop during a failing clip load never falls back to TTS',async()=>{
 const p=mockPlayer(),reader=createRadioSentenceReader(mockApi as any,true,()=>p.api as any);let fail!:(e:Error)=>void;
 p.api.Sound.createAsync.mockImplementationOnce(()=>new Promise((_r,reject)=>{fail=reject}));const reading=reader.read('皆さん。',{onStart:jest.fn(),onDone:jest.fn(),onError:jest.fn()},501);await new Promise(r=>setTimeout(r,0));
 await reader.stop();fail(new Error('missing'));await reading;expect(mockApi.speak).not.toHaveBeenCalled();expect(mockApi.getAvailableVoicesAsync).not.toHaveBeenCalled();
});
test('radioSentenceClip: only a split sentence whose own audio key is recorded; grouped paragraphs and missing keys fall back',()=>{
 const program={id:'n2-01',title:'t',unit:'구간' as const,sentences:[{id:'n2-01-s001',ja:'一つ目。',audio:'n2-01/s001',paragraph:1},{id:'n2-01-s002',ja:'二つ目。',audio:'n2-01/s002',paragraph:1},{id:2,ja:'段落です。続きです。',audio:'n2-01-p2'}]};
 const line=(parentIndex:number,text:string)=>({parentIndex,start:0,end:text.length,spanUnit:'unicode-code-point' as const,text,key:'k'});
 expect(radioSentenceClip(program,line(0,'一つ目。'))).toBe(501);expect(radioSentenceClip(program,line(1,'二つ目。'))).toBeUndefined();
 expect(radioSentenceClip(program,line(2,'段落です。'),{'n2-01-p2':7})).toBeUndefined();expect(radioSentenceClip(program,line(0,'一つ'))).toBeUndefined();
});

// #QLPX7: 따라 말하기 듣기 속도. 녹음 문장과 기기 읽기 모두 고른 속도로(목소리 높이는 그대로).
test('listening speed: the recorded clip and the device voice both use the chosen rate; a bad rate falls back to 1',async()=>{
 const p=mockPlayer(),reader=createRadioSentenceReader(mockApi as any,true,()=>p.api as any);
 await reader.read('皆さん。',{onStart:jest.fn(),onDone:jest.fn(),onError:jest.fn()},501,1.5);
 expect(p.api.Sound.createAsync).toHaveBeenLastCalledWith(501,expect.objectContaining({rate:1.5,shouldCorrectPitch:true,pitchCorrectionQuality:'spectral'}),expect.any(Function));
 await reader.read('皆さん。',{onStart:jest.fn(),onDone:jest.fn(),onError:jest.fn()},undefined,1.25);
 expect(mockApi.speak).toHaveBeenLastCalledWith('皆さん。',expect.objectContaining({rate:1.25}));
 await reader.read('皆さん。',{onStart:jest.fn(),onDone:jest.fn(),onError:jest.fn()},undefined,Number.NaN);
 expect(mockApi.speak).toHaveBeenLastCalledWith('皆さん。',expect.objectContaining({rate:1}));
});
