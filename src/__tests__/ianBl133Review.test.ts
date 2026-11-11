import React from 'react';
import {Text} from 'react-native';
import {focusFlowStage} from '../lib/focusFlow';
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
let tree:any,photoChange:jest.Mock;
const FINISH_ROW='이 과목 공부 마치기';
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
 photoChange=jest.fn();
 await act(async()=>{tree=create(React.createElement(HandwritingStudy,{onPhotoChange:photoChange,moreRows:React.createElement(Text,null,FINISH_ROW)}))});
 await press('노트 사진 찍기');
});
afterEach(async()=>{await act(async()=>tree.unmount())});
const startReading=async()=>{await act(async()=>{void button('AI로 읽기')!.props.onPress()})};

test('independent review: an empty readable result can be removed without saving',async()=>{
 read.mockResolvedValueOnce({analysis:{quality:'readable',lines:[],languages:['ko'],message:''},ownerId:'me'});
 await startReading();
 await press('이 사진 빼기');
 expect(photoChange).toHaveBeenLastCalledWith(false);
 expect(text()).toContain(FINISH_ROW);
 expect(useRoutine().update).not.toHaveBeenCalled();
});

test('independent review: a failed pending-page write is not retried by removing the photo',async()=>{
 read.mockResolvedValueOnce({analysis:{quality:'readable',lines:['가'.repeat(100)],languages:['ko'],message:''},ownerId:'me'});
 useRoutine().update.mockRejectedValueOnce(new Error('Synthetic storage failure'));
 await startReading();
 expect(useRoutine().update).toHaveBeenCalledTimes(1);
 await press('이 사진 빼기');
 expect(useRoutine().update).toHaveBeenCalledTimes(1);
 expect(text()).not.toContain('Synthetic storage failure');
 expect(text()).toContain(FINISH_ROW);
});

test('independent review: mismatched owner cannot save and can leave the photo',async()=>{
 read.mockResolvedValueOnce({analysis:{quality:'readable',lines:['가'],languages:['ko'],message:''},ownerId:'another-synthetic-owner'});
 await startReading();
 expect(useRoutine().update).not.toHaveBeenCalled();
 await press('이 사진 빼기');
 expect(text()).toContain(FINISH_ROW);
 expect(photoChange).toHaveBeenLastCalledWith(false);
});

test('independent review: dropping a failed second photo preserves the first pending page',async()=>{
 const pending={id:'pending',imageHash:'first-page',subject:'수능',analysis:{quality:'readable',lines:['나'.repeat(100)],languages:['ko'],message:''}};
 const state=useRoutine();state.data={...state.data,handwritingPending:pending};
 await act(async()=>tree.update(React.createElement(HandwritingStudy,{onPhotoChange:photoChange,moreRows:React.createElement(Text,null,FINISH_ROW)})));
 read.mockRejectedValueOnce(new Error('Synthetic second-page failure'));
 await press('AI로 읽기 · 2장째');
 await press('이 사진 빼기');
 expect(state.data.handwritingPending).toBe(pending);
 expect(useRoutine().update).not.toHaveBeenCalled();
 expect(button('1장 빼기')).toBeDefined();
 expect(text()).not.toContain('Synthetic second-page failure');
 expect(photoChange).toHaveBeenLastCalledWith(false);
});

