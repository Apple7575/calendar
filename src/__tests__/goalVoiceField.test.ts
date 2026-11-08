// BL-64: the goal form's 15-second recorder and the emergency card's play line, rendered.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text}=require('react-native');
 const press=({label,onPress,dot}:any)=>R.createElement(Text,{onPress,testID:'press',dot},label);
 return {Action:press,Link:press,Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children)};
});
jest.mock('../features/routine/FeatureBoundary',()=>({FeatureBoundary:({children}:any)=>children}));
const mockSwitches={goalVoice:true};
jest.mock('../lib/featureSwitches',()=>({useFeatureSwitches:()=>mockSwitches}));
jest.mock('../lib/showcase',()=>({useShowcase:()=>false}));
const mockSaved:{uri:string|null}={uri:null};
const mockDiscard=jest.fn();
jest.mock('../lib/goalVoice',()=>({GOAL_VOICE_SECONDS:15,goalVoiceSupported:()=>true,goalVoiceUri:()=>mockSaved.uri,discardGoalVoiceTake:(u:string)=>mockDiscard(u)}));
const mockRecording={stopAndUnloadAsync:jest.fn(async()=>{}),getURI:jest.fn(()=>'file:///cache/take.m4a')};
const mockSound={stopAsync:jest.fn(async()=>{}),unloadAsync:jest.fn(async()=>{}),setOnPlaybackStatusUpdate:jest.fn()};
const mockAudio={
 requestPermissionsAsync:jest.fn(async()=>({granted:true})),setAudioModeAsync:jest.fn(async()=>{}),
 Recording:{createAsync:jest.fn(async()=>({recording:mockRecording}))},RecordingOptionsPresets:{HIGH_QUALITY:{}},
 Sound:{createAsync:jest.fn(async()=>({sound:mockSound}))},
};
jest.mock('expo-av',()=>({Audio:mockAudio}));

const {GoalVoiceField,GoalVoicePlay}=require('../features/routine/GoalVoice');
const renderer=require('react-test-renderer');
const labels=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
const tap=async(tree:any,label:string)=>{const el=tree.root.findAll((n:any)=>n.props.testID==='press'&&[n.props.children].flat().join('')===label)[0];if(!el)throw new Error('no '+label+' in '+labels(tree).join(' | '));await renderer.act(async()=>{await el.props.onPress();});};
async function mount(el:React.ReactElement){let tree:any;await renderer.act(async()=>{tree=renderer.create(el)});return tree;}

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{jest.clearAllMocks();mockSwitches.goalVoice=true;mockSaved.uri=null;mockAudio.requestPermissionsAsync.mockResolvedValue({granted:true});});

test('record, stop, and the take goes to the form; nothing is saved to a file yet',async()=>{
 const onChange=jest.fn();
 const tree=await mount(React.createElement(GoalVoiceField,{value:{kind:'keep'},onChange}));
 expect(labels(tree)).toContain('이유를 내 목소리로 (선택 · 15초)');
 // Sophie: the phone's own iCloud backup can hold it, so not '이 폰에만 저장돼요'.
 expect(labels(tree)).toContain('녹음은 우리 서버로는 보내지 않아요. 이 폰(과 아이폰 자체 백업)에만 있어요. 긴급 해제 화면에서 누르면 들려요.');
 await tap(tree,'녹음 시작');
 expect(mockAudio.Recording.createAsync).toHaveBeenCalledTimes(1);
 expect(labels(tree).some((l:string)=>l.startsWith('녹음 중 0초 / 15초'))).toBe(true);
 expect(tree.root.findAllByType(Text).filter((n:any)=>n.props.testID==='press'&&n.props.dot===true)).toHaveLength(1); // Diana: a red dot while recording
 await tap(tree,'녹음 중 0초 / 15초 · 멈추기');
 expect(mockRecording.stopAndUnloadAsync).toHaveBeenCalled();
 expect(onChange).toHaveBeenCalledWith({kind:'take',uri:'file:///cache/take.m4a'});
 await renderer.act(async()=>tree.unmount());
});
test('it stops by itself at 15 seconds',async()=>{
 jest.useFakeTimers();
 try{
  const onChange=jest.fn(),tree=await mount(React.createElement(GoalVoiceField,{value:{kind:'keep'},onChange}));
  await tap(tree,'녹음 시작');
  await renderer.act(async()=>{jest.advanceTimersByTime(14999);});expect(onChange).not.toHaveBeenCalled();
  await renderer.act(async()=>{jest.advanceTimersByTime(1);});
  await renderer.act(async()=>{await Promise.resolve();});
  expect(onChange).toHaveBeenCalledWith({kind:'take',uri:'file:///cache/take.m4a'});
  await renderer.act(async()=>tree.unmount());
 }finally{jest.useRealTimers();}
});
test('without the microphone it says so and does not record',async()=>{
 mockAudio.requestPermissionsAsync.mockResolvedValue({granted:false});
 const tree=await mount(React.createElement(GoalVoiceField,{value:{kind:'keep'},onChange:jest.fn()}));
 await tap(tree,'녹음 시작');
 expect(mockAudio.Recording.createAsync).not.toHaveBeenCalled();
 expect(labels(tree)).toContain('마이크 권한이 꺼져 있어요. 아이폰 설정에서 켜 주세요.');
 await renderer.act(async()=>tree.unmount());
});
test('a saved voice can be heard again, retaken or removed (removal waits for save)',async()=>{
 mockSaved.uri='file:///doc/goal-voice/goal-1.m4a';
 const onChange=jest.fn(),tree=await mount(React.createElement(GoalVoiceField,{goalId:'goal-1',value:{kind:'keep'},onChange}));
 expect(labels(tree)).toEqual(expect.arrayContaining(['들어 보기','다시 녹음','지우기']));
 await tap(tree,'지우기');
 expect(onChange).toHaveBeenCalledWith({kind:'remove'});
 await renderer.act(async()=>tree.unmount());
});
test('switch off: no recorder and no play line',async()=>{
 mockSwitches.goalVoice=false;mockSaved.uri='file:///doc/goal-voice/goal-1.m4a';
 const a=await mount(React.createElement(GoalVoiceField,{value:{kind:'keep'},onChange:jest.fn()}));
 const b=await mount(React.createElement(GoalVoicePlay,{goalId:'goal-1'}));
 expect(labels(a)).toEqual([]);expect(labels(b)).toEqual([]);
 await renderer.act(async()=>{a.unmount();b.unmount();});
});
test('emergency card: nothing without a voice; with one, it plays only when tapped',async()=>{
 const none=await mount(React.createElement(GoalVoicePlay,{goalId:'goal-1'}));
 expect(labels(none)).toEqual([]);
 await renderer.act(async()=>none.unmount());
 mockSaved.uri='file:///doc/goal-voice/goal-1.m4a';
 const tree=await mount(React.createElement(GoalVoicePlay,{goalId:'goal-1'}));
 expect(mockAudio.Sound.createAsync).not.toHaveBeenCalled();
 await tap(tree,'내 목소리로 이유 듣기');
 expect(mockAudio.Sound.createAsync).toHaveBeenCalledWith({uri:'file:///doc/goal-voice/goal-1.m4a'},{shouldPlay:true});
 expect(labels(tree)).toContain('그만 듣기'); // Diana: says what stops
 await renderer.act(async()=>tree.unmount());
});
