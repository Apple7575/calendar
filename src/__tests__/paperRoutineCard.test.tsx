import React from 'react';
import {PaperRoutineCard} from '../features/paperRoutine/PaperRoutineCard';
import {routineDay} from '../lib/routineModel';
import {warmRender,WARM_TIMEOUT} from './warmRender';
const {act,create}=require('react-test-renderer');
jest.mock('expo-crypto',()=>({randomUUID:()=> '12345678-1234-4123-8123-123456789abc'}));
jest.mock('../lib/showcase',()=>({useShowcase:()=>false}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:jest.fn()}));
jest.mock('../features/paperRoutine/platform',()=>({capturePaperPhoto:jest.fn(),openPaperPrint:jest.fn(),printPaper:jest.fn(),paperAdapter:{get:jest.fn(),set:jest.fn(),copyPhoto:jest.fn(),ownsPhoto:()=>true,now:()=>Date.now()}}));
jest.mock('../features/routine/ui',()=>{
 const {createElement:h}=jest.requireActual('react'),{View,Text,Pressable,TextInput}=jest.requireActual('react-native');
 const Button=({label,onPress,disabled,loading}:{label:string;onPress:()=>void;disabled?:boolean;loading?:boolean})=>h(Pressable,{onPress,disabled:disabled||loading},h(Text,null,label));
 return {Action:Button,Link:Button,Choice:Button,IconAction:Button,Copy:({children}:{children:React.ReactNode})=>h(Text,null,children),Notice:({children}:{children:React.ReactNode})=>h(Text,null,children),CardView:({children}:{children:React.ReactNode})=>h(View,null,children),Field:({label,value,onChangeText}:{label:string;value:string;onChangeText:(v:string)=>void})=>h(TextInput,{accessibilityLabel:label,value,onChangeText})};
});
const {useRoutine}=jest.requireMock('../features/routine/RoutineProvider'),{paperAdapter,capturePaperPhoto,printPaper}=jest.requireMock('../features/paperRoutine/platform');
let tree:any,owner='a';const values=new Map<string,string>();
const button=(label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label||n.props.label===label)[0];
const text=()=>JSON.stringify(tree.toJSON());
const press=async(label:string)=>act(async()=>{const b=button(label);expect(b).toBeDefined();b.props.onPress();});
beforeAll(async()=>{useRoutine.mockImplementation(()=>({ready:true,accountId:owner,dayKey:routineDay()}));paperAdapter.get.mockResolvedValue(null);await warmRender(()=>React.createElement(PaperRoutineCard,{phase:'night'}));},WARM_TIMEOUT);
beforeEach(async()=>{
 jest.clearAllMocks();values.clear();owner='a';paperAdapter.get.mockImplementation(async(k:string)=>values.get(k)??null);paperAdapter.set.mockImplementation(async(k:string,v:string)=>{values.set(k,v);});paperAdapter.copyPhoto.mockResolvedValue('file:///owned/new.jpg');
 await act(async()=>{tree=create(<PaperRoutineCard phase="night"/>);});
});
afterEach(async()=>act(async()=>tree.unmount()));
test('empty night creates one stable sheet; photo requires explicit matching-ID confirmation',async()=>{
 await press('내일 종이 양식 만들기');expect(text()).toContain('종이 번호');expect(button('인쇄한 종이 밤 사진 찍기').props.disabled).toBe(true);
 await press('인쇄된 종이 ID가 위 ID와 같아요');expect(button('인쇄한 종이 밤 사진 찍기').props.disabled).toBe(false);expect(paperAdapter.set).toHaveBeenCalledTimes(1);
});
test('denied camera offers settings and cancel never adds a metadata write',async()=>{
 await press('내일 종이 양식 만들기');await press('인쇄된 종이 ID가 위 ID와 같아요');capturePaperPhoto.mockResolvedValueOnce({kind:'denied'});await press('인쇄한 종이 밤 사진 찍기');expect(button('카메라 설정 열기')).toBeDefined();
 capturePaperPhoto.mockResolvedValueOnce({kind:'canceled'});await press('인쇄한 종이 밤 사진 찍기');expect(paperAdapter.set).toHaveBeenCalledTimes(1);
});
test('metadata failure retains pending shot and offers retry without a false paired status',async()=>{
 await press('내일 종이 양식 만들기');await press('인쇄된 종이 ID가 위 ID와 같아요');paperAdapter.set.mockRejectedValueOnce(new Error('disk full'));capturePaperPhoto.mockResolvedValueOnce({kind:'taken',uri:'file:///cache/shot.jpg'});
 await press('인쇄한 종이 밤 사진 찍기');expect(text()).toContain('disk full');expect(button('이 사진 다시 저장')).toBeDefined();expect(text()).not.toContain('밤·아침 사진 연결 완료');
 await press('이 사진 다시 저장');expect(text()).toContain('밤 사진 보관 중');expect(button('이 사진 다시 저장')).toBeUndefined();
});
test('A→B→A discards an old camera result rather than attaching it to the returning account',async()=>{
 await press('내일 종이 양식 만들기');await press('인쇄된 종이 ID가 위 ID와 같아요');let resolve!:(v:unknown)=>void;capturePaperPhoto.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));
 await press('인쇄한 종이 밤 사진 찍기');owner='b';await act(async()=>tree.update(<PaperRoutineCard phase="night"/>));expect(text()).not.toContain('종이 번호');owner='a';await act(async()=>tree.update(<PaperRoutineCard phase="night"/>));
 await act(async()=>resolve({kind:'taken',uri:'file:///cache/stale.jpg'}));expect(paperAdapter.copyPhoto).not.toHaveBeenCalled();expect(paperAdapter.set).toHaveBeenCalledTimes(1);
});
test('a read error hides create; retry recovers without silently overwriting',async()=>{
 await act(async()=>tree.unmount());paperAdapter.get.mockRejectedValueOnce(new Error('read failed'));await act(async()=>{tree=create(<PaperRoutineCard phase="night"/>);});
 expect(button('내일 종이 양식 만들기')).toBeUndefined();expect(button('기록 다시 불러오기')).toBeDefined();expect(paperAdapter.set).not.toHaveBeenCalled();await press('기록 다시 불러오기');expect(button('내일 종이 양식 만들기')).toBeDefined();
});
test('print cancellation is distinct from request started and does not change the sheet',async()=>{
 await press('내일 종이 양식 만들기');printPaper.mockResolvedValueOnce('canceled');await press('A4 양식 수동 인쇄');expect(text()).toContain('취소했거나');
 printPaper.mockResolvedValueOnce('started');await press('A4 양식 수동 인쇄');expect(text()).toContain('인쇄 요청을 보냈어요');expect(text()).not.toContain('인쇄 완료');expect(paperAdapter.set).toHaveBeenCalledTimes(1);
});
