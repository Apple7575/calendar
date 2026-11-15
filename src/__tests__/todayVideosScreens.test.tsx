import React from 'react';
const renderer=require('react-test-renderer');

const mockNav={navigate:jest.fn(),goBack:jest.fn()};
let mockNative:any=null;
let mockDayKey:string|null='2026-11-15';
const DAY=()=>mockDayKey??require('../lib/routineModel').routineDay();
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNav,useFocusEffect:(cb:any)=>require('react').useEffect(()=>cb(),[])}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({native:mockNative,dayKey:mockDayKey??require('../lib/routineModel').routineDay()})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({isDark:false,colors:new Proxy({},{get:()=>'#111111'})}),ThemeOverride:({children}:any)=>children}));
let mockLinks:any[]=[];
jest.mock('../features/routine/useLearnLinks',()=>({useLearnLinks:()=>({links:mockLinks,ready:true,error:''})}));
jest.mock('../lib/learnLinks',()=>({dueCards:(links:any[])=>links}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),box=({children}:any)=>R.createElement('View',null,children),button=({label,onPress,disabled}:any)=>R.createElement('Text',{label,onPress,disabled},label);
 return {Action:button,Link:button,Copy:({children}:any)=>R.createElement('Text',null,children),CardView:box,Notice:({children,actionLabel,onAction}:any)=>R.createElement('Notice',{actionLabel,onAction},children),
  LoadingState:({label}:any)=>R.createElement('Loading',{label}),EmptyState:({title,actionLabel,onAction}:any)=>R.createElement('Empty',{title,actionLabel,onAction}),
  NavCard:({title,subtitle,onPress,right}:any)=>R.createElement('NavCard',{title,subtitle,onPress},right),Progress:({value,label}:any)=>R.createElement('Progress',{value,label}),
  Icon:({name}:any)=>R.createElement('Icon',{name}),ProfileButton:()=>R.createElement('Profile'),Page:({children,title,right}:any)=>R.createElement('Page',{title},right,children),u:{between:{},row:{}}};
});
jest.mock('../features/videos/VideoSettingsTab',()=>({VideoSettingsTab:()=>require('react').createElement('SettingsTab')}));
jest.mock('../lib/videos/videoApi',()=>({loadToday:jest.fn(),reorder:jest.fn(async()=>{}),runCurate:jest.fn(async()=>{}),loadUnseenSummary:jest.fn(async()=>null),loadSummary:jest.fn(async()=>null),finishDay:jest.fn(async()=>{}),markSummarySeen:jest.fn(async()=>{}),loadArchive:jest.fn(async()=>[])}));

import {TodayVideosScreen} from '../features/videos/TodayVideosScreen';
import {loadToday,reorder,runCurate,loadUnseenSummary} from '../lib/videos/videoApi';

const card=(id:string,o:any={})=>({videoId:id,title:`영상 ${id}`,channelTitle:'채널',thumb:null,durationS:600,kind:'normal',status:'unwatched',positionS:0,watchedS:0,slot:'today',reason:null,day:DAY(),rank:1,preview:null,category:null,...o});
const mLoad=loadToday as jest.Mock;
let tree:any;
const texts=()=>JSON.stringify(tree.toJSON());
const pressable=(label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function')[0];

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{jest.clearAllMocks();mockNative=null;});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null});

describe('비디오 tab header',()=>{
 test('the + button opens the link screen; a due review card adds a dot',async()=>{
  mLoad.mockResolvedValue({normal:[],shorts:[],run:{status:'done',error:null}});
  await renderer.act(async()=>{tree=renderer.create(<TodayVideosScreen/>)});
  expect(tree.root.findAll((n:any)=>n.props.testID==='video-add-link-dot')).toHaveLength(0);
  await renderer.act(async()=>pressable('링크 저장').props.onPress());
  expect(mockNav.navigate).toHaveBeenCalledWith('LearnLinks');
  await renderer.act(async()=>tree.unmount());
  mockLinks=[{id:'L1'}];
  await renderer.act(async()=>{tree=renderer.create(<TodayVideosScreen/>)});
  expect(pressable('링크 저장, 오늘 복습할 카드 있어요')).toBeTruthy();
  mockLinks=[];
 });
});

describe('hub and the today tab',()=>{
 test('four top tabs; an empty archive says so',async()=>{
  mLoad.mockResolvedValue({normal:[],shorts:[],run:{status:'done',error:null}});
  await renderer.act(async()=>{tree=renderer.create(<TodayVideosScreen/>)});
  expect(tree.root.findByType('Page').props.title).toBe('비디오');
  for(const t of ['오늘','검토함','보관함','설정'])expect(pressable(`${t} 탭`)).toBeTruthy();
  await renderer.act(async()=>pressable('보관함 탭').props.onPress());
  expect(tree.root.findByType('Empty').props.title).toBe('아직 비어 있어요');
 });
 test('opens on the given tab',async()=>{
  await renderer.act(async()=>{tree=renderer.create(<TodayVideosScreen initialTab="settings"/>)});
  expect(tree.root.findAllByType('SettingsTab')).toHaveLength(1);
  expect(mLoad).not.toHaveBeenCalled();
 });
 test('summary numbers, remaining balance and the progress bar',async()=>{
  mockNative={enabled:true,rewardMode:true,grantedMinutes:90,consumedMinutes:35,day:DAY()};
  mLoad.mockResolvedValue({normal:[card('a',{durationS:1800,positionS:600}),card('b',{durationS:1200,status:'done'})],shorts:[],run:{status:'done',error:null}});
  await renderer.act(async()=>{tree=renderer.create(<TodayVideosScreen/>)});
  const t=texts();
  expect(t).toContain('일반 영상 2개');
  expect(t).toContain('약 20분');
  expect(t).toContain('완료 1/2');
  expect(t).toContain('남은 시간 55분');
  expect(t).toContain('10분부터 이어보기');
  expect(tree.root.findByType('Progress').props.value).toBe(0.5);
 });
 test('no balance while the native day is still yesterday',async()=>{
  mockNative={enabled:true,rewardMode:true,grantedMinutes:90,consumedMinutes:35,day:'2000-01-01'};
  mLoad.mockResolvedValue({normal:[card('a')],shorts:[],run:{status:'done',error:null}});
  await renderer.act(async()=>{tree=renderer.create(<TodayVideosScreen/>)});
  expect(texts()).not.toContain('남은 시간');
 });
 test('a youtube_scope run asks for the YouTube link and leads to the settings tab',async()=>{
  mLoad.mockResolvedValue({normal:[],shorts:[],run:{status:'failed',error:'youtube_scope'}});
  await renderer.act(async()=>{tree=renderer.create(<TodayVideosScreen/>)});
  const empty=tree.root.findByType('Empty');
  expect(empty.props.title).toBe('유튜브 연결이 필요해요');
  expect(texts()).not.toContain('오늘은 새 영상이 없어요');
  await renderer.act(async()=>empty.props.onAction());
  expect(tree.root.findAllByType('SettingsTab')).toHaveLength(1);
 });
 test('no remaining time without reward mode',async()=>{
  mockNative={enabled:true,rewardMode:false,grantedMinutes:90,consumedMinutes:35};
  mLoad.mockResolvedValue({normal:[card('a')],shorts:[],run:{status:'done',error:null}});
  await renderer.act(async()=>{tree=renderer.create(<TodayVideosScreen/>)});
  expect(texts()).not.toContain('남은 시간');
 });
 test('arrows reorder the normal list; rows open preview, shorts open the player',async()=>{
  mLoad.mockResolvedValue({normal:[card('a'),card('b'),card('c')],shorts:[card('s',{kind:'shorts',title:'짧은 영상'})],run:{status:'done',error:null}});
  await renderer.act(async()=>{tree=renderer.create(<TodayVideosScreen/>)});
  await renderer.act(async()=>pressable('영상 b 위로').props.onPress());
  expect(reorder).toHaveBeenCalledWith(DAY(),'normal',['b','a','c']);
  await renderer.act(async()=>pressable('영상 b 아래로').props.onPress());
  expect(reorder).toHaveBeenLastCalledWith(DAY(),'normal',['a','b','c']);
  expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='영상 a 위로')[0].props.disabled).toBe(true);
  await renderer.act(async()=>pressable('영상 a').props.onPress());
  expect(mockNav.navigate).toHaveBeenCalledWith('VideoPreview',{videoId:'a'});
  await renderer.act(async()=>pressable('짧은 영상').props.onPress());
  expect(mockNav.navigate).toHaveBeenCalledWith('VideoPlayer',{videoId:'s'});
  expect(texts()).toContain('오늘 시청 마치기');
 });
 test('a missing list offers 다시 만들기, which runs curation and reloads',async()=>{
  mLoad.mockResolvedValueOnce({normal:[],shorts:[],run:null}).mockResolvedValue({normal:[card('a')],shorts:[],run:{status:'done',error:null}});
  await renderer.act(async()=>{tree=renderer.create(<TodayVideosScreen/>)});
  const empty=tree.root.findByType('Empty');
  expect(empty.props.title).toBe('오늘 목록을 아직 못 만들었어요');
  expect(empty.props.actionLabel).toBe('다시 만들기');
  await renderer.act(async()=>empty.props.onAction());
  expect(runCurate).toHaveBeenCalledTimes(1);
  expect(mLoad).toHaveBeenCalledTimes(2);
  expect(texts()).toContain('영상 a');
 });
});
