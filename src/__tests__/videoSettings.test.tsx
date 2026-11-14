import React from 'react';
const renderer=require('react-test-renderer');

jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({isDark:false,colors:new Proxy({},{get:()=>'#111111'})})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),button=({label,onPress,disabled}:any)=>R.createElement('Text',{label,onPress,disabled},label);
 return {Action:button,Link:button,Copy:({children}:any)=>R.createElement('Text',null,children),CardView:({children}:any)=>R.createElement('View',null,children),
  Notice:({children,actionLabel,onAction}:any)=>R.createElement('Notice',{actionLabel,onAction},children),LoadingState:({label}:any)=>R.createElement('Loading',{label}),
  Choice:({label,selected,onPress}:any)=>R.createElement('Choice',{label,selected,onPress},label),
  Field:({label,value,onChangeText}:any)=>R.createElement('Field',{label,value,onChangeText}),
  Icon:({name}:any)=>R.createElement('Icon',{name}),u:{between:{},row:{}}};
});
jest.mock('../lib/auth',()=>({signInWithGoogle:jest.fn(async()=>({canceled:false}))}));
jest.mock('../lib/googleTokens',()=>{
 class GoogleNotLinkedError extends Error{constructor(){super('not linked');this.name='GoogleNotLinkedError';}}
 return {GoogleNotLinkedError};
});
jest.mock('../lib/videos/videoApi',()=>({
 VIDEO_CATEGORIES:['AI / 딥러닝','프로그래밍','로봇 / 피지컬 AI','우주 / 과학','여행','경제 / 비즈니스','기타'],
 fetchSubscriptions:jest.fn(),loadChannels:jest.fn(),saveChannel:jest.fn(async()=>{}),loadInterests:jest.fn(),saveInterests:jest.fn(async()=>{}),
}));

import {VideoSettingsTab} from '../features/videos/VideoSettingsTab';
import {fetchSubscriptions,loadChannels,saveChannel,loadInterests,saveInterests} from '../lib/videos/videoApi';
import {signInWithGoogle} from '../lib/auth';
import {GoogleNotLinkedError} from '../lib/googleTokens';

const sub=(id:string)=>({channelId:id,title:`채널 ${id}`,thumb:null});
const saved=(id:string,enabled:boolean)=>({...sub(id),enabled,registeredAt:'2026-11-01'});
let tree:any;
const texts=()=>JSON.stringify(tree.toJSON());
const byLabel=(label:string)=>tree.root.findAll((n:any)=>n.props.label===label&&typeof n.props.onPress==='function')[0];
const mount=async()=>{await renderer.act(async()=>{tree=renderer.create(<VideoSettingsTab/>)});};
const emptyInterests={categories:[] as string[],likes:'',formats:'',excludes:'',extra:''};
const notice=(n:any)=>n.props.actionLabel==='다시 로그인'&&typeof n.props.onAction==='function';

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{
 jest.clearAllMocks();
 (loadInterests as jest.Mock).mockResolvedValue(emptyInterests);
 (loadChannels as jest.Mock).mockResolvedValue([]);
 (fetchSubscriptions as jest.Mock).mockResolvedValue([]);
});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null});

describe('video settings',()=>{
 test('not linked or missing scope asks for a Google sign-in, which retries',async()=>{
  (fetchSubscriptions as jest.Mock).mockRejectedValueOnce(new GoogleNotLinkedError());
  await mount();
  expect(texts()).toContain('유튜브 연결이 필요해요 — 설정 > 계정에서 Google로 다시 로그인해 주세요');
  await renderer.act(async()=>tree.unmount());
  (fetchSubscriptions as jest.Mock).mockRejectedValueOnce(new Error('구독 목록을 불러오지 못했어요 (403).'));
  await mount();
  expect(texts()).toContain('유튜브 연결이 필요해요');
  await renderer.act(async()=>tree.root.findAll(notice)[0].props.onAction());
  expect(signInWithGoogle).toHaveBeenCalledWith({selectAccount:true});
  expect(fetchSubscriptions).toHaveBeenCalledTimes(3);
 });
 test('saved channels toggle through saveChannel',async()=>{
  (loadChannels as jest.Mock).mockResolvedValue([saved('a',true)]);
  await mount();
  const sw=tree.root.find((n:any)=>n.props.accessibilityLabel==='채널 a 켜기'&&typeof n.props.onValueChange==='function');
  expect(sw.props.value).toBe(true);
  await renderer.act(async()=>sw.props.onValueChange(false));
  expect(saveChannel).toHaveBeenCalledWith({channelId:'a',title:'채널 a',thumb:null},false);
 });
 test('new subscriptions are listed and added enabled with a notice',async()=>{
  (loadChannels as jest.Mock).mockResolvedValue([saved('a',true)]);
  (fetchSubscriptions as jest.Mock).mockResolvedValue([sub('a'),sub('b'),sub('c')]);
  await mount();
  expect(texts()).toContain('새 구독 채널 2개');
  expect(texts()).not.toContain('채널 b');
  await renderer.act(async()=>byLabel('새 구독 채널 2개').props.onPress());
  expect(texts()).toContain('채널 b');
  const add=tree.root.findAll((n:any)=>n.props.label==='추가'&&typeof n.props.onPress==='function')[0];
  await renderer.act(async()=>add.props.onPress());
  expect(saveChannel).toHaveBeenCalledWith(sub('b'),true);
  expect(texts()).toContain('추가한 뒤 올라온 영상부터 모아요');
 });
 test('a quick double tap on 추가 saves the channel once and lists it once',async()=>{
  (fetchSubscriptions as jest.Mock).mockResolvedValue([sub('b')]);
  let release:()=>void=()=>{};
  (saveChannel as jest.Mock).mockImplementationOnce(()=>new Promise<void>(r=>{release=r;}));
  await mount();
  await renderer.act(async()=>byLabel('새 구독 채널 1개').props.onPress());
  const add=()=>tree.root.findAll((n:any)=>n.props.label==='추가'&&typeof n.props.onPress==='function')[0];
  await renderer.act(async()=>{add().props.onPress();add().props.onPress();});
  expect(saveChannel).toHaveBeenCalledTimes(1);
  expect(add().props.disabled).toBe(true);
  await renderer.act(async()=>release());
  expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='채널 b 켜기'&&typeof n.props.onValueChange==='function')).toHaveLength(1);
 });
 test('interests: category chips, four fields and save',async()=>{
  (loadInterests as jest.Mock).mockResolvedValue({...emptyInterests,categories:['여행'],likes:'로봇'});
  await mount();
  expect(tree.root.findAllByType('Choice')).toHaveLength(7);
  expect(tree.root.findByProps({label:'여행'}).props.selected).toBe(true);
  await renderer.act(async()=>tree.root.findByProps({label:'프로그래밍'}).props.onPress());
  for(const l of ['좋아하는 주제','선호 형식','빼고 싶은 것','기타 조건'])expect(tree.root.findAllByType('Field').some((f:any)=>f.props.label===l)).toBe(true);
  const likes=tree.root.findAllByType('Field').find((f:any)=>f.props.label==='좋아하는 주제');
  expect(likes.props.value).toBe('로봇');
  await renderer.act(async()=>likes.props.onChangeText('우주'));
  expect(texts()).toContain('AI는 여기 적은 관심사만 기준으로 써요. 시청 기록으로 바꾸지 않아요.');
  await renderer.act(async()=>byLabel('저장').props.onPress());
  expect(saveInterests).toHaveBeenCalledWith({categories:['여행','프로그래밍'],likes:'우주',formats:'',excludes:'',extra:''});
 });
});
