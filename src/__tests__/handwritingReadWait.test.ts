import React from 'react';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Crypto from 'expo-crypto';
import {emptyData} from '../lib/routineModel';
import {recognizeHandwriting} from '../lib/handwritingApi';
import {HandwritingStudy} from '../features/routine/HandwritingStudy';
import {warmRender,WARM_TIMEOUT} from './warmRender';
// jest-expo brings react-test-renderer without type declarations.
const {act,create}=require('react-test-renderer');
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async()=>null),setItem:jest.fn(async()=>undefined)}));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('expo-image-picker',()=>({requestCameraPermissionsAsync:jest.fn(),launchCameraAsync:jest.fn()}));
jest.mock('expo-image-manipulator',()=>({manipulateAsync:jest.fn(),SaveFormat:{JPEG:'jpeg'}}));
jest.mock('expo-crypto',()=>({digestStringAsync:jest.fn(),randomUUID:()=>'id',CryptoDigestAlgorithm:{SHA256:'SHA-256'}}));
jest.mock('../lib/handwritingApi',()=>({recognizeHandwriting:jest.fn()}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:jest.fn()})}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:jest.fn()}));
jest.mock('../features/routine/ui',()=>{
 const {createElement:h}=jest.requireActual('react'),rn=jest.requireActual('react-native');
 const press=({label,onPress,disabled}:{label:string;onPress:()=>void;disabled?:boolean})=>h(rn.Pressable,{onPress,disabled,accessibilityRole:'button'},h(rn.Text,null,label));
 const Notice=({children}:{children:React.ReactNode})=>h(rn.View,null,h(rn.Text,null,children));
 return {Notice,Action:press,Link:press,CardView:({children}:{children:React.ReactNode})=>h(rn.View,null,children),Copy:({children}:{children:React.ReactNode})=>h(rn.Text,null,children)};
});
const {useRoutine}=jest.requireMock('../features/routine/RoutineProvider');
const picker=ImagePicker as jest.Mocked<typeof ImagePicker>;
const read=recognizeHandwriting as jest.Mock;
let tree:any;
const text=()=>JSON.stringify(tree.toJSON());
const button=(label:string)=>tree.root.findAll((n:{props:{label?:string}})=>n.props.label===label)[0];
const press=async(label:string)=>{await act(async()=>{await button(label)!.props.onPress()})};
const readyData=()=>({...emptyData(),outputDraft:{id:'d',subject:'수능',startedAt:new Date().toISOString()},bookSessions:[{id:'s',subject:'수능',startedAt:new Date().toISOString(),completedAt:new Date().toISOString(),seconds:1500,note:'',next:'',rewardMode:'output' as const}]});
const routine=()=>({data:readyData(),dayKey:'2026-11-03',update:jest.fn(async()=>undefined),accountId:'me',native:null});
const named=(name:string,message:string)=>Object.assign(new Error(message),{name});
/** Waits as the real reader does: it ends only when told to stop. */
const untilStopped=(_:string,signal:AbortSignal)=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(named('AbortError','stopped'))));
beforeAll(async()=>{
 useRoutine.mockReturnValue(routine());
 await warmRender(()=>React.createElement(HandwritingStudy));
},WARM_TIMEOUT);
beforeEach(async()=>{
 jest.clearAllMocks();
 useRoutine.mockReturnValue(routine());
 picker.requestCameraPermissionsAsync.mockResolvedValue({granted:true,canAskAgain:true,status:'granted',expires:'never'} as never);
 picker.launchCameraAsync.mockResolvedValue({canceled:false,assets:[{uri:'file:a.jpg',width:1000,height:1400}]} as never);
 (ImageManipulator.manipulateAsync as jest.Mock).mockResolvedValue({uri:'file:b.jpg',base64:'photo'});
 (Crypto.digestStringAsync as jest.Mock).mockResolvedValue('hash');
 await act(async()=>{tree=create(React.createElement(HandwritingStudy))});
 await press('노트 사진 찍기');
});
afterEach(async()=>{await act(async()=>tree.unmount())});
const startReading=async()=>{await act(async()=>{void button('AI로 읽기')!.props.onPress()})};

test('while reading there is a cancel button, and cancelling keeps the photo without an error',async()=>{
 read.mockImplementation(untilStopped);
 await startReading();
 expect(button('손글씨를 읽고 있어요…')).toBeDefined();
 await press('취소');
 expect(read.mock.calls[0][1].aborted).toBe(true);
 expect(button('AI로 읽기')).toBeDefined();
 expect(button('취소')).toBeUndefined();
 expect(text()).toContain('이 사진을 읽을까요?');
 expect(text()).not.toContain('사진을 읽지 못했어요');
});
test('a timeout explains itself and the button tries again with the same photo',async()=>{
 read.mockRejectedValueOnce(named('TimeoutError','시간이 너무 오래 걸렸어요.'));
 await startReading();
 expect(text()).toContain('시간이 너무 오래 걸렸어요.');
 expect(button('손글씨를 읽고 있어요…')).toBeUndefined();
 read.mockImplementation(untilStopped);
 await press('다시 시도');
 expect(read).toHaveBeenCalledTimes(2);
 expect(read.mock.calls[1][0]).toBe('photo');
 expect(text()).not.toContain('시간이 너무 오래 걸렸어요.');
 await press('취소');
});
test('other failures keep the ordinary button',async()=>{
 read.mockRejectedValueOnce(new Error('사진을 읽지 못했어요. 연결을 확인하고 다시 시도해 주세요.'));
 await startReading();
 expect(button('다시 시도')).toBeUndefined();
 expect(button('AI로 읽기')).toBeDefined();
});
test('choosing another photo does not claim to be reading',async()=>{
 picker.launchCameraAsync.mockImplementation((()=>new Promise(()=>{})) as never);
 await act(async()=>{void button('다른 노트 찍기')!.props.onPress()});
 expect(button('손글씨를 읽고 있어요…')).toBeUndefined();
 expect(button('취소')).toBeUndefined();
});
