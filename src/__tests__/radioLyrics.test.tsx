// 긴 라디오 7. 가사형 대본 + 스크롤하면 컨트롤 숨김(스펙 7).
import React from 'react';
import {FlatList,Text,TextInput,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('expo-blur',()=>{const R=require('react'),{View}=require('react-native');return {BlurView:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('expo-linear-gradient',()=>{const R=require('react'),{View}=require('react-native');return {LinearGradient:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>({isDark:true,colors:{text:'#000',primary:'#0a0',primarySoft:'#cfc',border:'#ccc',card:'#fff',surface:'#fff',textMuted:'#666',background:'#000'}})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 return {Icon:()=>null,CardView:box,Page:({title,children,footer}:any)=>R.createElement(View,null,R.createElement(Text,null,title),children,footer),Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),
  Action:({label,accessibilityLabel,disabled,onPress}:any)=>R.createElement(Text,{testID:'action',accessibilityLabel,disabled,onPress:disabled?undefined:onPress},label),Link:({label,onPress}:any)=>R.createElement(Text,{testID:'link',onPress},label)};
});
jest.mock('../features/routine/RadioShadowing',()=>({RadioShadowing:()=>null}));
jest.mock('../features/routine/experience',()=>{const R=require('react'),{Text}=require('react-native');return {MenuRow:({title,onPress}:any)=>R.createElement(Text,{onPress},title)};});
const mockRoutine:{data:any;dayKey:string}={data:{},dayKey:''};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const snap=(o:any={})=>({status:'idle',index:0,total:51,sentence:null,stalled:false,keepFailed:false,rate:1,loading:false,error:null,endReason:null,...o});
const mockPlayer={listeners:new Set<()=>void>(),emit(){mockPlayer.listeners.forEach(fn=>fn())},state:snap() as any,start:jest.fn(async(..._a:any[])=>{}),seek:jest.fn(async(..._a:any[])=>{}),stop:jest.fn(async()=>{}),pause:jest.fn(async()=>{}),rate:jest.fn(async(..._a:any[])=>{})};
jest.mock('../lib/longRadioPlayer',()=>({setLongRadioMediaTitle:()=>{},LONG_RATES:[1,1.25,1.5,1.75,2],longRadioClipFraction:()=>0,longRadioState:()=>mockPlayer.state,subscribeLongRadio:(fn:()=>void)=>{mockPlayer.listeners.add(fn);return()=>{mockPlayer.listeners.delete(fn)}},startLongRadio:(...a:any[])=>mockPlayer.start(...a),seekLongRadio:(...a:any[])=>mockPlayer.seek(...a),stopLongRadio:()=>mockPlayer.stop(),
 setLongRate:(...a:any[])=>mockPlayer.rate(...a),pauseLongRadio:()=>mockPlayer.pause(),playWordSound:async()=>{},resumeLongRadio:async()=>{},fakeLongResolver:()=>null,realLongResolver:()=>null}));
jest.mock('../lib/commuteRadioPlayer',()=>({stopRadio:async()=>{}}));

const {n3Deck}=require('../lib/n3Deck');
const {emptyData,mergePublishedDeck}=require('../lib/routineModel');
const {setSwitchesForTest}=require('../lib/featureSwitches');
const {LongRadioScreen}=require('../features/routine/LongRadioScreen');
const row_=require('../features/routine/LongRadioTranscriptRow');
const lyrics=require('../features/routine/radio/LyricsTranscript');
const renderer=require('react-test-renderer');
const nav={goBack:jest.fn()};
const el=()=>React.createElement(LongRadioScreen,{navigation:nav,route:{}});
const now=new Date('2026-11-10T08:00:00+09:00');
const n2=(id:string)=>require('../lib/longRadio').longRadioPrograms().find((p:any)=>p.id===id);

async function mount(e:React.ReactElement){let tree:any;await renderer.act(async()=>{tree=renderer.create(e)});return tree;}
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
const textOf=(n:any)=>n.findAllByType(Text).map((t:any)=>[t.props.children].flat().join('')).join('');
const byLabel=(tree:any,label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function').at(-1);
const byText=(tree:any,label:string)=>tree.root.findAll((n:any)=>typeof n.props.onPress==='function'&&textOf(n)===label)[0];
const press=async(node:any)=>renderer.act(async()=>{node.props.onPress()});
const row=(tree:any,prefix:string)=>tree.root.findAll((n:any)=>Array.isArray(n.props.accessibilityActions)&&typeof n.props.accessibilityLabel==='string'&&n.props.accessibilityLabel.startsWith(prefix)&&typeof n.props.onAccessibilityAction==='function')[0];
const touch=(x:number,y:number)=>({nativeEvent:{pageX:x,pageY:y,locationX:x,locationY:y,touches:[],changedTouches:[],timestamp:Date.now()},touchHistory:{numberActiveTouches:1,indexOfSingleActiveTouch:0,mostRecentTimeStamp:Date.now(),touchBank:[{touchActive:true,startPageX:x,startPageY:y,startTimeStamp:Date.now(),currentPageX:x,currentPageY:y,currentTimeStamp:Date.now(),previousPageX:x,previousPageY:y,previousTimeStamp:Date.now()}]}});
const rowText=(node:any)=>node.findAll((n:any)=>n.props.testID==='radio-row-text'&&typeof n.props.onResponderGrant==='function')[0];
const glyphStyle=(node:any)=>rowText(node).findAllByType(Text)[0].props.style;
const tapRow=async(node:any)=>{const text=rowText(node);await renderer.act(async()=>{text.props.onResponderGrant(touch(5,5));text.props.onResponderRelease(touch(5,5))})};
const list=(tree:any)=>tree.root.findAll((n:any)=>typeof n.props.onScroll==='function'&&typeof n.props.onScrollBeginDrag==='function')[0];
const dock=(tree:any)=>tree.root.findAll((n:any)=>n.props.testID==='transcript-dock'&&n.props.pointerEvents!==undefined)[0];
const scroll=async(tree:any,y:number)=>renderer.act(async()=>list(tree).props.onScroll({nativeEvent:{contentOffset:{x:0,y},contentSize:{width:390,height:4000},layoutMeasurement:{width:390,height:600}}}));
const update=async(tree:any,state:any)=>{mockPlayer.state=state;await renderer.act(async()=>{mockPlayer.emit();tree.update(el())})};
const playingAt=(ep:any,index:number)=>snap({status:'playing',sentence:ep.sentences[index],index,total:ep.sentences.length});
const openTranscript=async(at=0)=>{const ep=n2('n2-09');mockPlayer.state=playingAt(ep,at);const tree=await mount(el());await press(byLabel(tree,'대본 열기'));return {ep,tree};};

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>require('../features/routine/radio/radioSession').resetRadioSessionForTest());
beforeEach(()=>{require('../features/routine/radio/radioProgressStore').resetRadioProgressForTest();setSwitchesForTest({});mockPlayer.state=snap();[mockPlayer.start,mockPlayer.seek,mockPlayer.stop,mockPlayer.rate,mockPlayer.pause].forEach(f=>f.mockClear());mockRoutine.data=mergePublishedDeck(emptyData(),n3Deck,now);mockRoutine.dayKey='2026-11-10';});
afterEach(()=>{jest.useRealTimers();jest.restoreAllMocks()});

test('lyric lines: current bright and bold (selected), neighbours dimmer, the rest muted; no card, number or hint above',async()=>{
 const {ep,tree}=await openTranscript(3);
 const cur=row(tree,'4번째 문장');expect(cur.props.accessibilityState).toMatchObject({selected:true});expect(cur.props.accessibilityLabel).toContain('지금 듣는 중');
 expect(row(tree,'3번째 문장').props.accessibilityState).toMatchObject({selected:false});
 expect(glyphStyle(cur)).toMatchObject({color:row_.LYRIC_CURRENT,fontWeight:'700',fontSize:18,lineHeight:27});
 expect(glyphStyle(cur).fontFamily).toBeUndefined();
 expect(glyphStyle(row(tree,'3번째 문장'))).toMatchObject({color:row_.LYRIC_NEAR,fontWeight:'500'});
 expect(glyphStyle(row(tree,'5번째 문장'))).toMatchObject({color:row_.LYRIC_NEAR,fontWeight:'500'});
 expect(glyphStyle(row(tree,'1번째 문장'))).toMatchObject({color:row_.LYRIC_REST,fontWeight:'500'});
 expect(texts(tree).join(' ')).not.toContain('지금 듣는 문장');expect(texts(tree).join(' ')).not.toContain('길게 눌러 끌면 단어를 골라요');
 // 위 글래스 카드: 작은 아트 · 제목 · 프로그램 · ⋯
 expect(texts(tree)).toContain(ep.title);expect(byLabel(tree,'플레이어 메뉴')).toBeTruthy();
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel===`${ep.title} 작은 표지`).length).toBeGreaterThan(0);
 // 문장이 바뀌면 강조도 따라간다
 await update(tree,playingAt(ep,5));
 expect(row(tree,'6번째 문장').props.accessibilityState.selected).toBe(true);expect(row(tree,'4번째 문장').props.accessibilityState.selected).toBe(false);
 expect(glyphStyle(row(tree,'4번째 문장'))).toMatchObject({color:row_.LYRIC_REST});
 await renderer.act(async()=>tree.unmount());
});

test('tap a sentence seeks there; VoiceOver activate does the same',async()=>{
 const {tree}=await openTranscript(0);
 await tapRow(row(tree,'3번째 문장'));expect(mockPlayer.seek).toHaveBeenLastCalledWith(2);
 await renderer.act(async()=>row(tree,'5번째 문장').props.onAccessibilityAction({nativeEvent:{actionName:'activate'}}));expect(mockPlayer.seek).toHaveBeenLastCalledWith(4);
 expect(mockPlayer.start).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('long-press drag opens the word sheet without seeking; scrolling is locked while selecting',async()=>{
 const {ep,tree}=await openTranscript(0);
 const text=rowText(row(tree,'2번째 문장'));
 const glyphs=text.findAllByType(Text).filter((n:any)=>typeof n.props.onLayout==='function');
 await renderer.act(async()=>glyphs.forEach((n:any,i:number)=>n.props.onLayout({nativeEvent:{layout:{x:i*18,y:0,width:18,height:27}}})));
 await renderer.act(async()=>{text.props.onResponderGrant(touch(5,10));await new Promise(done=>setTimeout(done,row_.LONG_PRESS_MS+100))});
 expect(list(tree).props.scrollEnabled).toBe(false);
 await renderer.act(async()=>{text.props.onResponderMove(touch(18+5,10))});
 await renderer.act(async()=>{text.props.onResponderRelease(touch(18+5,10))});
 const field=tree.root.findAllByType(TextInput).find((n:any)=>n.props.accessibilityLabel==='저장할 단어');
 expect(field.props.value).toBe([...ep.sentences[1].ja].slice(0,2).join(''));
 expect(list(tree).props.scrollEnabled).toBe(true);
 expect(mockPlayer.seek).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('Korean meaning (13pt, muted, current brighter) shows under each sentence only when 한글 뜻 보기 is on',async()=>{
 const {ep,tree}=await openTranscript(1);
 expect(texts(tree).join(' ')).not.toContain(ep.sentences[0].ko);
 await press(byLabel(tree,'보기 설정'));
 const sw=tree.root.findAll((n:any)=>n.props.accessibilityLabel==='한글 뜻 보기'&&typeof n.props.onValueChange==='function').at(-1);
 await renderer.act(async()=>sw.props.onValueChange(true));await press(byLabel(tree,'보기 설정 닫기'));
 const ko=(i:number)=>tree.root.findAllByType(Text).find((n:any)=>n.props.children===ep.sentences[i].ko);
 expect(ko(0).props.style).toMatchObject({fontSize:13,color:row_.LYRIC_KO_NEAR});
 expect(ko(1).props.style).toMatchObject({fontSize:13,color:row_.LYRIC_KO_CURRENT});
 // 비현재 뜻은 일본어 줄(LYRIC_REST/NEAR)보다 흐려야 한다.
 expect(row_.LYRIC_KO).toBe('rgba(255,255,255,0.24)');
 expect(row_.LYRIC_KO_NEAR).toBe('rgba(255,255,255,0.34)');
 expect(row_.LYRIC_KO_CURRENT).toBe('rgba(255,255,255,0.72)');
 const a=(v:string)=>parseFloat(v.split(',')[3]);
 expect(a(row_.LYRIC_KO)).toBeLessThanOrEqual(a(row_.LYRIC_REST));
 expect(a(row_.LYRIC_KO_NEAR)).toBeLessThanOrEqual(a(row_.LYRIC_NEAR));
 expect(texts(tree).join(' ')).toContain(ep.sentences[3].ko);
 await renderer.act(async()=>tree.unmount());
});

test('dock hides after a downward scroll over 12px, ignores jitter, reappears on a small upward scroll and at the top',async()=>{
 const {tree}=await openTranscript(0);
 expect(dock(tree).props.pointerEvents).not.toBe('none');
 await renderer.act(async()=>list(tree).props.onScrollBeginDrag());
 await scroll(tree,8);expect(dock(tree).props.pointerEvents).not.toBe('none'); // 8px: not yet
 await scroll(tree,30);expect(dock(tree).props.pointerEvents).toBe('none');expect(dock(tree).props.accessibilityElementsHidden).toBe(true);
 await scroll(tree,24);expect(dock(tree).props.pointerEvents).toBe('none'); // 6px back up: jitter
 await scroll(tree,60);await scroll(tree,50);expect(dock(tree).props.pointerEvents).toBe('none');
 await scroll(tree,36);expect(dock(tree).props.pointerEvents).not.toBe('none'); // 14px up
 await scroll(tree,200);expect(dock(tree).props.pointerEvents).toBe('none');
 await scroll(tree,0);expect(dock(tree).props.pointerEvents).not.toBe('none'); // top edge
 await renderer.act(async()=>tree.unmount());
});

test('auto-scroll follows the current sentence near the top third and its scroll events never hide the dock',async()=>{
 const spy=jest.spyOn(FlatList.prototype as any,'scrollToIndex').mockImplementation(()=>{});
 const {ep,tree}=await openTranscript(0);
 spy.mockClear();
 await update(tree,playingAt(ep,6));
 expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({index:6,viewPosition:lyrics.LYRIC_FOLLOW_AT}));
 await scroll(tree,400);expect(dock(tree).props.pointerEvents).not.toBe('none');
 await renderer.act(async()=>tree.unmount());
});

test('user scroll pauses following and shows 지금 문장으로; the pill resumes without seeking, and 4s idle resumes too',async()=>{
 const spy=jest.spyOn(FlatList.prototype as any,'scrollToIndex').mockImplementation(()=>{});
 const {ep,tree}=await openTranscript(2);
 expect(byText(tree,'지금 문장으로')).toBeUndefined();
 await renderer.act(async()=>list(tree).props.onScrollBeginDrag());
 expect(byText(tree,'지금 문장으로')).toBeTruthy();
 spy.mockClear();await update(tree,playingAt(ep,3));expect(spy).not.toHaveBeenCalled(); // paused
 await scroll(tree,100);expect(dock(tree).props.pointerEvents).toBe('none');
 await press(byText(tree,'지금 문장으로'));
 // 11/15: resuming follow keeps a hidden dock hidden; only an upward scroll brings it back.
 expect(byText(tree,'지금 문장으로')).toBeUndefined();expect(dock(tree).props.pointerEvents).toBe('none');
 expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({index:3}));expect(mockPlayer.seek).not.toHaveBeenCalled();
 // idle
 jest.useFakeTimers();
 await renderer.act(async()=>{list(tree).props.onScrollBeginDrag();list(tree).props.onScrollEndDrag()});
 expect(byText(tree,'지금 문장으로')).toBeTruthy();
 await renderer.act(async()=>{jest.advanceTimersByTime(lyrics.LYRIC_IDLE_MS-100)});expect(byText(tree,'지금 문장으로')).toBeTruthy();
 await renderer.act(async()=>{jest.advanceTimersByTime(200)});expect(byText(tree,'지금 문장으로')).toBeUndefined();
 expect(dock(tree).props.pointerEvents).toBe('none'); // still hidden after the 4s idle resume
 await update(tree,playingAt(ep,4));expect(dock(tree).props.pointerEvents).toBe('none'); // and after the next sentence's auto-scroll
 jest.useRealTimers();
 await renderer.act(async()=>{list(tree).props.onScrollBeginDrag()});
 await scroll(tree,70);expect(dock(tree).props.pointerEvents).not.toBe('none'); // upward scroll shows it
 await renderer.act(async()=>tree.unmount());
});

test('word sheet open holds following: the idle timer does not jump the transcript behind the sheet',async()=>{
 const {tree}=await openTranscript(0);
 jest.useFakeTimers();
 await renderer.act(async()=>{list(tree).props.onScrollBeginDrag();list(tree).props.onScrollEndDrag()});
 await renderer.act(async()=>row(tree,'2번째 문장').props.onAccessibilityAction({nativeEvent:{actionName:'pick'}}));
 await renderer.act(async()=>{jest.advanceTimersByTime(lyrics.LYRIC_IDLE_MS+500)});
 expect(texts(tree).join(' ')).toContain('지금 문장으로');
 jest.useRealTimers();
 await renderer.act(async()=>tree.unmount());
});
