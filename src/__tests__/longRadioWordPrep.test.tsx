import React from 'react';
import {Text,View} from 'react-native';
import {emptyData} from '../lib/routineModel';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>({colors:{text:'#111',textMuted:'#555',surface:'#fff',card:'#eee',border:'#aaa',primary:'#157',primarySoft:'#def'},isDark:false})}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text,View}=require('react-native');return {Icon:()=>null,Copy:({children}:any)=>R.createElement(Text,null,children),CardView:({children}:any)=>R.createElement(View,null,children),Action:({label,accessibilityLabel,onPress,disabled}:any)=>R.createElement(Text,{accessibilityLabel:accessibilityLabel??label,onPress:disabled?undefined:onPress,disabled},label)};});
jest.mock('../features/routine/RadioPodcastUI',()=>({RadioIconButton:({label,onPress,disabled}:any)=>require('react').createElement(require('react-native').Text,{accessibilityLabel:label,onPress:disabled?undefined:onPress,disabled},label)}));
const mockState:any={status:'idle'},mockSound=jest.fn();
jest.mock('../lib/longRadioPlayer',()=>({setLongRadioMediaTitle:()=>{},longRadioState:()=>mockState,longRadioClipFraction:()=>0,subscribeLongRadio:()=>()=>{},playWordSound:(...a:any[])=>mockSound(...a)}));
jest.mock('../../assets/radio/n2SentenceAudio',()=>({n2SentenceAudio:{'n2-01/s003':301},radioPrepAudio:{'prep/n2-01/w01':401}}));
const mockRoutine:any={};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const renderer=require('react-test-renderer');
const {LongRadioWordPrep,prepCardBack}=require('../features/routine/LongRadioWordPrep');
const {N2_PROGRAMS,EP01_PROGRAM,prepWordsFor,n2SentenceById}=require('../lib/longRadio');

const texts=(tree:any)=>tree.root.findAllByType(Text).map((x:any)=>[x.props.children].flat(3).filter((v:any)=>typeof v==='string'||typeof v==='number').join('')).join(' ');
const byLabel=(tree:any,label:string)=>tree.root.findAll((x:any)=>x.type===Text&&x.props.accessibilityLabel===label)[0]??tree.root.findAll((x:any)=>x.props?.accessibilityLabel===label&&!!x.props.onPress)[0];
let tree:any;
const mount=async(program:any)=>{await renderer.act(async()=>{tree=renderer.create(<LongRadioWordPrep program={program}/>)});};
beforeAll(()=>warmRender(()=>React.createElement(View)),WARM_TIMEOUT);
beforeEach(()=>{mockState.status='idle';mockSound.mockReset();mockRoutine.ready=true;mockRoutine.data=emptyData();mockRoutine.update=jest.fn(async(fn:any)=>{mockRoutine.data=fn(mockRoutine.data)});});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null;});

test('lists the curated words; tap expands the episode sentence (with Korean) and the example',async()=>{
 const n201=N2_PROGRAMS[0],first=prepWordsFor('n2-01')[0];
 await mount(n201);
 const all=texts(tree);
 for(const w of prepWordsFor('n2-01'))expect(all).toContain(w.meaning);
 expect(all).not.toContain(first.example.ja);
 await renderer.act(async()=>byLabel(tree,`${first.word} ${first.reading} ${first.meaning}`).props.onPress());
 const open=texts(tree);
 expect(open).toContain(first.example.ja);expect(open).toContain(first.example.ko);
 expect(open).toContain('이 이야기에서 · 3번째 문장');expect(open).toContain(n2SentenceById('n2-01',first.sentenceId).ko);
});

test('play buttons appear only for clips that exist, and stay silent while the radio plays',async()=>{
 const first=prepWordsFor('n2-01')[0];
 await mount(N2_PROGRAMS[0]);
 await renderer.act(async()=>byLabel(tree,`${first.word} ${first.reading} ${first.meaning}`).props.onPress());
 expect(byLabel(tree,`${first.word} 발음 듣기`)).toBeTruthy();
 expect(byLabel(tree,`${first.word}가 나오는 문장 듣기`)).toBeTruthy();
 expect(byLabel(tree,`${first.word} 예문 듣기`)).toBeUndefined(); // no example clip yet
 await renderer.act(async()=>byLabel(tree,`${first.word} 발음 듣기`).props.onPress());
 expect(mockSound).toHaveBeenCalledWith(401);
 await renderer.act(async()=>tree.unmount());tree=null;
 mockState.status='playing';await mount(N2_PROGRAMS[0]);
 const silent=tree.root.findAll((x:any)=>x.props?.accessibilityLabel===`${first.word} 발음 듣기`);
 expect(silent.length).toBeGreaterThan(0);expect(silent.every((x:any)=>!x.props.onPress)).toBe(true);
});

test('단어장에 넣기 saves once to my words through the existing path, then shows it is there',async()=>{
 const first=prepWordsFor('n2-01')[0];
 await mount(N2_PROGRAMS[0]);
 await renderer.act(async()=>byLabel(tree,`${first.word} ${first.reading} ${first.meaning}`).props.onPress());
 await renderer.act(async()=>byLabel(tree,`${first.word} 단어장에 넣기`).props.onPress());
 expect(mockRoutine.update).toHaveBeenCalledTimes(1);
 const saved=mockRoutine.data.words.filter((w:any)=>w.front===first.word);
 expect(saved).toHaveLength(1);expect(saved[0].back).toBe(prepCardBack(first));expect(saved[0].deckId).toBe('pc-mine:my-words');
 await renderer.act(async()=>tree.update(<LongRadioWordPrep program={N2_PROGRAMS[0]}/>));
 expect(byLabel(tree,`${first.word} 단어장에 있어요`)).toBeTruthy();
});

test('an episode without a curated list keeps the deck-based preview message',async()=>{
 await mount(EP01_PROGRAM);
 expect(texts(tree)).toContain('오늘은 따로 익힐 단어가 없어요');
});
