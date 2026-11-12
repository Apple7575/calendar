import {createRadioSentenceReader} from '../features/routine/radioSentenceReader';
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
