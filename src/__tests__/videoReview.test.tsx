// 오늘의 영상 Task 9: 미리보기 화면과 검토함 탭(이유별 묶음, 오늘에 넣기, 꽉 찼을 때 바꾸기).
import React from 'react';
const renderer=require('react-test-renderer');

const mockNav={navigate:jest.fn(),goBack:jest.fn()};
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNav,useFocusEffect:(cb:any)=>require('react').useEffect(()=>cb(),[])}));
let mockDayKey='2026-11-15';
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({native:null,dayKey:mockDayKey})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({isDark:false,colors:new Proxy({},{get:()=>'#111111'})})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),box=({children}:any)=>R.createElement('View',null,children),button=({label,onPress,disabled}:any)=>R.createElement('Button',{label,onPress,disabled},label);
 return {Action:button,Link:button,Copy:({children}:any)=>R.createElement('Text',null,children),CardView:box,Notice:({children,tone}:any)=>R.createElement('Notice',{tone},children),
  LoadingState:({label}:any)=>R.createElement('Loading',{label}),EmptyState:({title,description}:any)=>R.createElement('Empty',{title,description}),
  Icon:({name}:any)=>R.createElement('Icon',{name}),Page:({children,title}:any)=>R.createElement('Page',{title},children)};
});
jest.mock('../lib/videos/videoApi',()=>({loadVideo:jest.fn(),loadReview:jest.fn(),loadToday:jest.fn(),moveToToday:jest.fn(async()=>{})}));

import {VideoPreviewScreen} from '../features/videos/VideoPreviewScreen';
import {VideoReviewTab} from '../features/videos/VideoReviewTab';
import {loadVideo,loadReview,loadToday,moveToToday} from '../lib/videos/videoApi';

const card=(id:string,o:any={})=>({videoId:id,title:`영상 ${id}`,channelTitle:'채널',thumb:null,durationS:600,kind:'normal',status:'unwatched',positionS:0,watchedS:0,slot:'review',reason:'uncertain',day:'2026-11-14',rank:1,preview:null,category:null,...o});
let tree:any;
const texts=()=>JSON.stringify(tree.toJSON());
const button=(label:string)=>tree.root.findAll((n:any)=>n.type==='Button'&&n.props.label===label);
const pressable=(label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function')[0];

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{jest.clearAllMocks();});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null});

describe('미리보기',()=>{
 const open=async(c:any)=>{
  (loadVideo as jest.Mock).mockResolvedValue(c);
  await renderer.act(async()=>{tree=renderer.create(<VideoPreviewScreen route={{params:{videoId:'a'}} as any} navigation={mockNav as any}/>)});
 };
 test('제목·채널·길이, 배지, 핵심 주제·요약·연관성, 재생',async()=>{
  await open(card('a',{slot:'today',preview:{topic:'강화학습 입문',summary:'기초를 설명해요.',relevance:'좋아하는 주제와 같아요.'}}));
  expect(loadVideo).toHaveBeenCalledWith('a');
  const t=texts();
  for(const s of ['영상 a','채널 · 10분','제목·설명 기반 미리보기','핵심 주제','강화학습 입문','요약','기초를 설명해요.','내 관심사와의 연관성','좋아하는 주제와 같아요.'])expect(t).toContain(s);
  await renderer.act(async()=>button('재생')[0].props.onPress());
  expect(mockNav.navigate).toHaveBeenCalledWith('VideoPlayer',{videoId:'a'});
 });
 test('미리보기가 없으면 안내, 이어보기 위치가 있으면 N분부터 이어보기',async()=>{
  await open(card('a',{status:'watching',positionS:185}));
  expect(texts()).toContain('아직 미리보기가 없어요');
  expect(texts()).not.toContain('핵심 주제');
  expect(button('3분부터 이어보기')).toHaveLength(1);
  expect(button('재생')).toHaveLength(0);
 });
 test('쇼츠는 미리보기가 없다고 하지 않고 바로 본다고 말한다',async()=>{
  await open(card('a',{kind:'shorts',durationS:40}));
  expect(texts()).toContain('쇼츠는 미리보기 없이 바로 봐요');
  expect(texts()).not.toContain('아직 미리보기가 없어요');
 });
 test('없는 영상',async()=>{
  await open(null);
  expect(tree.root.findByType('Empty').props.title).toBe('영상을 찾을 수 없어요');
 });
});

describe('검토함',()=>{
 const render=async()=>{await renderer.act(async()=>{tree=renderer.create(<VideoReviewTab/>)});};
 test('이유별로 묶어 보인다',async()=>{
  (loadReview as jest.Mock).mockResolvedValue([card('u'),card('o',{reason:'overflow'}),card('f',{reason:'ai_failed'}),card('u2')]);
  await render();
  const t=texts();
  expect(t.indexOf('애매해요')).toBeLessThan(t.indexOf('영상 u2'));
  expect(t.indexOf('영상 u2')).toBeLessThan(t.indexOf('오늘 개수 초과'));
  expect(t.indexOf('오늘 개수 초과')).toBeLessThan(t.indexOf('영상 o'));
  expect(t.indexOf('AI 판단 실패')).toBeLessThan(t.indexOf('영상 f'));
  expect(button('오늘에 넣기')).toHaveLength(4);
  await renderer.act(async()=>pressable('영상 o').props.onPress());
  expect(mockNav.navigate).toHaveBeenCalledWith('VideoPreview',{videoId:'o'});
 });
 test('비어 있으면 안내',async()=>{
  (loadReview as jest.Mock).mockResolvedValue([]);
  await render();
  expect(tree.root.findByType('Empty').props.title).toBe('검토함이 비어 있어요');
 });
 test('자리가 있으면 바로 오늘에 넣는다',async()=>{
  (loadReview as jest.Mock).mockResolvedValueOnce([card('u')]).mockResolvedValue([]);
  (loadToday as jest.Mock).mockResolvedValue({normal:[card('t1',{slot:'today'})],shorts:[],run:null});
  await render();
  await renderer.act(async()=>button('오늘에 넣기')[0].props.onPress());
  expect(loadToday).toHaveBeenCalledWith(mockDayKey);
  expect(moveToToday).toHaveBeenCalledWith('u',null,mockDayKey);
  expect(loadReview).toHaveBeenCalledTimes(2);
  expect(texts()).toContain('오늘 목록에 넣었어요');
 });
 test('꽉 찼으면 같은 종류의 오늘 영상 중 하나를 골라 바꾼다',async()=>{
  const full=Array.from({length:30},(_,i)=>card('n'+i,{slot:'today'}));
  const shorts=[card('s1',{kind:'shorts',slot:'today'})];
  (loadReview as jest.Mock).mockResolvedValue([card('u')]);
  (loadToday as jest.Mock).mockResolvedValue({normal:full,shorts,run:null});
  await render();
  await renderer.act(async()=>button('오늘에 넣기')[0].props.onPress());
  expect(moveToToday).not.toHaveBeenCalled();
  expect(texts()).toContain('어떤 영상과 바꿀까요?');
  expect(pressable('영상 s1 대신 넣기')).toBeUndefined();
  await renderer.act(async()=>pressable('영상 n3 대신 넣기').props.onPress());
  expect(moveToToday).toHaveBeenCalledWith('u','n3',mockDayKey);
  expect(texts()).not.toContain('어떤 영상과 바꿀까요?');
 });
 test('바꾸기를 취소하면 아무것도 안 바뀐다',async()=>{
  (loadReview as jest.Mock).mockResolvedValue([card('s',{kind:'shorts'})]);
  (loadToday as jest.Mock).mockResolvedValue({normal:[],shorts:Array.from({length:10},(_,i)=>card('x'+i,{kind:'shorts',slot:'today'})),run:null});
  await render();
  await renderer.act(async()=>button('오늘에 넣기')[0].props.onPress());
  expect(texts()).toContain('어떤 영상과 바꿀까요?');
  await renderer.act(async()=>button('취소')[0].props.onPress());
  expect(texts()).not.toContain('어떤 영상과 바꿀까요?');
  expect(moveToToday).not.toHaveBeenCalled();
 });
 test('빠르게 두 번 눌러도 한 번만 넣는다(30개를 넘지 않게)',async()=>{
  (loadReview as jest.Mock).mockResolvedValue([card('u'),card('u2')]);
  let release:(v:any)=>void=()=>{};
  (loadToday as jest.Mock).mockImplementationOnce(()=>new Promise(r=>{release=r;}));
  await render();
  await renderer.act(async()=>{
   button('오늘에 넣기')[0].props.onPress();
   button('오늘에 넣기')[1].props.onPress();
  });
  expect(loadToday).toHaveBeenCalledTimes(1);
  expect(button('오늘에 넣기').every((b:any)=>b.props.disabled)).toBe(true);
  await renderer.act(async()=>release({normal:Array.from({length:29},(_,i)=>card('n'+i,{slot:'today'})),shorts:[],run:null}));
  expect(moveToToday).toHaveBeenCalledTimes(1);
  expect(moveToToday).toHaveBeenCalledWith('u',null,mockDayKey);
 });
 test('넣다가 실패하면 알려 준다',async()=>{
  (loadReview as jest.Mock).mockResolvedValue([card('u')]);
  (loadToday as jest.Mock).mockResolvedValue({normal:[],shorts:[],run:null});
  (moveToToday as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  await render();
  await renderer.act(async()=>button('오늘에 넣기')[0].props.onPress());
  expect(tree.root.findAll((n:any)=>n.type==='Notice'&&n.props.tone==='error')).toHaveLength(1);
  expect(texts()).toContain('offline');
 });
});
