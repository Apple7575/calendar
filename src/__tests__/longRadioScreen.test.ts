// BL-124: long radio screens (word preview, sound only, text follow, walking big), word sheet, study home line and guard.
import React from 'react';
import {Text,TextInput,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.setTimeout(WARM_TIMEOUT);
jest.mock('../../assets/radio/ko/koRadioEpisodes',()=>({KO_BUNDLED_EPISODES:[]}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('expo-blur',()=>{const R=require('react'),{View}=require('react-native');return {BlurView:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('expo-linear-gradient',()=>{const R=require('react'),{View}=require('react-native');return {LinearGradient:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../theme/ThemeContext',()=>{const {THEMES}=require('../theme/themes');return {ThemeOverride:({children}:any)=>children,useTheme:()=>THEMES[0]}});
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
const snap=(o:any={})=>({status:'idle',index:0,total:51,sentence:null,stalled:false,keepFailed:false,rate:1,endReason:null,...o});
const mockPlayer={listeners:new Set<()=>void>(),emit(){mockPlayer.listeners.forEach(fn=>fn())},state:snap() as any,start:jest.fn(async(..._a:any[])=>{}),seek:jest.fn(async(..._a:any[])=>{}),stop:jest.fn(async()=>{}),rate:jest.fn(async(..._a:any[])=>{}),sound:jest.fn(async(..._a:any[])=>{}),pause:jest.fn(async()=>{})};
jest.mock('../lib/longRadioPlayer',()=>({setLongRadioMediaTitle:()=>{},LONG_RATES:[1,1.25,1.5,1.75,2],longRadioClipFraction:()=>0,longRadioState:()=>mockPlayer.state,subscribeLongRadio:(fn:()=>void)=>{mockPlayer.listeners.add(fn);return()=>{mockPlayer.listeners.delete(fn)}},startLongRadio:(...a:any[])=>mockPlayer.start(...a),seekLongRadio:(...a:any[])=>mockPlayer.seek(...a),stopLongRadio:()=>mockPlayer.stop(),
 setLongRate:(...a:any[])=>mockPlayer.rate(...a),pauseLongRadio:()=>mockPlayer.pause(),playWordSound:(...a:any[])=>mockPlayer.sound(...a),resumeLongRadio:async()=>{},fakeLongResolver:()=>null,realLongResolver:()=>null}));
jest.mock('../lib/commuteRadioPlayer',()=>({stopRadio:async()=>{}}));

const {n3Deck}=require('../lib/n3Deck');
const {emptyData,mergePublishedDeck}=require('../lib/routineModel');
const {setSwitchesForTest}=require('../lib/featureSwitches');
const {LongRadioGuard,LongRadioHomeLine,LongRadioScreen}=require('../features/routine/LongRadioScreen');
const renderer=require('react-test-renderer');
const nav={goBack:jest.fn()};
const el=()=>React.createElement(LongRadioScreen,{navigation:nav,route:{}});
const now=new Date('2026-11-10T08:00:00+09:00');

async function mount(e:React.ReactElement){let tree:any;await renderer.act(async()=>{tree=renderer.create(e)});return tree;}
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
const textOf=(n:any)=>n.findAllByType(Text).map((t:any)=>[t.props.children].flat().join('')).join('');
const byLabel=(tree:any,label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function').at(-1);
const byText=(tree:any,label:string)=>tree.root.findAll((n:any)=>typeof n.props.onPress==='function'&&textOf(n)===label)[0];
const press=async(node:any)=>renderer.act(async()=>{(node.props.onPress??(()=>node.props.onValueChange(true)))()});
const row=(tree:any,prefix:string)=>tree.root.findAll((n:any)=>Array.isArray(n.props.accessibilityActions)&&typeof n.props.accessibilityLabel==='string'&&n.props.accessibilityLabel.startsWith(prefix)&&typeof n.props.onAccessibilityAction==='function')[0];
const a11y=async(node:any,actionName:string)=>renderer.act(async()=>node.props.onAccessibilityAction({nativeEvent:{actionName}}));
const touch=(x:number,y:number)=>({nativeEvent:{pageX:x,pageY:y,locationX:x,locationY:y,touches:[],changedTouches:[],timestamp:Date.now()},touchHistory:{numberActiveTouches:1,indexOfSingleActiveTouch:0,mostRecentTimeStamp:Date.now(),touchBank:[{touchActive:true,startPageX:x,startPageY:y,startTimeStamp:Date.now(),currentPageX:x,currentPageY:y,currentTimeStamp:Date.now(),previousPageX:x,previousPageY:y,previousTimeStamp:Date.now()}]}});
const rowText=(node:any)=>node.findAll((n:any)=>n.props.testID==='radio-row-text'&&typeof n.props.onResponderGrant==='function')[0];
/** Quick touch on the Japanese text of a transcript row (tap = play from there). */
const tapRow=async(node:any)=>{const text=rowText(node);await renderer.act(async()=>{text.props.onResponderGrant(touch(5,5));text.props.onResponderRelease(touch(5,5))})};
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>require('../features/routine/radio/radioSession').resetRadioSessionForTest());
beforeEach(()=>{require('../features/routine/radio/radioProgressStore').resetRadioProgressForTest();setSwitchesForTest({});mockPlayer.state=snap();[mockPlayer.start,mockPlayer.seek,mockPlayer.stop,mockPlayer.rate,mockPlayer.pause].forEach(f=>f.mockClear());mockRoutine.data=mergePublishedDeck(emptyData(),n3Deck,now);mockRoutine.dayKey='2026-11-10';});

test('library exposes N2 and original N3 collections; program and episode navigation never starts audio',async()=>{
 const tree=await mount(el());
 expect(texts(tree).join(' ')).not.toContain('오늘의');expect(texts(tree).join(' ')).not.toContain('ROUTINE FRIENDS');
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='일본어 긴 라디오 · N2 표지').length).toBeGreaterThan(0);
 expect(byLabel(tree,'라디오 닫기')).toBeTruthy();
 await press(byLabel(tree,'일본어 긴 라디오 · N2 프로그램 소개'));
 const n2=require('../lib/longRadio').longRadioPrograms().filter((p:any)=>p.id.startsWith('n2-'));
 for(const p of n2.slice(0,20))expect(byLabel(tree,`${p.title} 회차 상세`)).toBeTruthy();
 for(let shown=20;shown<n2.length;shown+=20){
  expect(byLabel(tree,`${n2[shown].title} 회차 상세`)).toBeUndefined();
  await press(byText(tree,`회차 더 보기 · ${shown}/${n2.length}편`));
  expect(byLabel(tree,`${n2[shown].title} 회차 상세`)).toBeTruthy();
 }
 await press(byLabel(tree,`${n2[8].title} 회차 상세`));
 expect(texts(tree).join(' ')).toContain(n2[8].title);expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel===`${n2[8].title} 표지`).length).toBeGreaterThan(0);
 expect(mockPlayer.start).not.toHaveBeenCalled();expect(mockPlayer.seek).not.toHaveBeenCalled();
 await press(byLabel(tree,'이 에피소드 듣기'));
 expect(mockPlayer.start.mock.calls[0][0]).toEqual(n2[8].sentences);
 await renderer.act(async()=>tree.unmount());
});

test('active N2 restores exact episode and unit; collapse and expand share state without restart',async()=>{
 const n2=require('../lib/longRadio').longRadioPrograms().find((p:any)=>p.id==='n2-09');expect(n2.unit).toBe('문장');expect(n2.sentences).toHaveLength(37);
 mockPlayer.state=snap({status:'playing',sentence:n2.sentences[3],index:3,total:n2.sentences.length,rate:1.5});
 const tree=await mount(el());expect(texts(tree).join(' ')).toContain(n2.title);
 expect(tree.root.find((n:any)=>n.props.accessibilityLabel==='재생 구간 진행'&&n.props.accessibilityRole==='adjustable').props.accessibilityValue.text).toBe(`4 / ${n2.sentences.length}문장`);
 await press(byLabel(tree,'플레이어 접기'));expect(byLabel(tree,'전체 플레이어 열기')).toBeTruthy();
 await press(byLabel(tree,'미니 일시정지'));expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
 await press(byLabel(tree,'전체 플레이어 열기'));expect(byLabel(tree,'다음 문장')).toBeTruthy();
 expect(mockPlayer.start).not.toHaveBeenCalled();expect(mockPlayer.seek).not.toHaveBeenCalled();expect(mockPlayer.stop).not.toHaveBeenCalled();
 await press(byLabel(tree,'다음 문장'));expect(mockPlayer.seek).toHaveBeenCalledWith(4);
 await renderer.act(async()=>tree.unmount());
});

test('native rate popup offers the five approved values without seeking or restarting',async()=>{
 mockPlayer.state=snap({status:'playing',index:2});const tree=await mount(el());
 await press(byLabel(tree,'재생 배속'));
 const options=tree.root.findAll((n:any)=>n.props.accessibilityRole==='radio'&&typeof n.props.onPress==='function');
 expect(options.map((n:any)=>n.props.accessibilityLabel)).toEqual(['1배','1.25배','1.5배','1.75배','2배']);
 await press(byLabel(tree,'1.75배'));expect(mockPlayer.rate).toHaveBeenCalledWith(1.75);
 expect(mockPlayer.start).not.toHaveBeenCalled();expect(mockPlayer.seek).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('full player has no tabs or duplicate transcript button; the bottom 대본 icon opens the transcript',async()=>{
 const n2=require('../lib/longRadio').longRadioPrograms().find((p:any)=>p.id==='n2-09');
 mockPlayer.state=snap({status:'playing',sentence:n2.sentences[0],index:0,total:n2.sentences.length});
 const tree=await mount(el());
 expect(tree.root.findAll((n:any)=>n.props.testID==='action'&&textOf(n)==='대본 열기')).toHaveLength(0);
 expect(tree.root.findAll((n:any)=>n.props.accessibilityRole==='tab'&&typeof n.props.onPress==='function')).toHaveLength(0);
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='대본 열기'&&typeof n.props.onPress==='function')).toHaveLength(1);
 await press(byLabel(tree,'대본 열기'));
 expect(row(tree,'1번째 문장')).toBeTruthy();
 await press(byLabel(tree,'대본 닫기'));expect(byLabel(tree,'대본 열기')).toBeTruthy();
 await renderer.act(async()=>tree.unmount());
});

// 한글 뜻·읽기는 재생바 맨 아래 줄의 "보기 설정"(글래스 작은 창) 안에 있다(#T35SF, 대표님 11/15: 큰 글자는 넣지 않음).
const settingSwitch=async(tree:any,label:string)=>{await press(byLabel(tree,'보기 설정'));return tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onValueChange==='function').at(-1)};
const setSetting=async(tree:any,label:string,value:boolean)=>{const sw=await settingSwitch(tree,label);await renderer.act(async()=>sw.props.onValueChange(value));const close=byLabel(tree,'보기 설정 닫기');if(close)await press(close)};

test('transcript meaning is hidden by default, rows have no extra buttons, tap plays from there and captured N2 source survives advancing',async()=>{
 const n2=require('../lib/longRadio').longRadioPrograms().find((p:any)=>p.id==='n2-09');
 mockPlayer.state=snap({status:'playing',sentence:n2.sentences[0],index:0,total:n2.sentences.length});
 const tree=await mount(el());await press(byLabel(tree,'대본 열기'));
 expect(texts(tree).join(' ')).not.toContain('여기서 듣기');expect(texts(tree).join(' ')).not.toContain('단어 저장');
 expect((await settingSwitch(tree,'한글 뜻 보기')).props.value).toBe(false);await press(byLabel(tree,'보기 설정 닫기'));
 expect(texts(tree).join(' ')).not.toContain('문장을 누르면 거기부터 들어요');
 expect(texts(tree).join(' ')).not.toContain(n2.sentences[0].ko);
 await a11y(row(tree,'1번째 문장'),'pick');
 const field=(label:string)=>tree.root.findAllByType(TextInput).find((n:any)=>n.props.accessibilityLabel===label);
 expect(field('선택할 일본어 원문').props.value).toBe(n2.sentences[0].ja);expect(field('저장할 단어').props.value).toBe(n2.sentences[0].ja);
 await renderer.act(async()=>field('저장할 단어').props.onChangeText('外国語'));
 mockPlayer.state=snap({status:'playing',sentence:n2.sentences[5],index:5,total:n2.sentences.length});await renderer.act(async()=>{mockPlayer.emit();tree.update(el())});
 expect(field('선택할 일본어 원문').props.value).toBe(n2.sentences[0].ja);expect(field('저장할 단어').props.value).toBe('外国語');
 expect(mockPlayer.start).not.toHaveBeenCalled();expect(mockPlayer.seek).not.toHaveBeenCalled();
 await press(byText(tree,'취소'));expect(texts(tree).join(' ')).toContain('지금 문장으로');
 await tapRow(row(tree,'2번째 문장'));expect(mockPlayer.seek).toHaveBeenCalledWith(1);
 mockPlayer.state=snap({status:'paused',sentence:n2.sentences[1],index:1,total:n2.sentences.length});await renderer.act(async()=>{mockPlayer.emit();tree.update(el())});
 await tapRow(row(tree,'4번째 문장'));expect(mockPlayer.seek).toHaveBeenLastCalledWith(3);
 await a11y(row(tree,'6번째 문장'),'activate');expect(mockPlayer.seek).toHaveBeenLastCalledWith(5);expect(mockPlayer.start).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('대표님 11/15: 보기 설정 has 한글 뜻 보기 only (no 큰 글자); exploring the transcript and 지금 문장으로 never seek',async()=>{
 const n2=require('../lib/longRadio').longRadioPrograms().find((p:any)=>p.id==='n2-09');mockPlayer.state=snap({status:'playing',sentence:n2.sentences[0],index:0,total:n2.sentences.length});
 const tree=await mount(el());await press(byLabel(tree,'대본 열기'));
 expect(await settingSwitch(tree,'한글 뜻 보기')).toBeTruthy();
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='큰 글자')).toHaveLength(0);
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='읽기(후리가나)')).toHaveLength(0); // N2 has no reading
 await press(byLabel(tree,'보기 설정 닫기'));
 const list=tree.root.findAll((n:any)=>typeof n.props.onScrollBeginDrag==='function')[0];await renderer.act(async()=>list.props.onScrollBeginDrag());
 await press(byText(tree,'지금 문장으로'));expect(row(tree,'1번째 문장')).toBeTruthy();expect(mockPlayer.seek).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('original N3 keeps its sentence unit and transport bounds',async()=>{
 const n3=require('../lib/longRadio').longRadioPrograms()[0];mockPlayer.state=snap({status:'playing',sentence:n3.sentences[0],index:0,total:n3.sentences.length});
 const tree=await mount(el());expect(texts(tree).join(' ')).toContain(n3.title);expect(byLabel(tree,'이전 문장').props.disabled).toBe(false);expect(byLabel(tree,'다음 문장').props.disabled).toBe(false);
 await press(byLabel(tree,'대본 열기'));expect(row(tree,'1번째 문장')).toBeTruthy();expect(await settingSwitch(tree,'읽기(후리가나)')).toBeTruthy();
 await renderer.act(async()=>tree.unmount());
});

test('focus run prevents starting and existing guard stops audio; disabled feature retains rest screen',async()=>{
 mockRoutine.data={...emptyData(),bookTimer:{id:'t',subject:'수학',startedAt:'2026-11-10T00:00:00Z',phase:'focus',endsAt:0,remaining:60,running:true}};
 let tree=await mount(el());expect(texts(tree).join(' ')).toContain('공부 타이머가 집중 중이에요. 집중이 끝나면 들을 수 있어요.');
 await renderer.act(async()=>tree.unmount());tree=await mount(React.createElement(LongRadioGuard));expect(mockPlayer.stop).toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
 setSwitchesForTest({device:{longRadio:false}});tree=await mount(el());expect(texts(tree).join(' ')).toContain('긴 라디오를 잠시 쉬어요');await renderer.act(async()=>tree.unmount());
});

test('long-press drag on transcript text selects a span, opens the bottom sheet and saves to my words without seeking',async()=>{
 const n2=require('../lib/longRadio').longRadioPrograms().find((p:any)=>p.id==='n2-09');
 mockPlayer.state=snap({status:'playing',sentence:n2.sentences[0],index:0,total:n2.sentences.length});
 const update=jest.fn(async(fn:any)=>{mockRoutine.data=fn(mockRoutine.data)});Object.assign(mockRoutine,{ready:true,accountId:'a',update});
 const tree=await mount(el());await press(byLabel(tree,'대본 열기'));
 const text=rowText(row(tree,'1번째 문장'));
 const glyphs=text.findAllByType(Text).filter((n:any)=>typeof n.props.onLayout==='function');
 expect(glyphs.map((n:any)=>n.props.children).join('')).toBe(n2.sentences[0].ja);
 await renderer.act(async()=>glyphs.forEach((n:any,i:number)=>n.props.onLayout({nativeEvent:{layout:{x:i*20,y:0,width:20,height:32}}})));
 await renderer.act(async()=>{text.props.onResponderGrant(touch(2*20+5,10));await new Promise(done=>setTimeout(done,450))});
 expect(tree.root.findAll((n:any)=>n.props.scrollEnabled===false).length).toBeGreaterThan(0);
 await renderer.act(async()=>{text.props.onResponderMove(touch(3*20+5,10))});
 await renderer.act(async()=>{text.props.onResponderRelease(touch(3*20+5,10))});
 const word=[...n2.sentences[0].ja].slice(2,4).join('');
 const field=(label:string)=>tree.root.findAllByType(TextInput).find((n:any)=>n.props.accessibilityLabel===label);
 expect(field('저장할 단어').props.value).toBe(word);expect(field('선택할 일본어 원문')).toBeUndefined();
 expect(mockPlayer.seek).not.toHaveBeenCalled();expect(mockPlayer.start).not.toHaveBeenCalled();
 await renderer.act(async()=>field('확인한 한국어 뜻').props.onChangeText('테스트 뜻'));
 await press(byText(tree,'단어장에 저장'));
 expect(update).toHaveBeenCalledTimes(1);expect(mockRoutine.data.words.some((w:any)=>w.front===word&&w.back==='테스트 뜻')).toBe(true);
 expect(texts(tree).join(' ')).toContain('단어장에 저장했어요');
 await renderer.act(async()=>tree.unmount());
});

test('#LRWD3 한글 뜻 보기 shows every sentence meaning, not only the current one; #T35SF no "n / total" line above the transcript',async()=>{
 const n2=require('../lib/longRadio').longRadioPrograms().find((p:any)=>p.id==='n2-09');
 mockPlayer.state=snap({status:'playing',sentence:n2.sentences[0],index:0,total:n2.sentences.length});
 const tree=await mount(el());await press(byLabel(tree,'대본 열기'));
 expect(texts(tree)).not.toContain(`문장 1 / ${n2.sentences.length}`);
 await setSetting(tree,'한글 뜻 보기',true);
 const all=texts(tree).join(' ');expect(all).toContain(n2.sentences[0].ko);expect(all).toContain(n2.sentences[2].ko);
 await renderer.act(async()=>tree.unmount());
});

test('대표님 11/13 link radio: top-right + opens the link page; a ready link episode sits in its program with its chosen cover and plays',async()=>{
 const {resetLinkRadio}=require('../lib/linkRadioStore');
 resetLinkRadio({episodes:[{id:'link-a',program:'mine',title:'습관 이야기',titleJa:'習慣',cover:'n2-07',sourceUrl:'',sourceTitle:'',minutes:3,summary:[],words:[],createdAt:1,status:'ready',
  lines:[{id:'l1',speaker:'하루',ja:'こんにちは。',ko:'안녕하세요.',audio:'file:///docs/link-radio/link-a/l1.mp3'}]}]});
 const tree=await mount(el());
 await press(byLabel(tree,'링크로 새 라디오 만들기'));
 expect(texts(tree).join(' ')).toContain('AI로 대본 정리하기');
 await press(byLabel(tree,'뒤로'));
 await press(byLabel(tree,'내 링크 라디오 프로그램 소개'));
 expect(byLabel(tree,'습관 이야기 회차 상세')).toBeTruthy();
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='습관 이야기 표지').length).toBeGreaterThan(0);
 await press(byLabel(tree,'습관 이야기 듣기'));
 expect(mockPlayer.start).toHaveBeenCalledWith([expect.objectContaining({ja:'こんにちは。',audio:'file:///docs/link-radio/link-a/l1.mp3'})],expect.anything(),0);
 resetLinkRadio();
 await renderer.act(async()=>tree.unmount());
});
