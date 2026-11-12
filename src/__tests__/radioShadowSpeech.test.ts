import {createRadioSpeechSession} from '../features/routine/radioShadowSpeech';
const callbacks=new Map<string,(e:any)=>void>();
const mockNativeSpeech={supportsOnDeviceRecognition:jest.fn(()=>true),isRecognitionAvailable:jest.fn(()=>true),getStateAsync:jest.fn(async()=>'inactive'),requestPermissionsAsync:jest.fn(async()=>({granted:true})),start:jest.fn(),stop:jest.fn(),abort:jest.fn(),addListener:jest.fn((name:string,fn:(e:any)=>void)=>{callbacks.set(name,fn);return {remove:()=>callbacks.delete(name)}})};
beforeEach(()=>{callbacks.clear();jest.clearAllMocks();mockNativeSpeech.requestPermissionsAsync.mockResolvedValue({granted:true});mockNativeSpeech.supportsOnDeviceRecognition.mockReturnValue(true)});
test('Japanese local recognition is explicit, returns only actual result events and never records audio files',async()=>{
 const heard=jest.fn(),error=jest.fn(),session=createRadioSpeechSession(mockNativeSpeech as any,heard,error,()=>{});
 await session.start();expect(mockNativeSpeech.start).toHaveBeenCalledWith(expect.objectContaining({lang:'ja-JP',requiresOnDeviceRecognition:true,recordingOptions:{persist:false}}));
 expect(session.text()).toBe('');callbacks.get('result')?.({results:[{transcript:'皆さん、こんにちは。'}]});expect(session.text()).toBe('皆さん、こんにちは。');expect(heard).toHaveBeenCalledWith('皆さん、こんにちは。');
 session.finish();expect(mockNativeSpeech.stop).toHaveBeenCalledTimes(1);session.cancel();expect(callbacks.size).toBe(0);
});
test('denied permission, unavailable local recognition and cancelled pending permission never start',async()=>{
 mockNativeSpeech.requestPermissionsAsync.mockResolvedValueOnce({granted:false});let s=createRadioSpeechSession(mockNativeSpeech as any,jest.fn(),jest.fn(),()=>{});await expect(s.start()).rejects.toThrow(/권한/);expect(mockNativeSpeech.start).not.toHaveBeenCalled();
 mockNativeSpeech.supportsOnDeviceRecognition.mockReturnValueOnce(false);s=createRadioSpeechSession(mockNativeSpeech as any,jest.fn(),jest.fn(),()=>{});await expect(s.start()).rejects.toThrow(/기기/);expect(mockNativeSpeech.start).not.toHaveBeenCalled();
 let release!:(v:{granted:boolean})=>void;mockNativeSpeech.requestPermissionsAsync.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve}));s=createRadioSpeechSession(mockNativeSpeech as any,jest.fn(),jest.fn(),()=>{});const starting=s.start();s.cancel();release({granted:true});await starting;expect(mockNativeSpeech.start).not.toHaveBeenCalled();
});
test('silence stays empty and late recognition after cancel cannot change captured text',async()=>{
 const heard=jest.fn(),s=createRadioSpeechSession(mockNativeSpeech as any,heard,jest.fn(),()=>{});await s.start();const late=callbacks.get('result');s.cancel();late?.({results:[{transcript:'늦은 결과'}]});expect(s.text()).toBe('');expect(heard).not.toHaveBeenCalled();expect(mockNativeSpeech.abort).toHaveBeenCalledTimes(1);
});
test('a different active recognition session is preserved rather than stopped or replaced',async()=>{
 mockNativeSpeech.getStateAsync.mockResolvedValueOnce('recognizing');const s=createRadioSpeechSession(mockNativeSpeech as any,jest.fn(),jest.fn(),()=>{});
 await expect(s.start()).rejects.toThrow(/다른 음성 인식/);s.cancel();expect(mockNativeSpeech.start).not.toHaveBeenCalled();expect(mockNativeSpeech.abort).not.toHaveBeenCalled();
});
