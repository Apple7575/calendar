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
const touch=(x:number,y:number)=>({nativeEvent:{pageX:x,pageY:y,locationX:x,locationY:y,touches:[],changedTouches:[],timestamp:Date.now()},touchHistory:{numberActiveTouches:1,indexOfSingleActiveTouch:0,mostRecentTimeStamp:Date.now(),touchBank:[{touchActive:true,startPageX:x,startPageY:y,startTimeStamp:Date.now(),currentPageX:x,currentPageY:y,currentTimeStamp:Date.now(),previousPageX:x,previousPageY:y,previousTimeStamp:Date.now()}]}});
const mountRow=async(seek:jest.Mock,pick:jest.Mock,canSeek=true)=>{await renderer.act(async()=>{tree=renderer.create(<LongRadioTranscriptRow sentence={source.program.sentences[0]} index={0} current canSeek={canSeek} onSeek={seek} onPick={pick} showKo={false} showReading={false}/>)});
 const text=tree.root.findAll((x:any)=>x.props.testID==='radio-row-text'&&typeof x.props.onResponderGrant==='function')[0];
 const glyphs=text.findAllByType(Text).filter((x:any)=>typeof x.props.onLayout==='function');
 await renderer.act(async()=>glyphs.forEach((x:any,i:number)=>x.props.onLayout({nativeEvent:{layout:{x:(i%6)*20,y:Math.floor(i/6)*32,width:20,height:32}}})));
 return text;};
test('tap plays from the row; no play or save buttons remain on the row',async()=>{
 const seek=jest.fn(),pick=jest.fn(),text=await mountRow(seek,pick);
 expect(text.findAllByType(Text).map((x:any)=>x.props.children).join('')).toBe(source.program.sentences[0].ja);
 expect(tree.root.findAll((x:any)=>['여기서 듣기','단어 저장'].includes(x.props.children))).toHaveLength(0);
 await renderer.act(async()=>{text.props.onResponderGrant(touch(5,5));text.props.onResponderRelease(touch(5,5))});
 expect(seek).toHaveBeenCalledTimes(1);expect(pick).not.toHaveBeenCalled();
});
test('a moved touch (scroll) neither plays nor selects; seek respects canSeek',async()=>{
 const seek=jest.fn(),pick=jest.fn(),text=await mountRow(seek,pick,false);
 await renderer.act(async()=>{text.props.onResponderGrant(touch(5,5));text.props.onResponderMove(touch(5,40));text.props.onResponderRelease(touch(5,40))});
 await renderer.act(async()=>{text.props.onResponderGrant(touch(5,5));text.props.onResponderRelease(touch(5,5))});
 expect(seek).not.toHaveBeenCalled();expect(pick).not.toHaveBeenCalled();
});
test('long-press then drag across lines picks the UTF-16 span and never seeks',async()=>{
 const seek=jest.fn(),pick=jest.fn(),selecting=jest.fn();let text:any;
 await renderer.act(async()=>{tree=renderer.create(<LongRadioTranscriptRow sentence={source.program.sentences[0]} index={0} current={false} canSeek onSeek={seek} onPick={pick} onSelecting={selecting} showKo={false} showReading={false}/>)});
 text=tree.root.findAll((x:any)=>x.props.testID==='radio-row-text'&&typeof x.props.onResponderGrant==='function')[0];
 const glyphs=text.findAllByType(Text).filter((x:any)=>typeof x.props.onLayout==='function');
 await renderer.act(async()=>glyphs.forEach((x:any,i:number)=>x.props.onLayout({nativeEvent:{layout:{x:(i%6)*20,y:Math.floor(i/6)*32,width:20,height:32}}})));
 await renderer.act(async()=>{text.props.onResponderGrant(touch(3*20+5,10));await new Promise(done=>setTimeout(done,450))});
 expect(selecting).toHaveBeenLastCalledWith(true);expect(text.props.onResponderTerminationRequest()).toBe(false);
 await renderer.act(async()=>{text.props.onResponderMove(touch(0*20+5,32+10))});
 const lit=glyphs.filter((x:any)=>x.props.style.backgroundColor);expect(lit.map((x:any)=>x.props.children).join('')).toBe('約束を忘');
 await renderer.act(async()=>{text.props.onResponderMove(touch(4*20+5,10))});
 await renderer.act(async()=>{text.props.onResponderRelease(touch(4*20+5,10))});
 expect(pick).toHaveBeenCalledWith({start:3,end:5});expect(seek).not.toHaveBeenCalled();expect(selecting).toHaveBeenLastCalledWith(false);
});
test('VoiceOver: activate plays, the 단어 고르기 action opens the whole sentence',async()=>{
 const seek=jest.fn(),pick=jest.fn();await mountRow(seek,pick);
 const r=tree.root.findAll((x:any)=>Array.isArray(x.props.accessibilityActions))[0];
 expect(r.props.accessibilityActions.map((a:any)=>a.label)).toContain('단어 고르기');
 await renderer.act(async()=>r.props.onAccessibilityAction({nativeEvent:{actionName:'pick'}}));expect(pick).toHaveBeenCalledWith('whole');
 await renderer.act(async()=>r.props.onAccessibilityAction({nativeEvent:{actionName:'activate'}}));expect(seek).toHaveBeenCalledTimes(1);
});
test('picked span sheet: word, context and save in one step; duplicates and cancel never write',async()=>{
 const close=jest.fn();await renderer.act(async()=>{tree=renderer.create(<LongRadioWordSheet source={source} pick={{start:3,end:5}} onClose={close}/>)});
 const field=(label:string)=>tree.root.findAllByType(TextInput).find((x:any)=>x.props.accessibilityLabel===label);
 expect(field('저장할 단어').props.value).toBe('約束');expect(field('확인한 한국어 뜻').props.value).toBe('약속');expect(field('선택할 일본어 원문')).toBeUndefined();
 expect(text(tree)).toContain('やくそく');expect(text(tree)).toContain('明日の');
 await press(tree,'단어장에 저장');expect(mockRoutine.update).toHaveBeenCalledTimes(1);expect(mockRoutine.data.words[0]).toMatchObject({front:'約束',back:'약속'});expect(text(tree)).toContain('단어장에 저장했어요');
 await renderer.act(async()=>tree.unmount());
 mockRoutine.update.mockClear();await renderer.act(async()=>{tree=renderer.create(<LongRadioWordSheet source={source} pick={{start:3,end:5}} onClose={close}/>)});
 expect(text(tree)).toContain('이미 단어장에 있어요');expect(by(tree,'단어장에 저장').props.onPress).toBeUndefined();
 await press(tree,'취소');expect(close).toHaveBeenCalled();expect(mockRoutine.update).not.toHaveBeenCalled();
});
test('picked span without a known meaning requires a typed meaning before saving',async()=>{
 await renderer.act(async()=>{tree=renderer.create(<LongRadioWordSheet source={source} pick={{start:6,end:8}} onClose={jest.fn()}/>)});
 await press(tree,'단어장에 저장');expect(text(tree)).toContain('뜻을');expect(mockRoutine.update).not.toHaveBeenCalled();
 await change(tree,'확인한 한국어 뜻','잊다');await press(tree,'단어장에 저장');expect(mockRoutine.data.words[0]).toMatchObject({front:'忘れ',back:'잊다'});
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
