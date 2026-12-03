import React from 'react';
const renderer=require('react-test-renderer');

const mockNav={navigate:jest.fn(),goBack:jest.fn()};
let mockDayKey:string|null='2026-11-15';
const DAY=()=>mockDayKey??require('../lib/routineModel').routineDay();
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNav,useFocusEffect:(cb:any)=>require('react').useEffect(()=>cb(),[])}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({native:null,dayKey:mockDayKey??require('../lib/routineModel').routineDay()})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({isDark:false,colors:new Proxy({},{get:()=>'#111111'})})}));
jest.mock('../features/routine/ExperienceModal',()=>({ExperienceModal:({visible,children,onRequestClose}:any)=>visible===false?null:require('react').createElement('Modal',{onRequestClose},children)}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),box=({children}:any)=>R.createElement('View',null,children),button=({label,onPress,disabled}:any)=>R.createElement('Text',{label,onPress,disabled},label);
 return {Action:button,Link:button,Copy:({children}:any)=>R.createElement('Text',null,children),CardView:box,Notice:({children,actionLabel,onAction}:any)=>R.createElement('Notice',{actionLabel,onAction},children),
  LoadingState:({label}:any)=>R.createElement('Loading',{label}),EmptyState:({title,actionLabel,onAction}:any)=>R.createElement('Empty',{title,actionLabel,onAction}),
  NavCard:({title,subtitle,onPress,right}:any)=>R.createElement('NavCard',{title,subtitle,onPress},right),Progress:({value,label}:any)=>R.createElement('Progress',{value,label}),
  Icon:({name}:any)=>R.createElement('Icon',{name}),Page:({children,title}:any)=>R.createElement('Page',{title},children),u:{between:{},row:{}}};
});
jest.mock('../lib/videos/videoApi',()=>({loadToday:jest.fn(),reorder:jest.fn(async()=>{}),runCurate:jest.fn(async()=>{}),loadUnseenSummary:jest.fn(async()=>null),
 loadSummary:jest.fn(async()=>null),finishDay:jest.fn(async()=>{}),markSummarySeen:jest.fn(async()=>{}),loadArchive:jest.fn(async()=>[])}));

import {VideoSummaryCard} from '../features/videos/VideoSummaryCard';
import {VideoSummaryPopup} from '../features/videos/VideoSummaryPopup';
import {VideoArchiveTab} from '../features/videos/VideoArchiveTab';
import {VideoTodayTab} from '../features/videos/VideoTodayTab';
import {finishDay,loadArchive,loadSummary,loadToday,loadUnseenSummary,markSummarySeen} from '../lib/videos/videoApi';

const card=(id:string,o:any={})=>({videoId:id,title:`영상 ${id}`,channelTitle:'채널',thumb:null,durationS:600,kind:'normal',status:'unwatched',positionS:0,watchedS:0,slot:'today',reason:null,day:DAY(),rank:1,preview:null,category:null,...o});
const stats=(o:any={})=>({normal:{done:2,total:3,watchedS:3900},shorts:{done:4,watchedS:300},byCategory:{'AI / 딥러닝':3000,'여행':900,'기타':10},...o});
const summary=(day:string,o:any={})=>({day,stats:stats(),briefing:'AI 영상을 오래 봤어요.',seenAt:null,...o});
let tree:any;
const texts=()=>JSON.stringify(tree.toJSON());
const pressable=(label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function')[0];
const button=(label:string)=>tree.root.findAll((n:any)=>n.props.label===label&&typeof n.props.onPress==='function')[0];
const textsIn=(node:any)=>JSON.stringify(node.findAllByType('Text').map((n:any)=>n.props.children));

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{jest.clearAllMocks();mockDayKey='2026-11-15';(loadSummary as jest.Mock).mockResolvedValue(null);(loadUnseenSummary as jest.Mock).mockResolvedValue(null);(loadArchive as jest.Mock).mockResolvedValue([]);});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null});

describe('summary card',()=>{
 test('normal done and real time, category bars, shorts apart, briefing',async()=>{
  await renderer.act(async()=>{tree=renderer.create(<VideoSummaryCard summary={summary('2026-11-14') as any}/>)});
  const t=texts();
  expect(t).toContain('일반 영상 2개 완료 · 실제 본 시간 1시간 5분');
  expect(t).toContain('쇼츠 4개 · 5분');
  expect(t).toContain('AI 영상을 오래 봤어요.');
  expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='AI / 딥러닝 50분')).not.toHaveLength(0);
  expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='여행 15분')).not.toHaveLength(0);
  expect(t).not.toContain('기타'); // 30초도 안 본 카테고리는 막대 없음
  const bars=tree.root.findAll((n:any)=>n.props.testID==='video-summary-bar'&&n.type==='View');
  expect(bars.map((b:any)=>b.props.style.width)).toEqual(['100%','30%']);
 });
 test('no briefing hides the line; a broken stats row still renders zeros',async()=>{
  await renderer.act(async()=>{tree=renderer.create(<VideoSummaryCard summary={{day:'2026-11-14',stats:{} as any,briefing:null,seenAt:null}}/>)});
  const t=texts();
  expect(t).toContain('일반 영상 0개 완료 · 실제 본 시간 0분');
  expect(t).toContain('쇼츠 0개 · 0분');
 });
});

describe('one-time summary popup',()=>{
 test('nothing unseen shows nothing',async()=>{
  await renderer.act(async()=>{tree=renderer.create(<VideoSummaryPopup/>)});
  expect(loadUnseenSummary).toHaveBeenCalledTimes(1);
  expect(tree.root.findAllByType('Modal')).toHaveLength(0);
 });
 test('shows the unseen summary once; closing marks it seen and it does not come back',async()=>{
  (loadUnseenSummary as jest.Mock).mockResolvedValue(summary('2026-11-14'));
  await renderer.act(async()=>{tree=renderer.create(<VideoSummaryPopup/>)});
  expect(tree.root.findAllByType('Modal')).toHaveLength(1);
  expect(texts()).toContain('11월 14일 (토) 영상 결산');
  expect(texts()).toContain('일반 영상 2개 완료');
  await renderer.act(async()=>button('닫기').props.onPress());
  expect(markSummarySeen).toHaveBeenCalledWith('2026-11-14');
  expect(tree.root.findAllByType('Modal')).toHaveLength(0);
  await renderer.act(async()=>tree.update(<VideoSummaryPopup/>));
  expect(loadUnseenSummary).toHaveBeenCalledTimes(1);
  expect(tree.root.findAllByType('Modal')).toHaveLength(0);
 });
 test('the back gesture closes it the same way',async()=>{
  (loadUnseenSummary as jest.Mock).mockResolvedValue(summary('2026-11-13'));
  await renderer.act(async()=>{tree=renderer.create(<VideoSummaryPopup/>)});
  await renderer.act(async()=>tree.root.findByType('Modal').props.onRequestClose());
  expect(markSummarySeen).toHaveBeenCalledWith('2026-11-13');
  expect(tree.root.findAllByType('Modal')).toHaveLength(0);
 });
 test('a failed load stays quiet',async()=>{
  (loadUnseenSummary as jest.Mock).mockRejectedValue(new Error('offline'));
  await renderer.act(async()=>{tree=renderer.create(<VideoSummaryPopup/>)});
  expect(tree.root.findAllByType('Modal')).toHaveLength(0);
 });
});

describe('archive tab',()=>{
 test('groups by day: summary, watched, missed; rows play with the same deduction',async()=>{
  (loadArchive as jest.Mock).mockResolvedValue([
   {day:'2026-11-14',summary:summary('2026-11-14',{briefing:null}),done:[card('a',{status:'done',day:'2026-11-14'})],missed:[card('b',{day:'2026-11-14'}),card('c',{status:'watching',day:'2026-11-14'})]},
   {day:'2026-11-13',summary:null,done:[],missed:[card('d',{day:'2026-11-13'})]},
  ]);
  await renderer.act(async()=>{tree=renderer.create(<VideoArchiveTab/>)});
  expect(loadArchive).toHaveBeenCalledWith(DAY(),14);
  const t1=textsIn(tree.root.findAll((n:any)=>n.props.testID==='video-archive-2026-11-14')[0]);
  expect(t1).toContain('11월 14일 (토)');
  expect(t1).toContain('결산');
  expect(t1).toContain('일반 영상 2개 완료');
  expect(t1).toContain('시청 기록 1개');
  expect(t1).toContain('지난 영상 2개');
  const t2=textsIn(tree.root.findAll((n:any)=>n.props.testID==='video-archive-2026-11-13')[0]);
  expect(t2).toContain('지난 영상 1개');
  expect(t2).not.toContain('시청 기록');
  expect(t2).not.toContain('일반 영상');
  expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='영상 a 위로')).toHaveLength(0);
  await renderer.act(async()=>pressable('영상 c').props.onPress());
  expect(mockNav.navigate).toHaveBeenCalledWith('VideoPlayer',{videoId:'c'});
  await renderer.act(async()=>pressable('영상 a').props.onPress());
  expect(mockNav.navigate).toHaveBeenLastCalledWith('VideoPlayer',{videoId:'a'});
 });
 test('empty and failed states',async()=>{
  await renderer.act(async()=>{tree=renderer.create(<VideoArchiveTab/>)});
  expect(tree.root.findByType('Empty').props.title).toBe('아직 비어 있어요');
  await renderer.act(async()=>tree.unmount());
  (loadArchive as jest.Mock).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
  await renderer.act(async()=>{tree=renderer.create(<VideoArchiveTab/>)});
  const n=tree.root.findByType('Notice');
  expect(n.props.actionLabel).toBe('다시 불러오기');
  await renderer.act(async()=>n.props.onAction());
  expect(tree.root.findByType('Empty')).toBeTruthy();
 });
});

describe('finishing the day',()=>{
 test('the video list is usable while its summary is still pending',async()=>{
  let resolveSummary:(value:null)=>void=()=>{};
  (loadToday as jest.Mock).mockResolvedValue({normal:[card('a')],shorts:[],run:{status:'done',error:null}});
  (loadSummary as jest.Mock).mockReturnValueOnce(new Promise(resolve=>{resolveSummary=resolve}));
  await renderer.act(async()=>{tree=renderer.create(<VideoTodayTab/>)});
  expect(pressable('영상 a')).toBeTruthy();
  expect(finishDay).not.toHaveBeenCalled();
  await renderer.act(async()=>resolveSummary(null));
 });
 test('the button finishes the day and shows the summary, marking it seen',async()=>{
  (loadToday as jest.Mock).mockResolvedValue({normal:[card('a'),card('b',{status:'done'})],shorts:[],run:{status:'done',error:null}});
  (loadSummary as jest.Mock).mockResolvedValueOnce(null).mockResolvedValue(summary(DAY()));
  await renderer.act(async()=>{tree=renderer.create(<VideoTodayTab/>)});
  expect(finishDay).not.toHaveBeenCalled();
  expect(texts()).not.toContain('오늘 결산');
  await renderer.act(async()=>button('오늘 시청 마치기').props.onPress());
  expect(finishDay).toHaveBeenCalledWith(DAY());
  expect(texts()).toContain('오늘 결산');
  expect(texts()).toContain('일반 영상 2개 완료');
  expect(markSummarySeen).toHaveBeenCalledWith(DAY());
 });
 test('all normal videos done calls finishDay automatically, once',async()=>{
  (loadToday as jest.Mock).mockResolvedValue({normal:[card('a',{status:'done'}),card('b',{status:'done'})],shorts:[card('s',{kind:'shorts'})],run:{status:'done',error:null}});
  (loadSummary as jest.Mock).mockResolvedValueOnce(null).mockResolvedValue(summary(DAY(),{stats:stats({normal:{done:1,total:2,watchedS:60}})}));
  await renderer.act(async()=>{tree=renderer.create(<VideoTodayTab/>)});
  expect(finishDay).toHaveBeenCalledTimes(1);
  expect(finishDay).toHaveBeenCalledWith(DAY());
  expect(texts()).toContain('오늘 결산');
 });
 test('an up-to-date summary does not finish again; not all done does not finish',async()=>{
  (loadToday as jest.Mock).mockResolvedValue({normal:[card('a',{status:'done'}),card('b',{status:'done'})],shorts:[],run:{status:'done',error:null}});
  (loadSummary as jest.Mock).mockResolvedValue(summary(DAY(),{seenAt:'x'}));
  await renderer.act(async()=>{tree=renderer.create(<VideoTodayTab/>)});
  expect(finishDay).not.toHaveBeenCalled();
  expect(markSummarySeen).not.toHaveBeenCalled();
  expect(texts()).toContain('오늘 결산');
  await renderer.act(async()=>tree.unmount());
  (loadToday as jest.Mock).mockResolvedValue({normal:[card('a',{status:'done'}),card('b')],shorts:[],run:{status:'done',error:null}});
  (loadSummary as jest.Mock).mockResolvedValue(null);
  await renderer.act(async()=>{tree=renderer.create(<VideoTodayTab/>)});
  expect(finishDay).not.toHaveBeenCalled();
 });
 test('finishing a day with nothing to sum up says so',async()=>{
  (loadToday as jest.Mock).mockResolvedValue({normal:[],shorts:[card('s',{kind:'shorts'})],run:{status:'done',error:null}});
  await renderer.act(async()=>{tree=renderer.create(<VideoTodayTab/>)});
  await renderer.act(async()=>button('오늘 시청 마치기').props.onPress());
  expect(finishDay).toHaveBeenCalledWith('2026-11-15');
  expect(tree.root.findByType('Notice').props.children).toBe('아직 결산할 영상이 없어요');
 });
 test('at 03:00 the video day is still the previous day (04:00 boundary, same as the server)',async()=>{
  jest.useFakeTimers({doNotFake:['nextTick','setImmediate','queueMicrotask']});
  jest.setSystemTime(new Date(2026,10,15,3,0,0));
  try{
   mockDayKey=null;
   (loadToday as jest.Mock).mockResolvedValue({normal:[card('a',{day:'2026-11-14'})],shorts:[],run:{status:'done',error:null}});
   await renderer.act(async()=>{tree=renderer.create(<VideoTodayTab/>)});
   expect(loadToday).toHaveBeenCalledWith('2026-11-14');
   await renderer.act(async()=>button('오늘 시청 마치기').props.onPress());
   expect(finishDay).toHaveBeenCalledWith('2026-11-14');
   await renderer.act(async()=>tree.unmount());tree=null;
   await renderer.act(async()=>{tree=renderer.create(<VideoArchiveTab/>)});
   expect(loadArchive).toHaveBeenCalledWith('2026-11-14',14);
  }finally{jest.useRealTimers();}
 });
 test('a failed finish says so',async()=>{
  (loadToday as jest.Mock).mockResolvedValue({normal:[card('a')],shorts:[],run:{status:'done',error:null}});
  (finishDay as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  await renderer.act(async()=>{tree=renderer.create(<VideoTodayTab/>)});
  await renderer.act(async()=>button('오늘 시청 마치기').props.onPress());
  expect(texts()).toContain('결산을 만들지 못했어요');
 });
});
