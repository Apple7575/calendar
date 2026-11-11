import React from 'react';
import {Image,Text,TextInput,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {emptyData,routineDay} from '../lib/routineModel';
import {effortPhotoMinutes} from '../lib/effortPhoto';
import {EffortPhotoCard} from '../features/routine/EffortPhotoCard';
const renderer=require('react-test-renderer');
const mockState:{value:any}={value:null};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockState.value}));
jest.mock('../lib/showcase',()=>({useShowcase:()=>false}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#111',textMuted:'#666',inputBg:'#eee'}})}));
jest.mock('expo-crypto',()=>({randomUUID:()=> 'attempt'}));
jest.mock('../lib/effortPhotoCamera',()=>({captureEffortPhoto:jest.fn(),discardEffortPhotos:jest.fn(async()=>{}),pruneEffortPhotos:jest.fn()}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{View,Text}=require('react-native'),box=({children}:any)=>R.createElement(View,null,children);
 const button=({label,onPress,disabled,loading}:any)=>R.createElement(Text,{testID:'action',label,onPress,disabled:disabled||loading},label);
 return {CardView:box,Copy:box,Notice:box,Action:button,Link:button};
});
const camera=require('../lib/effortPhotoCamera');
const photo=(hash:string)=>({uri:'file://'+hash,hash:hash.repeat(64),base64:'jpeg'+hash});
// Warm the actual native components before timing a multi-step photo journey.
beforeAll(()=>warmRender(()=><View><Image source={{uri:'warm'}}/><TextInput/><Text>준비</Text></View>),WARM_TIMEOUT);
beforeEach(()=>{
 jest.clearAllMocks();
 const value={data:emptyData(),dayKey:routineDay(),ready:true,accountId:'test',update:async(fn:any)=>{value.data=fn(value.data)}};mockState.value=value;
 camera.captureEffortPhoto.mockResolvedValueOnce(photo('a')).mockResolvedValueOnce(photo('b'));
});
const press=async(tree:any,label:string)=>{
 const node=tree.root.findAll((n:any)=>n.props.testID==='action'&&n.props.label===label)[0];
 expect(node).toBeDefined();expect(node.props.disabled).toBeFalsy();
 await renderer.act(async()=>node.props.onPress());
};
async function photos(analyze?:any){
 let tree:any;await renderer.act(async()=>{tree=renderer.create(<EffortPhotoCard analyze={analyze}/>)});
 await press(tree,'청소 사진 시작');
 await renderer.act(async()=>tree.root.findByType(TextInput).props.onChangeText('책상 오른쪽 한 칸'));
 await press(tree,'청소 전 사진 찍기');await press(tree,'청소 후 사진 찍기');return tree;
}
test('real buttons use a fake response, save reward and erase both pictures',async()=>{
 const analyze=jest.fn(async(input:any)=>({id:input.id,stage:'partial'})),tree=await photos(analyze);
 await press(tree,'전후 사진 판정하기');
 expect(analyze).toHaveBeenCalledWith(expect.objectContaining({scope:'책상 오른쪽 한 칸'}),expect.anything());
 expect(effortPhotoMinutes(mockState.value.data,mockState.value.dayKey)).toBe(5);
 expect(camera.discardEffortPhotos).toHaveBeenCalledWith([photo('a'),photo('b')]);
 await renderer.act(async()=>tree.unmount());
});
test('production stays unconnected and cannot award a fake success',async()=>{
 const tree=await photos();const button=tree.root.findAll((n:any)=>n.props.testID==='action'&&n.props.label==='전후 사진 판정하기')[0];
 expect(button.props.disabled).toBe(true);expect(effortPhotoMinutes(mockState.value.data,mockState.value.dayKey)).toBe(0);
 await press(tree,'사진 지우고 닫기');expect(camera.discardEffortPhotos).toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});
test('closing while response is waiting cancels the attempt and late result pays nothing',async()=>{
 let resolve!:(r:unknown)=>void;const analyze=()=>new Promise(r=>{resolve=r}),tree=await photos(analyze);
 const button=tree.root.findAll((n:any)=>n.props.testID==='action'&&n.props.label==='전후 사진 판정하기')[0];
 await renderer.act(async()=>{button.props.onPress();await Promise.resolve()});
 await press(tree,'사진 지우고 닫기');
 await renderer.act(async()=>{resolve({id:'attempt',stage:'complete'});await Promise.resolve()});
 expect(effortPhotoMinutes(mockState.value.data,mockState.value.dayKey)).toBe(0);
 await renderer.act(async()=>tree.unmount());
});
