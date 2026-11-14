// A ten-second hold or a look at ten cards. No grading, review record or reward.
import React from 'react';
import {AccessibilityInfo,AppState,Text,View,type AppStateStatus} from 'react-native';
import fs from 'fs';
import path from 'path';
import {warmRender,WARM_TIMEOUT} from './warmRender';
let mockCommittedCopies:string[]=[];
let mockPrevent:{enabled:boolean;callback:(e:any)=>void};
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('@react-navigation/native',()=>({usePreventRemove:(enabled:boolean,callback:(e:any)=>void)=>{mockPrevent={enabled,callback}}}));

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View,Pressable}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 const btn=({label,onPress,disabled}:any)=>R.createElement(Pressable,{accessibilityLabel:label,onPress,disabled},R.createElement(Text,null,label));
 const Copy=({children}:any)=>{R.useLayoutEffect(()=>{if(typeof children==='string')mockCommittedCopies.push(children)});return R.createElement(Text,null,children)};
 return {CardView:box,Page:({title,children,footer,right}:any)=>R.createElement(View,null,R.createElement(Text,null,title),right,children,footer),Copy,Notice:({children}:any)=>R.createElement(Text,null,children),Action:btn,Link:btn};
});
// The ticket drawing is checked in gateTicket.test.tsx; here only the flow matters.
jest.mock('../features/routine/GateTicket',()=>{const R=require('react'),{Text,View}=require('react-native');return {TicketCard:({children,...p}:any)=>R.createElement(View,p,children),TicketTear:()=>null,HoldSlots:()=>null,PassTicket:({minutes,rules}:any)=>R.createElement(Text,null,`ticket ${minutes} ${rules.join(' ')}`)}});
let mockSetMode:((m:string)=>void)|undefined;
let mockSegments=0;
jest.mock('../features/routine/UseGateModes',()=>({UseGateModes:({onChange}:any)=>{mockSegments+=1;mockSetMode=onChange;return null}}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{primary:'#000',border:'#ccc',card:'#fff'}})}));
const mockPass=jest.fn(async(_m:number)=>{});
const mockPause=jest.fn(async(_action:string)=>{}),mockStatus=jest.fn(async()=>mockRoutine.native);
jest.mock('../lib/screenTime',()=>({startScreenTimePass:(m:number)=>mockPass(m),runScreenTimeAction:(action:string)=>mockPause(action),getScreenTimeStatus:()=>mockStatus()}));
const word=(i:number)=>({id:'w'+i,deckId:'d',front:'単語'+i,back:'뜻'+i,card:{reps:2}});
const mockRoutine:any={data:{words:Array.from({length:12},(_,i)=>word(i))},native:{supportsUseGate:true,useGate:true,usingRewards:true,passMinutesLeft:0},refreshNative:jest.fn(async()=>{})};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const {UseGateScreen}=require('../features/routine/UseGateScreen');
const {HOLD_SECONDS}=require('../lib/useGate');
const renderer=require('react-test-renderer');
let appStateChange:(state:AppStateStatus)=>void,blur:()=>void;

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{
 mockCommittedCopies=[];
 nav.goBack.mockClear();nav.dispatch.mockClear();
 mockPause.mockReset().mockResolvedValue(undefined);mockStatus.mockReset().mockImplementation(async()=>mockRoutine.native);
 mockPass.mockReset().mockResolvedValue(undefined);mockRoutine.refreshNative.mockReset().mockResolvedValue(undefined);
 mockRoutine.data={words:Array.from({length:12},(_,i)=>word(i))};
 mockRoutine.native={supportsUseGate:true,useGate:true,usingRewards:true,passMinutesLeft:0};
 jest.useRealTimers();
 AppState.currentState='active';
 jest.spyOn(AccessibilityInfo,'announceForAccessibility').mockImplementation(()=>{});
 jest.spyOn(AppState,'addEventListener').mockImplementation((_,listener)=>{appStateChange=listener;return {remove:jest.fn()}});
});
afterEach(()=>{jest.restoreAllMocks();jest.useRealTimers()});
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join('')).join(' | ');
const nav={goBack:jest.fn(),dispatch:jest.fn(),addListener:jest.fn((name:string,callback:()=>void)=>{if(name==='blur')blur=callback;return jest.fn()})};
const mount=async()=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(UseGateScreen,{navigation:nav,route:{}}))});return tree;};
const press=async(tree:any,label:RegExp)=>{const b=tree.root.findAll((n:any)=>typeof n.props.accessibilityLabel==='string'&&label.test(n.props.accessibilityLabel)&&n.props.onPress)[0];await renderer.act(async()=>{await b.props.onPress()})};

const homeMount=async(restoreOff=true)=>{
 mockRoutine.accountId='test-home';mockRoutine.dayKey='2026-11-12';mockRoutine.native={...mockRoutine.native,day:mockRoutine.dayKey,usingRewards:true,locked:true};
 let tree:any;nav.dispatch.mockClear();await renderer.act(async()=>{tree=renderer.create(React.createElement(UseGateScreen,{navigation:nav,route:{params:{homeUse:{restoreOff,day:mockRoutine.dayKey,accountId:'test-home'}}}}))});return tree;
};
test('an originally ON home request closes without pausing the existing setting',async()=>{
 const tree=await homeMount(false);expect(mockPrevent.enabled).toBe(false);await press(tree,/^닫기$/);
 expect(nav.goBack).toHaveBeenCalled();expect(mockPause).not.toHaveBeenCalled();expect(mockPass).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});
test('home-owned cancellation pauses the prepared setting and confirms native OFF before leaving',async()=>{
 const tree=await homeMount();expect(mockPrevent.enabled).toBe(true);
 mockPause.mockImplementation(async()=>{mockRoutine.native={...mockRoutine.native,usingRewards:false}});
 const action={type:'GO_BACK'};await renderer.act(async()=>{mockPrevent.callback({data:{action}});for(let i=0;i<12;i++)await Promise.resolve()});
 expect(mockPause).toHaveBeenCalledWith('pauseRewardUse');expect(nav.dispatch).toHaveBeenCalledWith(action);expect(mockPass).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});
test('failed native restoration stays on the gate instead of pretending cancellation restored OFF',async()=>{
 const tree=await homeMount();mockPause.mockRejectedValue(Error('native pause failed'));
 await renderer.act(async()=>{mockPrevent.callback({data:{action:{type:'GO_BACK'}}});for(let i=0;i<12;i++)await Promise.resolve()});
 expect(nav.dispatch).not.toHaveBeenCalled();expect(texts(tree)).toContain('native pause failed');
 await renderer.act(async()=>tree.unmount());
});
test('back during an in-flight home pass does not race pause against native completion',async()=>{
 let release!:()=>void;mockPass.mockImplementation(()=>new Promise<void>(r=>release=r));
 const tree=await homeMount();await renderer.act(async()=>mockSetMode!('words'));
 for(let i=0;i<10;i++)await press(tree,i===9?/^다 봤어요/:/^다음 단어$/);
 expect(mockPrevent.enabled).toBe(true);await renderer.act(async()=>mockPrevent.callback({data:{action:{type:'GO_BACK'}}}));
 expect(mockPause).not.toHaveBeenCalled();expect(nav.dispatch).not.toHaveBeenCalled();
 await renderer.act(async()=>{release();for(let i=0;i<12;i++)await Promise.resolve()});
 expect(mockPrevent.enabled).toBe(false);expect(mockPause).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});
test('failed home gate can be cancelled back to the confirmed original OFF setting',async()=>{
 mockPass.mockRejectedValue(Error('pass denied'));const tree=await homeMount();await renderer.act(async()=>mockSetMode!('words'));
 for(let i=0;i<10;i++)await press(tree,i===9?/^다 봤어요/:/^다음 단어$/);
 expect(texts(tree)).toContain('pass denied');expect(mockPrevent.enabled).toBe(true);
 mockPause.mockImplementation(async()=>{mockRoutine.native={...mockRoutine.native,usingRewards:false}});
 await renderer.act(async()=>{mockPrevent.callback({data:{action:{type:'GO_BACK'}}});for(let i=0;i<12;i++)await Promise.resolve()});
 expect(mockPause).toHaveBeenCalledWith('pauseRewardUse');expect(nav.dispatch).toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});
test('a successful home gate is never rolled back even after its pass has expired',async()=>{
 const tree=await homeMount();await renderer.act(async()=>mockSetMode!('words'));
 for(let i=0;i<10;i++)await press(tree,i===9?/^다 봤어요/:/^다음 단어$/);
 expect(mockPass).toHaveBeenCalledTimes(1);expect(mockPrevent.enabled).toBe(false);expect(mockPause).not.toHaveBeenCalled();
 mockRoutine.native={...mockRoutine.native,passMinutesLeft:0,locked:true};
 await renderer.act(async()=>tree.update(React.createElement(UseGateScreen,{navigation:nav,route:{params:{homeUse:{restoreOff:true,day:mockRoutine.dayKey,accountId:'test-home'}}}})));
 expect(mockPrevent.enabled).toBe(false);expect(mockPause).not.toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
});

test('9.9 seconds does not pass, 10 seconds passes once; lifting a finger starts over',async()=>{
 expect(HOLD_SECONDS).toBe(10);
 jest.useFakeTimers({now:1_000_000});
 const tree=await mount();
 const area=tree.root.findByProps({testID:'gate-hold-area'});
 const touch=(n:number)=>({nativeEvent:{touches:Array.from({length:n})}});
 await renderer.act(async()=>{area.props.onTouchStart(touch(2))});
 await renderer.act(async()=>{jest.advanceTimersByTime(6_000)});
 await renderer.act(async()=>{area.props.onTouchEnd(touch(1))});
 await renderer.act(async()=>{jest.advanceTimersByTime(5_000)});
 expect(mockPass).not.toHaveBeenCalled();
 await renderer.act(async()=>{area.props.onTouchStart(touch(2))});
 await renderer.act(async()=>{jest.advanceTimersByTime(9_900)});
 expect(mockPass).not.toHaveBeenCalled();
 expect(area.props.accessibilityValue).toMatchObject({max:10,text:'1초 남음'});
 await renderer.act(async()=>{jest.advanceTimersByTime(100)});
 expect(mockPass).toHaveBeenCalledWith(10);
 await renderer.act(async()=>{jest.advanceTimersByTime(20_000)});
 expect(mockPass).toHaveBeenCalledTimes(1);
 expect(texts(tree)).toContain('10분 입장권이 나왔어요');
 expect(texts(tree)).toContain('ticket 10 남은 총시간 안에서만 쓸 수 있어요.'); // B안: 규칙은 ⓘ 대신 입장권에 바로 보인다
 await renderer.act(async()=>tree.unmount());
});

test.each(['background','inactive'] as const)('%s discards hold time and returning cannot complete it',async state=>{
 jest.useFakeTimers({now:1_000_000});const tree=await mount(),area=tree.root.findByProps({testID:'gate-hold-area'});
 const touch={nativeEvent:{touches:[{},{}]}};
 await renderer.act(async()=>{area.props.onTouchStart(touch);jest.advanceTimersByTime(6_000)});
 await renderer.act(async()=>appStateChange(state));
 await renderer.act(async()=>{jest.advanceTimersByTime(20_000);appStateChange('active')});
 await renderer.act(async()=>{jest.advanceTimersByTime(10_000)});
 expect(mockPass).not.toHaveBeenCalled();
 await renderer.act(async()=>area.props.onTouchStart(touch));
 await renderer.act(async()=>{jest.advanceTimersByTime(10_000)});
 expect(mockPass).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});

test('touch cancellation, leaving the screen and changing mode each discard hold time',async()=>{
 jest.useFakeTimers({now:1_000_000});const tree=await mount();const area=()=>tree.root.findByProps({testID:'gate-hold-area'}),touch={nativeEvent:{touches:[{},{}]}};
 await renderer.act(async()=>area().props.onTouchStart(touch));
 await renderer.act(async()=>{jest.advanceTimersByTime(6_000)});
 await renderer.act(async()=>area().props.onTouchCancel());
 await renderer.act(async()=>{jest.advanceTimersByTime(5_000)});
 expect(mockPass).not.toHaveBeenCalled();
 await renderer.act(async()=>area().props.onTouchStart(touch));
 await renderer.act(async()=>{jest.advanceTimersByTime(6_000)});
 await renderer.act(async()=>mockSetMode!('words'));
 await renderer.act(async()=>mockSetMode!('hold'));
 await renderer.act(async()=>{jest.advanceTimersByTime(5_000)});
 expect(mockPass).not.toHaveBeenCalled();
 await renderer.act(async()=>area().props.onTouchStart(touch));
 await renderer.act(async()=>{jest.advanceTimersByTime(6_000)});
 await renderer.act(async()=>blur());
 await renderer.act(async()=>{jest.advanceTimersByTime(10_000)});
 expect(mockPass).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('hold failure waits for a fresh touch instead of repeatedly calling pass',async()=>{
 jest.useFakeTimers({now:1_000_000});mockPass.mockRejectedValueOnce(new Error('일시 실패'));
 const tree=await mount(),area=()=>tree.root.findByProps({testID:'gate-hold-area'}),touch={nativeEvent:{touches:[{},{}]}};
 await renderer.act(async()=>area().props.onTouchStart(touch));
 await renderer.act(async()=>{jest.advanceTimersByTime(10_000)});
 expect(mockPass).toHaveBeenCalledTimes(1);expect(texts(tree)).toContain('일시 실패');
 await renderer.act(async()=>{jest.advanceTimersByTime(30_000);area().props.onTouchMove(touch)});
 await renderer.act(async()=>{jest.advanceTimersByTime(10_000)});
 expect(mockPass).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>area().props.onTouchStart(touch));
 await renderer.act(async()=>{jest.advanceTimersByTime(10_000)});
 expect(mockPass).toHaveBeenCalledTimes(2);
 await renderer.act(async()=>tree.unmount());
});

test('Korean meaning is absent until its button is pressed, and hides on next word or mode change',async()=>{
 mockRoutine.data={words:[word(0),word(1)]};const tree=await mount();
 await renderer.act(async()=>mockSetMode!('words'));
 const containsMeaning=()=>/뜻[01]/.test(JSON.stringify(tree.toJSON()));
 expect(containsMeaning()).toBe(false);
 await press(tree,/^한국어 뜻 보기$/);expect(containsMeaning()).toBe(true);
 await press(tree,/^다음/);expect(containsMeaning()).toBe(false);
 await press(tree,/^한국어 뜻 보기$/);expect(containsMeaning()).toBe(true);
 await renderer.act(async()=>mockSetMode!('hold'));
 await renderer.act(async()=>mockSetMode!('words'));
 expect(containsMeaning()).toBe(false);
 expect(mockPass).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('last word keeps one in-flight pass and a failed attempt can be explicitly retried',async()=>{
 mockRoutine.data={words:[word(0)]};let rejectPass:(error:Error)=>void=()=>{};
 mockPass.mockImplementationOnce(()=>new Promise<void>((_,reject)=>{rejectPass=reject}));
 const tree=await mount();await renderer.act(async()=>mockSetMode!('words'));
 const last=()=>tree.root.findAll((n:any)=>n.props.onPress&&typeof n.props.accessibilityLabel==='string'&&/다 봤어요|다시 시도/.test(n.props.accessibilityLabel))[0];
 await renderer.act(async()=>{void last().props.onPress();void last().props.onPress()});
 expect(mockPass).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>rejectPass(new Error('다시 열어 주세요')));
 expect(texts(tree)).toContain('다시 열어 주세요');
 await press(tree,/다시 시도/);
 expect(mockPass).toHaveBeenCalledTimes(2);
 expect(texts(tree)).toContain('10분 입장권이 나왔어요');
 await renderer.act(async()=>tree.unmount());
});

test('refresh failure after a successful pass never issues a second pass',async()=>{
 mockRoutine.data={words:[word(0)]};mockRoutine.refreshNative.mockRejectedValueOnce(new Error('조회 실패'));
 const tree=await mount();await renderer.act(async()=>mockSetMode!('words'));
 await press(tree,/다 봤어요/);
 expect(mockPass).toHaveBeenCalledTimes(1);expect(texts(tree)).toContain('10분 입장권이 나왔어요');
 await renderer.act(async()=>tree.unmount());
});

test('blank meaning is disclosed honestly, and it is still optional to pass',async()=>{
 mockRoutine.data={words:[{...word(0),back:'  '}]};const tree=await mount();
 await renderer.act(async()=>mockSetMode!('words'));
 expect(texts(tree)).not.toContain('등록된 한국어 뜻이 없어요.');
 await press(tree,/^한국어 뜻 보기$/);
 expect(texts(tree)).toContain('등록된 한국어 뜻이 없어요.');
 await press(tree,/다 봤어요/);expect(mockPass).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});

test('hidden meanings are absent from rendered accessibility props and announcements',async()=>{
 mockRoutine.data={words:[{...word(0),back:'숨겨진-한국어-번역'}]};const tree=await mount();
 await renderer.act(async()=>mockSetMode!('words'));
 expect(JSON.stringify(tree.toJSON())).not.toContain('숨겨진-한국어-번역');
 expect(JSON.stringify((AccessibilityInfo.announceForAccessibility as jest.Mock).mock.calls)).not.toContain('숨겨진-한국어-번역');
 await press(tree,/^한국어 뜻 보기$/);
 expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('한국어 뜻을 공개했어요');
 await renderer.act(async()=>tree.unmount());
});

test.each(['new identity','same id changed meaning','same id changed term','same payload new revision','in-place content revision'])(
 'a %s starts hidden in every committed render, before passive resets',async change=>{
 const old={...word(0),front:'old-term',back:'old-meaning'},previous=[old];
 mockRoutine.data={words:previous};const tree=await mount();
 await renderer.act(async()=>mockSetMode!('words'));
 await press(tree,/^한국어 뜻 보기$/);
 expect(texts(tree)).toContain('old-meaning');
 let updated={...old};
 if(change==='new identity')updated={...word(99),front:'new-term',back:'never-revealed-meaning'};
 if(change==='same id changed meaning')updated={...old,back:'never-revealed-meaning'};
 if(change==='same id changed term')updated={...old,front:'new-term'};
 if(change==='in-place content revision'){old.back='never-revealed-meaning';updated=old;}
 mockCommittedCopies=[];
 mockRoutine.data={words:change==='in-place content revision'?previous:[updated]};
 await renderer.act(async()=>tree.update(React.createElement(UseGateScreen,{navigation:nav,route:{}})));
 // Layout effects observe each committed Text, including the commit before a passive effect resets flipped.
 expect(mockCommittedCopies).not.toContain(updated.back);
 expect(JSON.stringify(tree.toJSON())).not.toContain(updated.back);
 expect(texts(tree)).toContain('한국어 뜻을 가렸어요');
 expect(texts(tree)).not.toContain('한국어 뜻 공개됨');
 await press(tree,/^한국어 뜻 보기$/);
 expect(texts(tree)).toContain(updated.back);
 expect(mockPass).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('a selected pass is an upper bound, not a promise to add to a smaller balance',async()=>{
 mockRoutine.native={...mockRoutine.native,grantedMinutes:2,consumedMinutes:0};mockRoutine.data={words:[word(0)]};
 const before=JSON.stringify(mockRoutine.data),tree=await mount();await renderer.act(async()=>mockSetMode!('words'));
 await press(tree,/다 봤어요/);
 expect(mockPass).toHaveBeenCalledWith(10);
 expect(texts(tree)).toContain('10분 입장권이 나왔어요');
 expect(texts(tree)).toContain('ticket 10 남은 총시간 안에서만 쓸 수 있어요.'); // B안: 규칙은 ⓘ 대신 입장권에 바로 보인다
 expect(JSON.stringify(mockRoutine.data)).toBe(before);
 await renderer.act(async()=>tree.unmount());
});

test('closing the gate never opens a pass',async()=>{
 nav.goBack.mockClear();const tree=await mount();await press(tree,/^닫기$/);
 expect(nav.goBack).toHaveBeenCalledTimes(1);expect(mockPass).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('ten cards, looked at one by one: the pass at the last one',async()=>{
 const tree=await mount();
 await renderer.act(async()=>{mockSetMode!('words')});
 for(let i=0;i<9;i++)await press(tree,/^다음 단어$/);
 expect(mockPass).not.toHaveBeenCalled();
 await press(tree,/다 봤어요/);
 expect(mockPass).toHaveBeenCalledWith(10);
 await renderer.act(async()=>tree.unmount());
});

test('without use on (or on a build without the gate) it only says so',async()=>{
 const saved=mockRoutine.native;mockRoutine.native={...saved,usingRewards:false};
 const tree=await mount();
 expect(texts(tree)).toContain('시간 사용을 켜야');
 expect(tree.root.findAll((n:any)=>n.props.testID==='gate-hold-area')).toHaveLength(0);
 mockRoutine.native=saved;
 await renderer.act(async()=>tree.unmount());
});

test('the screen never grades, saves or pays: no update, no reward calls',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../features/routine/UseGateScreen.tsx'),'utf8');
 for(const word of ['update(','gradeWord','paid','reward(','syncRewards','setItem'])expect(src).not.toContain(word);
 expect(src).toContain('startScreenTimePass(minutes)');
});


test('BL-57: no studied words: no choice row, just the two-finger hold',async()=>{
 const saved=mockRoutine.data;mockRoutine.data={words:[]};mockSegments=0;
 const tree=await mount();
 expect(mockSegments).toBe(0);
 expect(tree.root.findAll((n:any)=>n.props.testID==='gate-hold-area').length).toBeGreaterThan(0);
 mockRoutine.data=saved;
 await renderer.act(async()=>tree.unmount());
 mockSegments=0;
 const withWords=await mount();
 expect(mockSegments).toBeGreaterThan(0);
 await renderer.act(async()=>withWords.unmount());
});
