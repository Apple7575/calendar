// BL-124: long radio screens (word preview, sound only, text follow, walking big), word sheet, study home line and guard.
import React from 'react';
import {Text,TextInput,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>({colors:{text:'#000',primary:'#0a0',primarySoft:'#cfc',border:'#ccc',card:'#fff',surface:'#fff',textMuted:'#666'}})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 return {Icon:()=>null,CardView:box,Page:({title,children,footer}:any)=>R.createElement(View,null,R.createElement(Text,null,title),children,footer),Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),
  Action:({label,accessibilityLabel,disabled,onPress}:any)=>R.createElement(Text,{testID:'action',accessibilityLabel,disabled,onPress:disabled?undefined:onPress},label),Link:({label,onPress}:any)=>R.createElement(Text,{testID:'link',onPress},label)};
});
jest.mock('../features/routine/experience',()=>{const R=require('react'),{Text}=require('react-native');return {MenuRow:({title,onPress}:any)=>R.createElement(Text,{onPress},title)};});
const mockRoutine:{data:any;dayKey:string}={data:{},dayKey:''};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const snap=(o:any={})=>({status:'idle',index:0,total:51,sentence:null,stalled:false,keepFailed:false,rate:1,...o});
const mockPlayer={state:snap() as any,start:jest.fn(async(..._a:any[])=>{}),seek:jest.fn(async(..._a:any[])=>{}),stop:jest.fn(async()=>{}),rate:jest.fn(async(..._a:any[])=>{}),sound:jest.fn(async(..._a:any[])=>{})};
jest.mock('../lib/longRadioPlayer',()=>({LONG_RATES:[0.8,1,1.2],longRadioState:()=>mockPlayer.state,subscribeLongRadio:()=>()=>{},startLongRadio:(...a:any[])=>mockPlayer.start(...a),seekLongRadio:(...a:any[])=>mockPlayer.seek(...a),stopLongRadio:()=>mockPlayer.stop(),
 setLongRate:(...a:any[])=>mockPlayer.rate(...a),pauseLongRadio:async()=>{},playWordSound:(...a:any[])=>mockPlayer.sound(...a),resumeLongRadio:async()=>{},fakeLongResolver:()=>null,realLongResolver:()=>null}));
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
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{setSwitchesForTest({});mockPlayer.state=snap();[mockPlayer.start,mockPlayer.seek,mockPlayer.stop,mockPlayer.rate].forEach(f=>f.mockClear());mockRoutine.data=mergePublishedDeck(emptyData(),n3Deck,now);mockRoutine.dayKey='2026-11-10';});

test('choose an N2 story, start its own audio, and reopen on its matching transcript',async()=>{
 const programs=require('../lib/longRadio').longRadioPrograms(),n2=programs.find((p:any)=>p.id==='n2-09');
 let tree=await mount(el());
 await press(tree.root.find((n:any)=>n.type===Text&&n.props.children==='이야기 고르기'&&n.props.onPress));
 expect(texts(tree).join(' ')).toContain('N2 목표 이야기 10편');
 await press(tree.root.find((n:any)=>n.type===Text&&n.props.children===n2.title&&n.props.onPress));
 expect(texts(tree).join(' ')).toContain(n2.title);
 await press(tree.root.findAllByProps({testID:'action'}).find((n:any)=>n.props.children==='듣기 시작'));
 expect(mockPlayer.start.mock.calls[0][0]).toEqual(n2.sentences);
 await renderer.act(async()=>tree.unmount());
 mockPlayer.state=snap({status:'playing',sentence:n2.sentences[3],index:3,total:12});
 tree=await mount(el());
 expect(texts(tree).join(' ')).toContain(n2.title);
 expect(texts(tree).join(' ')).toContain('구간 4 / 12');
 await renderer.act(async()=>tree.unmount());
});

test('before listening: unfamiliar words (not learned yet) are listed with a tap-for-meaning sheet; start plays all 51 sentences from the first',async()=>{
 const tree=await mount(el()),t=texts(tree).join(' ');
 expect(t).toContain('듣기 전에 단어 보기');
 expect(t).toMatch(/낯선 단어 \d+개만 먼저 볼게요/);
 expect(t).toContain('처음 봐요');
 expect(t).not.toContain('기록·보상에 들어가지 않아요'); // ⓘ 뒤로 옮김
 expect([].concat(...tree.root.findAll((n:any)=>n.type==='InfoTip').map((n:any)=>n.props.text)).join(' ')).toContain('기록·보상에 들어가지 않아요');
 expect(tree.root.findAll((n:any)=>/ 뜻 보기$/.test(n.props.accessibilityLabel??'')&&typeof n.props.onPress==='function')).toHaveLength(8); // 8 rows at most
 const row=tree.root.findAll((n:any)=>/ 뜻 보기$/.test(n.props.accessibilityLabel??'')&&typeof n.props.onPress==='function')[0];
 await press(row);
 expect(texts(tree).join(' ')).toContain('이 이야기에서');
 const listen=tree.root.findAllByProps({testID:'action'}).find((a:any)=>a.props.children==='소리 듣기'); // the deck already bundles this word's recording
 expect(listen).toBeTruthy();
 await press(listen);
 expect(mockPlayer.sound).toHaveBeenCalledTimes(1);
 expect(typeof mockPlayer.sound.mock.calls[0][0]).toBe('number');
 await press(tree.root.findAllByProps({testID:'action'}).find((a:any)=>a.props.children==='닫기'));
 await press(tree.root.findAllByProps({testID:'action'}).find((a:any)=>a.props.children==='듣기 시작'));
 expect(tree.root.findAllByProps({testID:'link'}).some((a:any)=>a.props.children==='단어 안 보고 바로 듣기')).toBe(false); // Diana: "듣기 시작" is always there, no skip link
 expect(mockPlayer.start.mock.calls[0][0]).toHaveLength(51);
 expect(mockPlayer.start.mock.calls[0][2]).toBe(0);
 await renderer.act(async()=>tree.unmount());
});

test('a day with no unfamiliar words says so and still lets you listen',async()=>{
 mockRoutine.data=emptyData();
 const tree=await mount(el());
 expect(texts(tree).join(' ')).toContain('오늘은 따로 익힐 단어가 없어요');
 expect(tree.root.findAllByProps({testID:'action'}).find((a:any)=>a.props.children==='듣기 시작').props.disabled).toBe(false);
 await renderer.act(async()=>tree.unmount());
});

test('playing, sound only: place, speed, previous / next, pause, and text is off by default',async()=>{
 mockPlayer.state=snap({status:'playing',index:13});
 const tree=await mount(el()),t=texts(tree).join(' ');
 expect(t).toContain('문장 14 / 51');
 expect(t).toContain('대본');
 expect(t).not.toContain('みなさん');
 await press(byLabel(tree,'다음 문장'));
 expect(mockPlayer.seek).toHaveBeenLastCalledWith(14);
 await press(byLabel(tree,'이전 문장'));
 expect(mockPlayer.seek).toHaveBeenLastCalledWith(12);
 await press(byLabel(tree,'속도 1.2배'));
 expect(mockPlayer.rate).toHaveBeenCalledWith(1.2);
 expect(byLabel(tree,'일시정지')).toBeTruthy();
 await renderer.act(async()=>tree.unmount());
});

test('text follow: the switch shows the sentences with the current one marked; tapping a sentence plays from there; meaning / reading are opt-in',async()=>{
 mockPlayer.state=snap({status:'playing',index:1});
 const tree=await mount(el());
 await press(byText(tree,'대본'));
 const t=texts(tree).join(' ');
 expect(t).toContain('みなさん、おはようございます。');
 expect(t).toContain('2 · 지금');
 expect(t).not.toContain('여러분, 좋은 아침이에요.');
 await press(byText(tree,'뜻 보기'));
 await press(byText(tree,'읽기 보기'));
 expect(texts(tree).join(' ')).toContain('일본어 라디오 \'천천히 아침 한마디\' 시간이에요.');
 await press(byLabel(tree,'5번째 문장부터 듣기'));
 expect(mockPlayer.seek).toHaveBeenCalledWith(4);
 await press(byText(tree,'글 끄기'));
 expect(texts(tree).join(' ')).not.toContain('みなさん、おはようございます。');
 await renderer.act(async()=>tree.unmount());
});

test('walking view: only the current sentence is large; prev / next stay; "작게" goes back',async()=>{
 mockPlayer.state=snap({status:'playing',index:2});
 const tree=await mount(el());
 await press(byText(tree,'대본'));
 await press(byText(tree,'큰 글자'));
 expect(textOf(tree.root.find((n:any)=>n.props.accessibilityLabel==='지금 문장'))).toContain('今日は 朝の さんぽの 話を します。');
 expect(byLabel(tree,'다음 문장')).toBeTruthy();
 await press(byText(tree,'작게'));
 expect(texts(tree).join(' ')).toContain('글 끄기');
 await renderer.act(async()=>tree.unmount());
});

test('a stalled or keep-alive-failed radio says so',async()=>{
 mockPlayer.state=snap({status:'paused',index:1,stalled:true,keepFailed:true});
 const tree=await mount(el()),t=texts(tree).join(' ');
 expect(t).toContain('소리가 끊겨서 멈췄어요');
 expect(t).toContain('화면을 끄면 소리가 끊길 수 있어요');
 expect(byLabel(tree,'이어 듣기')).toBeTruthy();
 await renderer.act(async()=>tree.unmount());
});

test('switch off: the screen rests; the home line shows the title (no "시험용" now)',async()=>{
 setSwitchesForTest({device:{longRadio:false}});
 const off=await mount(el());
 expect(texts(off).join(' ')).toContain('긴 라디오를 잠시 쉬어요');
 await renderer.act(async()=>off.unmount());
 const line=await mount(React.createElement(LongRadioHomeLine,{onOpen:()=>{}}));
 expect(texts(line)[0]).toContain('긴 라디오 · 아침 산책');
 expect(texts(line)[0]).not.toContain('시험용');
 await renderer.act(async()=>line.unmount());
});

test('guard: stops the radio during a focus run',async()=>{
 mockRoutine.data={...emptyData(),bookTimer:{id:'t',subject:'수학',startedAt:'2026-11-10T00:00:00Z',phase:'focus',endsAt:0,remaining:60,running:true}};
 const tree=await mount(React.createElement(LongRadioGuard));
 expect(mockPlayer.stop).toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('captured source and typed word survive playback advancing, without any seek or restart',async()=>{
 mockPlayer.state=snap({status:'playing',index:0});
 const tree=await mount(el());await press(byText(tree,'대본'));
 await press(byLabel(tree,'1번째 문장에서 단어 담기'));
 const field=(label:string)=>tree.root.findAllByType(TextInput).find((n:any)=>n.props.accessibilityLabel===label);
 const original=field('선택할 일본어 원문').props.value;
 await renderer.act(async()=>field('저장할 단어').props.onChangeText(original.slice(0,2)));
 mockPlayer.state=snap({status:'playing',index:5});await renderer.act(async()=>tree.update(el()));
 expect(field('선택할 일본어 원문').props.value).toBe(original);
 expect(field('저장할 단어').props.value).toBe(original.slice(0,2));
 expect(mockPlayer.seek).not.toHaveBeenCalled();expect(mockPlayer.start).not.toHaveBeenCalled();expect(mockPlayer.stop).not.toHaveBeenCalled();
 await press(tree.root.findAllByProps({testID:'action'}).find((n:any)=>n.props.children==='취소'));
 expect(texts(tree).join(' ')).toContain('지금 문장으로');
 await renderer.act(async()=>tree.unmount());
});

test('large transcript exploration pins the original while playback continues and has an explicit return',async()=>{
 mockPlayer.state=snap({status:'playing',index:0});const tree=await mount(el());await press(byText(tree,'대본'));await press(byText(tree,'큰 글자'));
 const current=tree.root.find((n:any)=>n.type===Text&&n.props.accessibilityLabel==='지금 문장'),original=textOf(current);
 await renderer.act(async()=>current.parent.props.onTouchStart());
 mockPlayer.state=snap({status:'playing',index:5});await renderer.act(async()=>tree.update(el()));
 expect(textOf(tree.root.find((n:any)=>n.type===Text&&n.props.accessibilityLabel==='살펴보는 문장'))).toBe(original);
 expect(mockPlayer.seek).not.toHaveBeenCalled();await press(tree.root.findAllByProps({testID:'action'}).find((n:any)=>n.props.children==='지금 문장으로'));
 expect(textOf(tree.root.find((n:any)=>n.type===Text&&n.props.accessibilityLabel==='지금 문장'))).not.toBe(original);
 await renderer.act(async()=>tree.unmount());
});

test('actual N2 segments retain units and captured original while its audio advances',async()=>{
 const n2=require('../lib/longRadio').longRadioPrograms().find((p:any)=>p.id==='n2-09');
 mockPlayer.state=snap({status:'playing',sentence:n2.sentences[3],index:3,total:n2.sentences.length});
 const tree=await mount(el());await press(byText(tree,'대본'));
 expect(byLabel(tree,'이전 구간')).toBeTruthy();expect(byLabel(tree,'다음 구간')).toBeTruthy();
 expect(byLabel(tree,'4번째 구간부터 듣기')).toBeTruthy();
 if(!n2.sentences.some((s:any)=>s.reading))expect(byText(tree,'읽기 보기')).toBeUndefined();
 await press(byLabel(tree,'4번째 구간에서 단어 담기'));
 const field=(label:string)=>tree.root.findAllByType(TextInput).find((n:any)=>n.props.accessibilityLabel===label);
 expect(field('선택할 일본어 원문').props.value).toBe(n2.sentences[3].ja);
 await renderer.act(async()=>field('저장할 단어').props.onChangeText(n2.sentences[3].ja.slice(0,2)));
 mockPlayer.state=snap({status:'playing',sentence:n2.sentences[7],index:7,total:n2.sentences.length});
 await renderer.act(async()=>tree.update(el()));
 expect(field('선택할 일본어 원문').props.value).toBe(n2.sentences[3].ja);
 expect(field('저장할 단어').props.value).toBe(n2.sentences[3].ja.slice(0,2));
 await press(tree.root.findAllByProps({testID:'action'}).find((n:any)=>n.props.children==='취소'));
 expect(texts(tree).join(' ')).toContain('지금 구간으로');
 await press(byText(tree,'큰 글자'));
 const current=tree.root.find((n:any)=>n.type===Text&&n.props.accessibilityLabel==='지금 구간');
 expect(textOf(current)).toBe(n2.sentences[7].ja);
 await renderer.act(async()=>current.parent.props.onTouchStart());
 mockPlayer.state=snap({status:'playing',sentence:n2.sentences[8],index:8,total:n2.sentences.length});
 await renderer.act(async()=>tree.update(el()));
 expect(textOf(tree.root.find((n:any)=>n.type===Text&&n.props.accessibilityLabel==='살펴보는 구간'))).toBe(n2.sentences[7].ja);
 expect(mockPlayer.seek).not.toHaveBeenCalled();expect(mockPlayer.start).not.toHaveBeenCalled();expect(mockPlayer.stop).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});
