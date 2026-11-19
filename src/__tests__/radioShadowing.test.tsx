import React from 'react';
import {AppState,Switch,Text} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {RadioShadowing} from '../features/routine/RadioShadowing';
jest.mock('@react-navigation/native',()=>({useFocusEffect:()=>{}}));
jest.mock('expo-constants',()=>({__esModule:true,default:{appOwnership:null}}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('expo-blur',()=>{const R=require('react'),{View}=require('react-native');return {BlurView:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('expo-linear-gradient',()=>{const R=require('react'),{View}=require('react-native');return {LinearGradient:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockClips:{source:any;status:any;update:(s:any)=>void;unloadAsync:jest.Mock}[]=[];
jest.mock('expo-av',()=>({Audio:{PitchCorrectionQuality:{High:'spectral'},setAudioModeAsync:jest.fn(async()=>{}),Sound:{createAsync:jest.fn(async(source:any,status:any,update:(s:any)=>void)=>{const unloadAsync=jest.fn(async()=>{});mockClips.push({source,status,update,unloadAsync});return {sound:{unloadAsync,playAsync:jest.fn(async()=>({isLoaded:true}))},status:{isLoaded:true}}})}}}));
const mockDeleted:string[]=[];
jest.mock('expo-file-system',()=>({Paths:{cache:{uri:'file:///cache/'}},File:class{uri:string;constructor(uri:string){this.uri=uri}get exists(){return !mockDeleted.includes(this.uri)}delete(){mockDeleted.push(this.uri)}}}));
// Reviewed Korean for the split fixture only (shadowLines takes 한글 뜻 from reviewed entries).
jest.mock('../../assets/radio/translations/n2-jp-ko-reviewed-20261112.json',()=>({entries:[{programId:'n2-fx',sentenceId:'n2-fx-s001',reviewed:true,ja:'皆さん、こんにちは。',ko:'안녕하세요.'},{programId:'n2-fx',sentenceId:'n2-fx-s002',reviewed:true,ja:'今日は勉強します。',ko:'오늘은 공부해요.'}]}));
jest.mock('../../assets/radio/n2SentenceAudio',()=>({n2SentenceAudio:{'n2-fx/s001':701},radioPrepAudio:{}}));
const mockTts={stop:jest.fn(async()=>{}),getAvailableVoicesAsync:jest.fn(async()=>[{identifier:'com.apple.ttsbundle.Kyoko',language:'ja-JP'}]),speak:jest.fn((_text:string,options:any)=>{options.onStart?.();options.onDone?.()})};
jest.mock('expo-speech',()=>({stop:()=>mockTts.stop(),getAvailableVoicesAsync:()=>mockTts.getAvailableVoicesAsync(),speak:(text:string,options:any)=>mockTts.speak(text,options)}));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>({isDark:true,colors:{text:'#111',textMuted:'#555',surface:'#fff',card:'#eee',primary:'#157',primarySoft:'#def',border:'#aaa',background:'#000'}})}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text}=require('react-native');return {Icon:()=>null,Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children)}});
const mockSeek=jest.fn(async(_index:number)=>{}),mockPause=jest.fn(async()=>{}),mockStopCommute=jest.fn(async()=>{});
jest.mock('../lib/longRadioPlayer',()=>({setLongRadioMediaTitle:()=>{},seekLongRadio:(i:number)=>mockSeek(i),pauseLongRadio:()=>mockPause()}));
jest.mock('../lib/commuteRadioPlayer',()=>({stopRadio:()=>mockStopCommute()}));
const mockEvents=new Map<string,(event:any)=>void>();
let mockNativeState='inactive',mockPersist=false,mockTake=0;
/** iOS order: a persisted turn reports its file (audioend) before the terminal end. */
const mockAudioEnd=()=>{if(mockPersist){mockTake++;mockEvents.get('audioend')?.({uri:`file:///cache/take-${mockTake}.wav`})}};
const mockSpeech={isRecognitionAvailable:jest.fn(()=>true),supportsOnDeviceRecognition:jest.fn(()=>true),getStateAsync:jest.fn(async()=>mockNativeState),requestPermissionsAsync:jest.fn(async()=>({granted:true})),
 start:jest.fn((options:any)=>{mockPersist=!!options?.recordingOptions?.persist;mockNativeState='recognizing';mockEvents.get('start')?.({})}),
 stop:jest.fn(()=>{mockNativeState='inactive';mockAudioEnd();mockEvents.get('end')?.({})}),
 abort:jest.fn(()=>{mockNativeState='inactive';mockEvents.get('error')?.({error:'aborted'});mockAudioEnd();mockEvents.get('end')?.({})}),
 addListener:jest.fn((event:string,fn:(value:any)=>void)=>{mockEvents.set(event,fn);return {remove:()=>mockEvents.delete(event)}})};
jest.mock('expo-speech-recognition',()=>({get ExpoSpeechRecognitionModule(){return mockSpeech}}));
const renderer=require('react-test-renderer');
const program={id:'n2-fixture',title:'연습',unit:'구간' as const,sentences:[{id:1,ja:'皆さん、こんにちは。今日は勉強します。',ko:'문단 번역'}]};
let tree:any;
const all=(label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function');
const by=(label:string)=>all(label)[0];
/** 꺼진 버튼은 누를 수 없다(실제 Pressable과 같게). */
const enabled=(label:string)=>!!by(label)&&!by(label).props.disabled;
const press=(label:string)=>{const node=by(label);if(!node)throw new Error(`no button ${label}`);if(node.props.disabled)throw new Error(`disabled ${label}`);return renderer.act(async()=>node.props.onPress())};
const text=()=>tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join('')).join(' ');
const mount=(p:any=program,exit=jest.fn())=>renderer.act(async()=>{tree=renderer.create(<RadioShadowing program={p} initialIndex={0} canStart onExit={exit}/>)});
const say=(words:string)=>renderer.act(async()=>mockEvents.get('result')?.({results:[{transcript:words}]}));
beforeAll(()=>warmRender(()=>React.createElement(Text,null,'warm')),WARM_TIMEOUT);
beforeEach(()=>{jest.clearAllMocks();mockClips.length=0;mockDeleted.length=0;mockEvents.clear();mockNativeState='inactive';mockPersist=false;mockTake=0;mockSpeech.requestPermissionsAsync.mockResolvedValue({granted:true})});
afterEach(async()=>{await renderer.act(async()=>tree?.unmount());tree=null});

test('mic is user-triggered; after exact one-sentence device reading a mismatching transcript is explicit and never a score',async()=>{
 await mount();expect(mockSpeech.requestPermissionsAsync).not.toHaveBeenCalled();
 await press('일본어 한 문장 기기 읽기');expect(mockTts.speak.mock.calls[0][0]).toBe('皆さん、こんにちは。');expect(mockSeek).not.toHaveBeenCalled();
 await press('말하기 시작');expect(mockPause).toHaveBeenCalled();expect(mockStopCommute).toHaveBeenCalled();
 expect(mockSpeech.start).toHaveBeenCalledWith(expect.objectContaining({lang:'ja-JP',requiresOnDeviceRecognition:true,recordingOptions:expect.objectContaining({persist:true})}));
 await say('猫です');
 expect(text()).toContain('원문과 인식된 글자가 달라요.');expect(text()).toContain('발음 정확도 점수가 아니에요.');
 await press('다 했어요');expect(text()).toContain('들린 말을 확인했어요.');expect(text()).toContain('猫です');expect(text()).toContain('내가 말한 것 · 평가하지 않아요');
});
test('permission denial and silence never claim a completed utterance',async()=>{
 mockSpeech.requestPermissionsAsync.mockResolvedValueOnce({granted:false});await mount();await press('일본어 한 문장 기기 읽기');await press('말하기 시작');
 expect(text()).toContain('권한');expect(mockSpeech.start).not.toHaveBeenCalled();expect(text()).not.toContain('들린 말을 확인했어요.');
 await press('말하기 시작');await renderer.act(async()=>{mockNativeState='inactive';mockEvents.get('end')?.({})});
 expect(text()).toContain('들린 말이 없어요.');expect(text()).not.toContain('들린 말을 확인했어요.');expect(enabled('말하기 시작')).toBe(true);
});
test('cancel during permission prevents a late mic start and leaves no transcript or completed practice',async()=>{
 let release!:(value:{granted:boolean})=>void;mockSpeech.requestPermissionsAsync.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve}));await mount();await press('일본어 한 문장 기기 읽기');await press('말하기 시작');
 await press('발화 취소');await renderer.act(async()=>release({granted:true}));
 expect(mockSpeech.start).not.toHaveBeenCalled();expect(text()).toContain('취소했어요.');expect(text()).not.toContain('들린 말을 확인했어요.');
});
test('one clear exit: the top glass card has a single ✕ 연습 끝내기, no second close button',async()=>{
 const exit=jest.fn();await mount(program,exit);
 expect(all('연습 끝내기')).toHaveLength(1);expect(by('연습 나가기')).toBeUndefined();expect(by('따라 말하기 닫기')).toBeUndefined();
 expect(text()).toContain('따라 말하기 · 1 / ');await press('연습 끝내기');expect(exit).toHaveBeenCalledTimes(1);
});
const split={id:'n2-fx',title:'연습',unit:'구간' as const,sentences:[{id:'n2-fx-s001',ja:'皆さん、こんにちは。',ko:'안녕하세요.',audio:'n2-fx/s001',paragraph:1},{id:'n2-fx-s002',ja:'今日は勉強します。',ko:'오늘은 공부해요.',audio:'n2-fx/s002',paragraph:1}]};
test('a sentence with its own recording plays that clip (not TTS) under 한 문장 듣기 labels and says so in the info popover',async()=>{
 await mount(split);expect(by('한 문장 듣기')).toBeTruthy();expect(by('일본어 한 문장 기기 읽기')).toBeUndefined();
 await press('연습 안내 보기');expect(text()).toContain('한 문장 듣기는 이 문장만 따로 녹음한 소리예요.');expect(text()).not.toContain('기기 목소리');expect(text()).not.toContain('준비 중이에요');expect(text()).toContain('보상을 지급하지 않아요');
 await press('한 문장 듣기');expect(mockClips[0].source).toBe(701);expect(mockClips[0].status).toEqual(expect.objectContaining({shouldPlay:false,rate:1,pitchCorrectionQuality:'spectral'}));expect(mockTts.speak).not.toHaveBeenCalled();expect(mockPause).toHaveBeenCalled();
 expect(by('멈추기')).toBeTruthy();expect(text()).toContain('문장 녹음 듣는 중');
 await renderer.act(async()=>{mockClips[0].update({isLoaded:true,didJustFinish:true})});expect(by('한 문장 다시 듣기')).toBeTruthy();expect(mockClips[0].unloadAsync).toHaveBeenCalled();
});
test('stop while a clip plays unloads it; a sentence without a recording falls back to device TTS with device labels',async()=>{
 await mount(split);await press('한 문장 듣기');await press('멈추기');expect(mockClips[0].unloadAsync).toHaveBeenCalled();expect(by('한 문장 듣기')).toBeTruthy();
 await renderer.act(async()=>mockClips[0].update({isLoaded:true,didJustFinish:true}));expect(by('한 문장 다시 듣기')).toBeUndefined();
 await press('다음 연습 문장');expect(by('일본어 한 문장 기기 읽기')).toBeTruthy();await press('연습 안내 보기');expect(text()).toContain('한 문장 듣기는 일본어 기기 목소리예요.');expect(text()).not.toContain('준비 중이에요');
 await press('일본어 한 문장 기기 읽기');expect(mockTts.speak.mock.calls[0][0]).toBe('今日は勉強します。');expect(mockClips).toHaveLength(1);
 await press('이전 연습 문장');expect(by('한 문장 듣기')).toBeTruthy();
});
test('device-voice info text no longer promises upcoming N2 recordings',async()=>{
 await mount();await press('연습 안내 보기');expect(text()).toContain('한 문장 듣기는 일본어 기기 목소리예요.');expect(text()).not.toContain('준비 중이에요');
});
test('a recorded clip that fails to load falls back to the device voice for that tap',async()=>{
 require('expo-av').Audio.Sound.createAsync.mockRejectedValueOnce(new Error('missing'));await mount(split);await press('한 문장 듣기');
 expect(mockTts.speak.mock.calls[0][0]).toBe('皆さん、こんにちは。');expect(by('한 문장 다시 듣기')).toBeTruthy();expect(text()).not.toContain('문장 녹음을 열지 못했어요');
});

test('듣기 and 말하기 are separate buttons: speak first without listening, speak again without listening again, then listen',async()=>{
 await mount();expect(enabled('일본어 한 문장 기기 읽기')).toBe(true);expect(enabled('말하기 시작')).toBe(true);
 await press('말하기 시작');expect(mockSpeech.start).toHaveBeenCalledTimes(1);expect(mockTts.speak).not.toHaveBeenCalled();
 expect(enabled('일본어 한 문장 기기 읽기')).toBe(false); // the mic is open: no sound over it
 await say('皆さん、こんにちは。');await press('다 했어요');expect(text()).toContain('들린 말을 확인했어요.');expect(text()).not.toContain('원문과 인식된 글자가 달라요.');
 expect(enabled('말하기 시작')).toBe(true);await press('말하기 시작');expect(mockSpeech.start).toHaveBeenCalledTimes(2);expect(mockTts.speak).not.toHaveBeenCalled();
 await say('みなさん');await press('다 했어요');expect(text()).toContain('みなさん');
 await press('일본어 한 문장 기기 읽기');expect(mockTts.speak).toHaveBeenCalledTimes(1);expect(text()).toContain('みなさん');
 expect(by('일본어 한 문장 다시 기기 읽기')).toBeTruthy();await press('말하기 시작');expect(mockSpeech.start).toHaveBeenCalledTimes(3);
});
test('a natural recognizer end with words confirms by itself',async()=>{
 await mount();await press('말하기 시작');await say('猫です');
 await renderer.act(async()=>{mockNativeState='inactive';mockEvents.get('end')?.({})});
 expect(text()).toContain('들린 말을 확인했어요.');expect(by('말하기 시작')).toBeTruthy();
});

test('own voice: after an attempt with a recording a 내 목소리 button plays only that cache file; re-speak, next sentence and unmount delete it',async()=>{
 await mount(split);expect(by('방금 말한 내 목소리 듣기')).toBeUndefined();
 await press('말하기 시작');await say('皆さん');await press('다 했어요');
 expect(by('방금 말한 내 목소리 듣기')).toBeTruthy();expect(mockDeleted).toEqual([]);
 await press('방금 말한 내 목소리 듣기');expect(mockClips.at(-1)!.source).toEqual({uri:'file:///cache/take-1.wav'});expect(by('내 목소리 멈추기')).toBeTruthy();
 await renderer.act(async()=>mockClips.at(-1)!.update({isLoaded:true,didJustFinish:true}));expect(by('방금 말한 내 목소리 듣기')).toBeTruthy();
 // speak again without listening: the old take is gone before the new one is recorded
 await press('말하기 시작');expect(mockDeleted).toEqual(['file:///cache/take-1.wav']);expect(by('방금 말한 내 목소리 듣기')).toBeUndefined();
 await say('皆さん');await press('다 했어요');expect(by('방금 말한 내 목소리 듣기')).toBeTruthy();
 await press('다음 연습 문장');expect(mockDeleted).toContain('file:///cache/take-2.wav');expect(by('방금 말한 내 목소리 듣기')).toBeUndefined();
 // a cancelled turn's file is deleted as soon as it arrives
 await press('말하기 시작');await press('발화 취소');expect(mockDeleted).toContain('file:///cache/take-3.wav');expect(by('방금 말한 내 목소리 듣기')).toBeUndefined();
 await press('말하기 시작');await say('今日');await press('다 했어요');expect(by('방금 말한 내 목소리 듣기')).toBeTruthy();
 await renderer.act(async()=>tree.unmount());tree=null;expect(mockDeleted).toContain('file:///cache/take-4.wav');expect(mockDeleted).toHaveLength(4);
});
test('own voice is deleted when the app goes to the background (not on inactive); listening again keeps it',async()=>{
 const handlers:((s:string)=>void)[]=[],original=AppState.addEventListener;(AppState as any).addEventListener=(_e:string,fn:(s:string)=>void)=>{handlers.push(fn);return {remove:()=>{}}};
 try{
  await mount(split);await press('말하기 시작');await say('皆さん');await press('다 했어요');
  await press('한 문장 듣기');await renderer.act(async()=>mockClips.at(-1)!.update({isLoaded:true,didJustFinish:true}));expect(by('방금 말한 내 목소리 듣기')).toBeTruthy();expect(mockDeleted).toEqual([]);
  await renderer.act(async()=>handlers.forEach(fn=>fn('inactive'))); // the permission prompt makes the app inactive: practice keeps going
  expect(by('방금 말한 내 목소리 듣기')).toBeTruthy();expect(mockDeleted).toEqual([]);
  await renderer.act(async()=>handlers.forEach(fn=>fn('background')));
  expect(mockDeleted).toEqual(['file:///cache/take-1.wav']);expect(by('방금 말한 내 목소리 듣기')).toBeUndefined();expect(text()).toContain('연습을 멈췄어요.');
 }finally{(AppState as any).addEventListener=original}
});
test('recording start failure falls back to speaking without a recording',async()=>{
 mockSpeech.start.mockImplementationOnce((options:any)=>{if(options?.recordingOptions?.persist)throw new Error('no recorder')});
 await mount();await press('말하기 시작');
 expect(mockSpeech.start).toHaveBeenCalledTimes(2);expect(mockSpeech.start.mock.calls[1][0]).toEqual(expect.objectContaining({recordingOptions:{persist:false}}));
 await say('猫です');await press('다 했어요');expect(text()).toContain('猫です');expect(text()).toContain('들린 말을 확인했어요.');
 expect(by('방금 말한 내 목소리 듣기')).toBeUndefined();expect(text()).not.toContain('음성 인식을 시작하지 못했어요');
});
test('Korean meaning lives in the view-settings glass popover, not an on-screen switch',async()=>{
 await mount(split);expect(tree.root.findAllByType(Switch)).toHaveLength(0);expect(text()).not.toContain('안녕하세요.');
 await press('보기 설정');const sw=tree.root.findAllByType(Switch);expect(sw).toHaveLength(1);expect(sw[0].props.accessibilityLabel).toBe('한글 뜻 보기');
 await renderer.act(async()=>sw[0].props.onValueChange(true));expect(text()).toContain('안녕하세요.');
});
test('blocked while the focus timer runs (canStart false): both buttons are off and nothing starts',async()=>{
 await renderer.act(async()=>{tree=renderer.create(<RadioShadowing program={program} initialIndex={0} canStart={false} onExit={jest.fn()}/>)});
 expect(enabled('일본어 한 문장 기기 읽기')).toBe(false);expect(enabled('말하기 시작')).toBe(false);
});
test('without the native recognizer (web) speaking explains where it works',async()=>{
 const {Platform}=require('react-native'),os=Platform.OS;Platform.OS='web';
 try{await mount();await press('말하기 시작');expect(text()).toContain('지원하는 아이폰 빌드에서 사용할 수 있어요');expect(mockSpeech.start).not.toHaveBeenCalled()}finally{Platform.OS=os}
});

const recorderError=()=>renderer.act(async()=>{mockNativeState='inactive';mockEvents.get('error')?.({error:'audio-capture'});mockEvents.get('end')?.({})});
test('a recorder error mid-turn shows what was heard without confirming, and the next turn goes without recording',async()=>{
 await mount();await press('말하기 시작');await say('皆さん');await recorderError();
 expect(text()).toContain('皆さん');expect(text()).not.toContain('들린 말을 확인했어요.');expect(by('방금 말한 내 목소리 듣기')).toBeUndefined();expect(enabled('말하기 시작')).toBe(true);
 await press('말하기 시작');expect(mockSpeech.start.mock.calls.at(-1)![0]).toEqual(expect.objectContaining({recordingOptions:{persist:false}}));
 await say('皆さん');await press('다 했어요');expect(text()).toContain('들린 말을 확인했어요.');expect(by('방금 말한 내 목소리 듣기')).toBeUndefined();
});
test('a recorder error at start retries once at once without recording and says so',async()=>{
 mockSpeech.start.mockImplementationOnce((options:any)=>{mockPersist=!!options?.recordingOptions?.persist;mockNativeState='inactive';mockEvents.get('error')?.({error:'audio-capture'});mockEvents.get('end')?.({})});
 await mount();await press('말하기 시작');
 expect(mockSpeech.start).toHaveBeenCalledTimes(2);expect(mockSpeech.start.mock.calls[0][0].recordingOptions.persist).toBe(true);expect(mockSpeech.start.mock.calls[1][0]).toEqual(expect.objectContaining({recordingOptions:{persist:false}}));
 expect(text()).toContain('이번엔 내 목소리 녹음 없이 진행해요.');expect(enabled('다 했어요')).toBe(true);
 await say('猫です');await press('다 했어요');expect(text()).toContain('猫です');expect(text()).toContain('들린 말을 확인했어요.');
});
test('own-voice playback is off while the focus timer blocks practice',async()=>{
 await mount();await press('말하기 시작');await say('皆さん');await press('다 했어요');expect(enabled('방금 말한 내 목소리 듣기')).toBe(true);
 await renderer.act(async()=>tree.update(<RadioShadowing program={program} initialIndex={0} canStart={false} onExit={jest.fn()}/>));
 const glass=tree.root.findAll((n:any)=>n.props.label==='방금 말한 내 목소리 듣기'&&typeof n.props.onPress==='function')[0];expect(glass.props.disabled).toBe(true);
 const before=mockClips.length;await renderer.act(async()=>glass.props.onPress()); // even a stray press does nothing
expect(mockClips).toHaveLength(before);
});
test('deleteShadowTake only touches the cache folder',()=>{
 const {deleteShadowTake}=require('../features/routine/radioShadowVoice');
 deleteShadowTake('file:///documents/diary.m4a');deleteShadowTake(null);expect(mockDeleted).toEqual([]);
 deleteShadowTake('file:///cache/take-9.wav');expect(mockDeleted).toEqual(['file:///cache/take-9.wav']);
});

// #QLPX7: 따라 말하기에서도 듣기 속도를 고른다(플레이어와 같은 1×~2× 말풍선). 고른 속도는 저장된다.
test('listening speed: the 1× bubble sets the rate of 한 문장 듣기 and is remembered',async()=>{
 const settings=require('../features/routine/radio/radioSettingsStore');settings.resetRadioSettingsForTest();
 await mount(split);
 expect(by('듣기 속도').props.accessibilityValue).toEqual({text:'1배'});
 await press('듣기 속도');await press('1.5배');
 expect(settings.radioSettingsState().shadowRate).toBe(1.5);
 expect(by('듣기 속도').props.accessibilityValue).toEqual({text:'1.5배'});
 await press('한 문장 듣기');
 expect(mockClips[0].status).toEqual(expect.objectContaining({rate:1.5,pitchCorrectionQuality:'spectral'}));
 settings.resetRadioSettingsForTest();
});
