import React from 'react';
import {Text} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {RadioShadowing} from '../features/routine/RadioShadowing';
jest.mock('@react-navigation/native',()=>({useFocusEffect:()=>{}}));
jest.mock('expo-constants',()=>({__esModule:true,default:{appOwnership:null}}));
const mockClips:{source:any;status:any;update:(s:any)=>void;unloadAsync:jest.Mock}[]=[];
jest.mock('expo-av',()=>({Audio:{PitchCorrectionQuality:{High:'spectral'},setAudioModeAsync:jest.fn(async()=>{}),Sound:{createAsync:jest.fn(async(source:any,status:any,update:(s:any)=>void)=>{const unloadAsync=jest.fn(async()=>{});mockClips.push({source,status,update,unloadAsync});return {sound:{unloadAsync,playAsync:jest.fn(async()=>({isLoaded:true}))},status:{isLoaded:true}}})}}}));
jest.mock('../../assets/radio/n2SentenceAudio',()=>({n2SentenceAudio:{'n2-fx/s001':701},radioPrepAudio:{}}));
const mockTts={stop:jest.fn(async()=>{}),getAvailableVoicesAsync:jest.fn(async()=>[{identifier:'com.apple.ttsbundle.Kyoko',language:'ja-JP'}]),speak:jest.fn((_text:string,options:any)=>{options.onStart?.();options.onDone?.()})};
jest.mock('expo-speech',()=>({stop:()=>mockTts.stop(),getAvailableVoicesAsync:()=>mockTts.getAvailableVoicesAsync(),speak:(text:string,options:any)=>mockTts.speak(text,options)}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#111',textMuted:'#555',surface:'#fff',card:'#eee',primary:'#157',primarySoft:'#def',border:'#aaa'}})}));
jest.mock('../features/routine/RadioPodcastUI',()=>{const R=require('react'),{Text}=require('react-native');return {RadioIconButton:({label,onPress,disabled}:any)=>R.createElement(Text,{accessibilityLabel:label,onPress:disabled?undefined:onPress,disabled},label)}});
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text}=require('react-native');return {Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children)}});
const mockSeek=jest.fn(async(_index:number)=>{}),mockPause=jest.fn(async()=>{}),mockStopCommute=jest.fn(async()=>{});
jest.mock('../lib/longRadioPlayer',()=>({setLongRadioMediaTitle:()=>{},seekLongRadio:(i:number)=>mockSeek(i),pauseLongRadio:()=>mockPause()}));
jest.mock('../lib/commuteRadioPlayer',()=>({stopRadio:()=>mockStopCommute()}));
const mockEvents=new Map<string,(event:any)=>void>();
let mockNativeState='inactive';
const mockSpeech={isRecognitionAvailable:jest.fn(()=>true),supportsOnDeviceRecognition:jest.fn(()=>true),getStateAsync:jest.fn(async()=>mockNativeState),requestPermissionsAsync:jest.fn(async()=>({granted:true})),start:jest.fn(()=>{mockNativeState='recognizing';mockEvents.get('start')?.({})}),stop:jest.fn(()=>{mockNativeState='inactive';mockEvents.get('end')?.({})}),abort:jest.fn(()=>{mockNativeState='inactive';mockEvents.get('error')?.({error:'aborted'});mockEvents.get('end')?.({})}),addListener:jest.fn((event:string,fn:(value:any)=>void)=>{mockEvents.set(event,fn);return {remove:()=>mockEvents.delete(event)}})};
jest.mock('expo-speech-recognition',()=>({get ExpoSpeechRecognitionModule(){return mockSpeech}}));
const renderer=require('react-test-renderer');
const program={id:'n2-fixture',title:'연습',unit:'구간' as const,sentences:[{id:1,ja:'皆さん、こんにちは。今日は勉強します。',ko:'문단 번역'}]};
let tree:any;
const by=(label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function')[0];
const press=(label:string)=>renderer.act(async()=>by(label).props.onPress());
const text=()=>tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join('')).join(' ');
const mount=()=>renderer.act(async()=>{tree=renderer.create(<RadioShadowing program={program} initialIndex={0} canStart onExit={jest.fn()}/>)});
beforeAll(()=>warmRender(()=>React.createElement(Text,null,'warm')),WARM_TIMEOUT);
beforeEach(()=>{jest.clearAllMocks();mockClips.length=0;mockEvents.clear();mockNativeState='inactive';mockSpeech.requestPermissionsAsync.mockResolvedValue({granted:true})});
afterEach(async()=>{await renderer.act(async()=>tree?.unmount());tree=null});

test('mic is user-triggered after exact one-sentence device reading; actual mismatching transcript is explicit and never a score',async()=>{
 await mount();expect(mockSpeech.requestPermissionsAsync).not.toHaveBeenCalled();
 await press('일본어 한 문장 기기 읽기');expect(mockTts.speak.mock.calls[0][0]).toBe('皆さん、こんにちは。');expect(mockSeek).not.toHaveBeenCalled();
 await press('일본어 따라 말하기 시작');expect(mockPause).toHaveBeenCalled();expect(mockStopCommute).toHaveBeenCalled();expect(mockSpeech.start).toHaveBeenCalledWith(expect.objectContaining({lang:'ja-JP',requiresOnDeviceRecognition:true}));
 await renderer.act(async()=>mockEvents.get('result')?.({results:[{transcript:'猫です'}]}));
 expect(text()).toContain('원문과 인식된 글자가 달라요.');expect(text()).toContain('발음 정확도 점수가 아니에요.');
 await press('들린 말 확인');expect(text()).toContain('들린 말을 확인했어요.');expect(text()).toContain('猫です');
});
test('permission denial and silence never claim a completed utterance',async()=>{
 mockSpeech.requestPermissionsAsync.mockResolvedValueOnce({granted:false});await mount();await press('일본어 한 문장 기기 읽기');await press('일본어 따라 말하기 시작');
 expect(text()).toContain('권한');expect(mockSpeech.start).not.toHaveBeenCalled();expect(text()).not.toContain('들린 말을 확인했어요.');
 await press('일본어 따라 말하기 시작');await renderer.act(async()=>{mockNativeState='inactive';mockEvents.get('end')?.({})});
 expect(text()).toContain('들린 말이 없어요.');expect(text()).not.toContain('들린 말을 확인했어요.');
});
test('cancel during permission prevents a late mic start and leaves no transcript or completed practice',async()=>{
 let release!:(value:{granted:boolean})=>void;mockSpeech.requestPermissionsAsync.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve}));await mount();await press('일본어 한 문장 기기 읽기');await press('일본어 따라 말하기 시작');
 await press('발화 취소');await renderer.act(async()=>release({granted:true}));
 expect(mockSpeech.start).not.toHaveBeenCalled();expect(text()).toContain('취소했어요.');expect(text()).not.toContain('들린 말을 확인했어요.');
});
test('one clear exit: the panel offers a labelled 연습 끝내기 button, not a second close icon',async()=>{
 const exit=jest.fn();await renderer.act(async()=>{tree=renderer.create(<RadioShadowing program={program} initialIndex={0} canStart onExit={exit}/>)});
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='연습 나가기')).toHaveLength(0);
 expect(text()).toContain('연습 끝내기');await press('연습 끝내기');expect(exit).toHaveBeenCalledTimes(1);
});
const split={id:'n2-fx',title:'연습',unit:'구간' as const,sentences:[{id:'n2-fx-s001',ja:'皆さん、こんにちは。',ko:'안녕하세요.',audio:'n2-fx/s001',paragraph:1},{id:'n2-fx-s002',ja:'今日は勉強します。',ko:'오늘은 공부해요.',audio:'n2-fx/s002',paragraph:1}]};
const mountSplit=()=>renderer.act(async()=>{tree=renderer.create(<RadioShadowing program={split} initialIndex={0} canStart onExit={jest.fn()}/>)});
test('a sentence with its own recording plays that clip (not TTS) under 한 문장 듣기 labels and says so in the info text',async()=>{
 await mountSplit();expect(by('한 문장 듣기')).toBeTruthy();expect(by('일본어 한 문장 기기 읽기')).toBeUndefined();
 await press('연습 안내 보기');expect(text()).toContain('한 문장 듣기는 이 문장만 따로 녹음한 소리예요.');expect(text()).not.toContain('기기 목소리');expect(text()).not.toContain('준비 중이에요');expect(text()).toContain('보상을 지급하지 않아요');
 await press('한 문장 듣기');expect(mockClips[0].source).toBe(701);expect(mockClips[0].status).toEqual(expect.objectContaining({shouldPlay:false,rate:1,pitchCorrectionQuality:'spectral'}));expect(mockTts.speak).not.toHaveBeenCalled();expect(mockPause).toHaveBeenCalled();
 expect(by('멈추기')).toBeTruthy();expect(text()).toContain('문장 녹음 듣는 중');
 await renderer.act(async()=>{mockClips[0].update({isLoaded:true,didJustFinish:true})});expect(by('일본어 따라 말하기 시작')).toBeTruthy();expect(mockClips[0].unloadAsync).toHaveBeenCalled();
});
test('stop while a clip plays unloads it; a sentence without a recording falls back to device TTS with device labels',async()=>{
 await mountSplit();await press('한 문장 듣기');await press('멈추기');expect(mockClips[0].unloadAsync).toHaveBeenCalled();expect(by('한 문장 듣기')).toBeTruthy();
 await renderer.act(async()=>mockClips[0].update({isLoaded:true,didJustFinish:true}));expect(by('일본어 따라 말하기 시작')).toBeUndefined();
 await press('다음 연습 문장');expect(by('일본어 한 문장 기기 읽기')).toBeTruthy();await press('연습 안내 보기');expect(text()).toContain('한 문장 듣기는 일본어 기기 목소리예요.');expect(text()).not.toContain('준비 중이에요');
 await press('일본어 한 문장 기기 읽기');expect(mockTts.speak.mock.calls[0][0]).toBe('今日は勉強します。');expect(mockClips).toHaveLength(1);
});
test('device-voice info text no longer promises upcoming N2 recordings',async()=>{
 await mount();await press('연습 안내 보기');expect(text()).toContain('한 문장 듣기는 일본어 기기 목소리예요.');expect(text()).not.toContain('준비 중이에요');
});
test('a recorded clip that fails to load falls back to the device voice for that tap',async()=>{
 require('expo-av').Audio.Sound.createAsync.mockRejectedValueOnce(new Error('missing'));await mountSplit();await press('한 문장 듣기');
 expect(mockTts.speak.mock.calls[0][0]).toBe('皆さん、こんにちは。');expect(by('일본어 따라 말하기 시작')).toBeTruthy();expect(text()).not.toContain('문장 녹음을 열지 못했어요');
});
