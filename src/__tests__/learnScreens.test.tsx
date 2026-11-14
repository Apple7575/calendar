import React from 'react';
import {emptyData} from '../lib/routineModel';
const renderer=require('react-test-renderer');

const mockStore=new Map<string,string>();
const mockNav={navigate:jest.fn(),goBack:jest.fn()},mockUpdate=jest.fn(async(_fn:any)=>{});
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async(k:string)=>mockStore.get(k)??null),setItem:jest.fn(async(k:string,v:string)=>{mockStore.set(k,v)})}));
jest.mock('../lib/aiHelper',()=>({invokeHelper:jest.fn()}));
jest.mock('expo-clipboard',()=>({getStringAsync:jest.fn(async()=>'https://youtu.be/dQw4w9WgXcQ')}));
jest.mock('../features/videos/TodayVideosCard',()=>({TodayVideosCard:()=>null}));
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNav}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({update:mockUpdate})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({isDark:false,colors:new Proxy({},{get:()=>'#111111'})})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),box=({children}:any)=>R.createElement('View',null,children),button=({label,onPress,disabled}:any)=>R.createElement('Text',{label,onPress,disabled},label);
 return {Action:button,Link:button,Copy:box,CardView:box,Notice:({children}:any)=>R.createElement('Notice',null,children),LoadingState:({label}:any)=>R.createElement('Loading',{label}),
  EmptyState:({title}:any)=>R.createElement('Empty',{title}),NavCard:({title,subtitle,onPress}:any)=>R.createElement('NavCard',{title,subtitle,onPress}),
  Field:(p:any)=>R.createElement('Field',p),Page:({children,title}:any)=>R.createElement('Page',{title},children),u:{between:{},row:{}}};
});
jest.mock('../lib/youtubeTranscript',()=>({...jest.requireActual('../lib/youtubeTranscript'),fetchYouTubeTranscript:jest.fn(async()=>({ok:false,reason:'no_captions'}))}));

import {LearnHomeScreen} from '../features/routine/LearnHomeScreen';
import {LearnLinkDetailScreen} from '../features/routine/LearnLinkDetailScreen';
import {LEARN_LINKS_KEY,applyAnalysis,createLink} from '../lib/learnLinks';
import {resetLearnLinksForTest} from '../lib/learnLinksStore';
import {resetLearnFlowForTest} from '../lib/learnLinkFlow';

let tree:any;
const saved=new Date();saved.setDate(saved.getDate()-1);
const analysis={actions:[{text:'자기 전 휴대폰 거실에 두기',kind:'routine' as const,slot:'evening' as const}],cards:[{q:'왜 환경을 바꾸나?',a:'의지보다 환경이 행동을 정한다'}]};
const readyLink=()=>({...applyAnalysis({...createLink('https://www.instagram.com/p/x/',saved,'L1'),sourceText:'붙여 넣은 글'},analysis,saved),title:'습관 릴스'});
const stored=()=>JSON.parse(mockStore.get(LEARN_LINKS_KEY)!);
const byLabel=(label:string)=>tree.root.findAll((n:any)=>n.type==='Text'&&n.props.label===label&&typeof n.props.onPress==='function');
const texts=()=>JSON.stringify(tree.toJSON());

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{mockStore.clear();resetLearnLinksForTest();resetLearnFlowForTest();jest.clearAllMocks();});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null});

test('empty tab: link field, save button, empty state, no review area',async()=>{
 await renderer.act(async()=>{tree=renderer.create(<LearnHomeScreen/>)});
 expect(tree.root.findByType('Page').props.title).toBe('배움');
 expect(tree.root.findAllByType('Empty')).toHaveLength(1);
 expect(texts()).not.toContain('오늘 복습할 카드');
 expect(byLabel('저장')[0].props.disabled).toBe(true);
});

test('due cards sit on top; tapping shows the answer and 봤어요 marks the stage done',async()=>{
 mockStore.set(LEARN_LINKS_KEY,JSON.stringify([readyLink()]));
 await renderer.act(async()=>{tree=renderer.create(<LearnHomeScreen/>)});
 expect(texts()).toContain('오늘 복습할 카드');
 expect(tree.root.findByType('NavCard').props.subtitle).toContain('인스타그램');
 expect(tree.root.findByType('NavCard').props.subtitle).toContain('정리됨');
 expect(texts()).not.toContain('의지보다 환경이');
 const card=tree.root.findAll((n:any)=>n.props.testID==='learn-card'&&typeof n.props.onPress==='function')[0];
 await renderer.act(async()=>card.props.onPress());
 expect(texts()).toContain('의지보다 환경이');
 await renderer.act(async()=>byLabel('봤어요')[0].props.onPress());
 expect(stored()[0].cards[0].done).toEqual([1]);
 expect(texts()).not.toContain('오늘 복습할 카드');
});

test('pasting a link and saving opens its detail',async()=>{
 await renderer.act(async()=>{tree=renderer.create(<LearnHomeScreen/>)});
 await renderer.act(async()=>byLabel('붙여넣기')[0].props.onPress());
 expect(tree.root.findByType('Field').props.value).toBe('https://youtu.be/dQw4w9WgXcQ');
 await renderer.act(async()=>byLabel('저장')[0].props.onPress());
 expect(mockNav.navigate).toHaveBeenCalledWith('LearnLinkDetail',{id:stored()[0].id});
 expect(stored()[0].source).toBe('youtube');
});

test('detail: one tap puts an action into the evening routine and remembers it',async()=>{
 mockStore.set(LEARN_LINKS_KEY,JSON.stringify([readyLink()]));
 await renderer.act(async()=>{tree=renderer.create(<LearnLinkDetailScreen route={{params:{id:'L1'}} as any} navigation={mockNav as any}/>)});
 expect(texts()).toContain('내 행동으로 바꾸기');
 expect(texts()).toContain('복습 카드');
 expect(texts()).toContain('내 생각 메모');
 expect(byLabel('목표로')).toHaveLength(1);
 await renderer.act(async()=>byLabel('저녁 루틴에')[0].props.onPress());
 expect(mockUpdate).toHaveBeenCalledTimes(1);
 const next=mockUpdate.mock.calls[0][0](emptyData());
 expect(next.eveningSteps.map((s:any)=>s.title)).toContain('자기 전 휴대폰 거실에 두기');
 expect(stored()[0].actions[0].addedTo).toBe('evening');
 expect(texts()).toContain('저녁 루틴에 넣었어요');
});

test('detail without text shows the paste box and analyzes it',async()=>{
 const {invokeHelper}=require('../lib/aiHelper');
 invokeHelper.mockResolvedValue(analysis);
 mockStore.set(LEARN_LINKS_KEY,JSON.stringify([createLink('https://www.instagram.com/p/y/',saved,'L2')]));
 await renderer.act(async()=>{tree=renderer.create(<LearnLinkDetailScreen route={{params:{id:'L2'}} as any} navigation={mockNav as any}/>)});
 const field=tree.root.findAllByType('Field').find((f:any)=>f.props.accessibilityLabel==='붙여 넣을 내용');
 await renderer.act(async()=>field.props.onChangeText('캡션: 의지보다 환경을 먼저 바꾸면 습관이 쉬워진다'));
 await renderer.act(async()=>byLabel('정리하기')[0].props.onPress());
 expect(invokeHelper).toHaveBeenCalledWith('learn_link',expect.objectContaining({title:'인스타그램 게시물'}));
 expect(stored()[0].cards).toHaveLength(1);
 expect(texts()).toContain('내 행동으로 바꾸기');
});
