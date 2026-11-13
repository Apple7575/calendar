import React from 'react';
import {Text} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {RadioShadowing} from '../features/routine/RadioShadowing';
jest.mock('@react-navigation/native',()=>({useFocusEffect:()=>{}}));
jest.mock('expo-constants',()=>({__esModule:true,default:{appOwnership:null}}));
jest.mock('expo-av',()=>({Audio:{setAudioModeAsync:jest.fn(async()=>{})}}));
const mockTts={stop:jest.fn(async()=>{}),getAvailableVoicesAsync:jest.fn(async()=>[{identifier:'com.apple.ttsbundle.Kyoko',language:'ja-JP'}]),speak:jest.fn((_text:string,options:any)=>{options.onStart?.();options.onDone?.()})};
jest.mock('expo-speech',()=>({stop:()=>mockTts.stop(),getAvailableVoicesAsync:()=>mockTts.getAvailableVoicesAsync(),speak:(text:string,options:any)=>mockTts.speak(text,options)}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#111',textMuted:'#555',surface:'#fff',card:'#eee',primary:'#157',primarySoft:'#def',border:'#aaa'}})}));
jest.mock('../features/routine/RadioPodcastUI',()=>{const R=require('react'),{Text}=require('react-native');return {RadioIconButton:({label,onPress,disabled}:any)=>R.createElement(Text,{accessibilityLabel:label,onPress:disabled?undefined:onPress,disabled},label)}});
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text}=require('react-native');return {Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children)}});
const mockSeek=jest.fn(async(_index:number)=>{}),mockPause=jest.fn(async()=>{}),mockStopCommute=jest.fn(async()=>{});
jest.mock('../lib/longRadioPlayer',()=>({seekLongRadio:(i:number)=>mockSeek(i),pauseLongRadio:()=>mockPause()}));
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
beforeEach(()=>{jest.clearAllMocks();mockEvents.clear();mockNativeState='inactive';mockSpeech.requestPermissionsAsync.mockResolvedValue({granted:true})});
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
