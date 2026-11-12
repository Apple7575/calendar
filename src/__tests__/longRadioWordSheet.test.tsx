import React from 'react';
import {Text,TextInput} from 'react-native';
import {emptyData} from '../lib/routineModel';
import {addMyWord} from '../lib/myWords';
import {LongRadioWordSheet} from '../features/routine/LongRadioWordSheet';
import {LongRadioTranscriptRow} from '../features/routine/LongRadioTranscriptRow';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>({colors:{text:'#111',textMuted:'#555',surface:'#fff',card:'#eee',border:'#aaa',primary:'#157',primarySoft:'#def',inputBg:'#eee'}})}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text,View}=require('react-native');return {Copy:({children,...p}:any)=>R.createElement(Text,p,children),Notice:({children}:any)=>R.createElement(Text,null,children),CardView:({children}:any)=>R.createElement(View,null,children),Action:({label,accessibilityLabel,onPress,disabled,loading}:any)=>R.createElement(Text,{accessibilityLabel:accessibilityLabel??label,onPress:disabled||loading?undefined:onPress,disabled},label),Link:({label,onPress}:any)=>R.createElement(Text,{accessibilityLabel:label,onPress},label)};});
const mockRoutine:any={data:null,ready:true,accountId:'fake-account',update:jest.fn()};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const renderer=require('react-test-renderer');
const source={program:{id:'n2-fake',title:'가짜 N2 구간',sentences:[{id:1,ja:'明日の約束を忘れました。',ko:'문장 번역은 단어 뜻이 아니에요.'}],words:[{word:'約束',reading:'やくそく',meaning:'약속',firstSentence:1}]},index:0};
const by=(tree:any,label:string)=>tree.root.findAll((x:any)=>x.type===Text&&x.props.accessibilityLabel===label)[0];
const change=async(tree:any,label:string,value:string)=>renderer.act(async()=>tree.root.findAllByType(TextInput).find((x:any)=>x.props.accessibilityLabel===label).props.onChangeText(value));
const press=async(tree:any,label:string)=>renderer.act(async()=>by(tree,label).props.onPress());
const text=(tree:any)=>tree.root.findAllByType(Text).map((x:any)=>[x.props.children].flat().join('')).join(' ');
let tree:any;
const open=async()=>{await renderer.act(async()=>{tree=renderer.create(<LongRadioWordSheet source={source} onClose={jest.fn()}/>)});};
beforeAll(()=>warmRender(()=>React.createElement(TextInput,{value:'warm',editable:false})),WARM_TIMEOUT);
beforeEach(()=>{mockRoutine.data=emptyData();mockRoutine.ready=true;mockRoutine.accountId='fake-account';mockRoutine.update=jest.fn(async(fn:any)=>{mockRoutine.data=fn(mockRoutine.data)});});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null;});

test('selection fills exact known meaning; preview never writes and confirmation saves once',async()=>{
 await open();const original=tree.root.findAllByType(TextInput).find((x:any)=>x.props.accessibilityLabel==='선택할 일본어 원문');
 expect(original.props.editable).toBe(false);
 await renderer.act(async()=>original.props.onSelectionChange({nativeEvent:{selection:{start:3,end:5}}}));
 expect(tree.root.findAllByType(TextInput).find((x:any)=>x.props.accessibilityLabel==='저장할 단어').props.value).toBe('約束');
 await press(tree,'저장 전 미리보기');expect(mockRoutine.update).not.toHaveBeenCalled();expect(text(tree)).toContain('약속');
 await press(tree,'단어장에 저장');expect(mockRoutine.update).toHaveBeenCalledTimes(1);expect(mockRoutine.data.words[0]).toMatchObject({front:'約束',back:'약속'});expect(text(tree)).toContain('단어장에 저장했어요');
});
test('unknown words never borrow sentence translation, require manual meaning, and cancel never writes',async()=>{
 await open();await change(tree,'저장할 단어','忘れ');
 expect(tree.root.findAllByType(TextInput).find((x:any)=>x.props.accessibilityLabel==='확인한 한국어 뜻').props.value).toBe('');
 await press(tree,'저장 전 미리보기');expect(text(tree)).toContain('뜻을');expect(mockRoutine.update).not.toHaveBeenCalled();
 await press(tree,'취소');expect(mockRoutine.update).not.toHaveBeenCalled();
});
test('out-of-source and duplicate words cannot be confirmed',async()=>{
 await open();await change(tree,'저장할 단어','猫');await change(tree,'확인한 한국어 뜻','고양이');await press(tree,'저장 전 미리보기');expect(text(tree)).toContain('원문');expect(mockRoutine.update).not.toHaveBeenCalled();
 mockRoutine.data=addMyWord(emptyData(),'約束','약속');await change(tree,'저장할 단어','約束');await press(tree,'저장 전 미리보기');expect(text(tree)).toContain('이미');expect(mockRoutine.update).not.toHaveBeenCalled();
});
test('confirmation rechecks latest data, failed writes are retryable and success is only after persistence',async()=>{
 await open();await change(tree,'저장할 단어','約束');await press(tree,'저장 전 미리보기');
 mockRoutine.data=addMyWord(emptyData(),'約束','약속');await press(tree,'단어장에 저장');expect(text(tree)).toContain('이미');
 mockRoutine.data=emptyData();mockRoutine.update.mockRejectedValueOnce(new Error('가짜 저장 실패'));await press(tree,'다시 저장');expect(text(tree)).toContain('가짜 저장 실패');expect(text(tree)).not.toContain('단어장에 저장했어요');
 await press(tree,'다시 저장');expect(mockRoutine.data.words).toHaveLength(1);
});
test('double confirmation while pending performs one update and not a premature success',async()=>{
 await open();await change(tree,'저장할 단어','約束');await press(tree,'저장 전 미리보기');let finish!:()=>void;
 mockRoutine.update.mockImplementationOnce((fn:any)=>new Promise<void>(resolve=>{finish=()=>{mockRoutine.data=fn(mockRoutine.data);resolve()}}));
 const save=by(tree,'단어장에 저장').props.onPress;
 await renderer.act(async()=>{save();save()});expect(mockRoutine.update).toHaveBeenCalledTimes(1);expect(text(tree)).not.toContain('단어장에 저장했어요');
 await renderer.act(async()=>finish());expect(mockRoutine.data.words).toHaveLength(1);
});
test('transcript selection is separate from seeking; only explicit play moves audio',async()=>{
 const seek=jest.fn(),capture=jest.fn();await renderer.act(async()=>{tree=renderer.create(<LongRadioTranscriptRow sentence={source.program.sentences[0]} index={0} current canSeek onSeek={seek} onCapture={capture} showKo={false} showReading={false}/>)});
 const original=tree.root.findAllByType(Text).find((x:any)=>x.props.selectable&&x.props.children===source.program.sentences[0].ja);
 expect(original).toBeTruthy();expect(original.props.onPress).toBeUndefined();
 await press(tree,'1번째 문장에서 단어 담기');expect(capture).toHaveBeenCalledTimes(1);expect(seek).not.toHaveBeenCalled();
 await press(tree,'1번째 문장부터 듣기');expect(seek).toHaveBeenCalledTimes(1);
});

test('actual word sheet occupies the shared host until native dismissal acknowledges its conditional close',async()=>{
 const {Modal}=require('react-native');
 const {ExperienceNativeModalHost,useNativeModalOccupancy}=require('../features/routine/ExperienceNativeModal');
 let busy=false;
 function Probe(){busy=useNativeModalOccupancy().busy;return null}
 const view=(visible:boolean)=><ExperienceNativeModalHost scope="fake-account"><Probe/>{visible?<LongRadioWordSheet source={source} onClose={jest.fn()}/>:null}</ExperienceNativeModalHost>;
 await renderer.act(async()=>{tree=renderer.create(view(true))});
 expect(busy).toBe(true);
 const modal=()=>tree.root.findAllByType(Modal)[0];
 expect(modal().props.visible).toBe(true);
 await renderer.act(async()=>modal().props.onShow({nativeEvent:{}}));
 await renderer.act(async()=>tree.update(view(false)));
 expect(modal().props.visible).toBe(false);expect(busy).toBe(true);
 await renderer.act(async()=>modal().props.onDismiss());
 expect(busy).toBe(false);expect(tree.root.findAllByType(Modal)).toHaveLength(0);
 expect(mockRoutine.update).not.toHaveBeenCalled();
});
