// 11/16 주제 페이지(시안 1·2·7번): 표지 → 주제 페이지 → 질문. 큰 알약이 할 일, 질문 범위 저장, 내 프로젝트 메모 먼저, 답한 질문 목록.
import React from 'react';
import {emptyData,routineDay} from '../lib/routineModel';
import {emptyArchive,questionKey,setMarked,upsertAttempt} from '../lib/speakingArchive';
import {saveSpeakingAnswer} from '../lib/speaking';
import {scopeRequest,topicProjects,topicScopeSetting} from '../lib/speakingSettings';
import {SPEAKING_TOPICS,speakingTopic} from '../lib/speakingTopics';
import {SpeakingTopicScreen} from '../features/routine/SpeakingTopicScreen';
import {filterRows,rowMeta,topicPillTarget,topicRows,unansweredQuestions} from '../features/routine/speaking/speakingTopicModel';
import {toggleScopeChip} from '../features/routine/speaking/SpeakingGuideParts';
const renderer=require('react-test-renderer');

const DAY=routineDay();
const mockStore:{data:any}={data:null};
const mockArchive:{a:any;listeners:Set<()=>void>}={a:null,listeners:new Set()};
const mockNav={navigate:jest.fn(),goBack:jest.fn()};
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:(cb:any)=>require('react').useEffect(cb,[cb]),useNavigation:()=>mockNav}));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>require('../theme/themes').getTheme('dark')}));
jest.mock('expo-blur',()=>{const {View}=require('react-native');return {BlurView:()=><View/>}});
jest.mock('expo-linear-gradient',()=>{const {View}=require('react-native');return {LinearGradient:({children}:any)=><View>{children}</View>}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../features/routine/ExperienceModal',()=>{const {View}=require('react-native');return {ExperienceModal:({children,visible}:any)=>visible===false?null:<View>{children}</View>}});
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:mockStore.data,dayKey:require('../lib/routineModel').routineDay(),ready:true,update:async(fn:any)=>{mockStore.data=fn(mockStore.data)}})}));
jest.mock('../lib/speakingArchiveStore',()=>{const React=require('react');const up=async(fn:any)=>{mockArchive.a=fn(mockArchive.a);mockArchive.listeners.forEach(l=>l());return mockArchive.a};return {
 loadArchive:async()=>mockArchive.a,updateArchive:up,
 useSpeakingArchive:()=>{const [,set]=React.useState(0);React.useEffect(()=>{const l=()=>set((n:number)=>n+1);mockArchive.listeners.add(l);return ()=>{mockArchive.listeners.delete(l)}},[]);return {archive:mockArchive.a,ready:true,update:up}},
 archiveBroken:()=>false,archiveSaveFailed:()=>false,
};});
jest.mock('../features/routine/ui',()=>{
 const {Text,View}=require('react-native');return {
 Page:({children}:any)=><View>{children}</View>,Copy:({children}:any)=><Text>{children}</Text>,Notice:({children}:any)=><Text>{children}</Text>,Icon:()=>null,
};});

const EXEC='executive-interview',TECH='tech-interview';
const exec=speakingTopic(EXEC)!,tech=speakingTopic(TECH)!;
const att=(id:string,topicId:string,question:string,at:string,extra:object={})=>({id,at,day:at.slice(0,10),topicId,topicTitle:speakingTopic(topicId)?.title??topicId,question,answer:'답 '+id,answerChars:120,seconds:60,...extra});
const put=(...xs:any[])=>{let a=mockArchive.a;for(const x of xs)a=upsertAttempt(a,x);mockArchive.a=a;};
const addDays=(day:string,n:number)=>{const [y,m,d]=day.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10)};

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{mockStore.data={...emptyData(),speakingConsentAt:'2026-11-01T00:00:00.000Z'};mockArchive.a=emptyArchive();jest.clearAllMocks()});
let root:any;
afterEach(async()=>{if(root)await renderer.act(async()=>root.unmount());root=undefined});
const flush=async()=>{for(let i=0;i<10;i++)await renderer.act(async()=>{await new Promise(r=>setTimeout(r,0))})};
async function mount(topicId:string){await renderer.act(async()=>{root=renderer.create(<SpeakingTopicScreen navigation={mockNav as any} route={{key:'t',name:'SpeakingTopic',params:{topicId}} as any}/>)});await flush();}
const named=(id:string)=>(n:any)=>n.props.testID===id||n.props.accessibilityLabel===id;
const has=(id:string)=>root.root.findAll(named(id)).length>0;
async function press(id:string){const b=root.root.findAll((n:any)=>named(id)(n)&&typeof n.props.onPress==='function')[0];expect(b).toBeDefined();await renderer.act(async()=>{b.props.onPress({nativeEvent:{}})});await flush();}
async function type(id:string,v:string){const f=root.root.findAll((n:any)=>n.props.testID===id&&n.props.onChangeText)[0];await renderer.act(async()=>{f.props.onChangeText(v)});}
const text=()=>JSON.stringify(root.toJSON());

describe('큰 알약이 할 일 (순수 계산)',()=>{
 it('질문이 정해진 주제: 다시 답할 차례 → 아직 안 한 질문 → 다 했으면 처음부터',()=>{
  const qs=exec.questions!;
  let a=emptyArchive();
  expect(topicPillTarget({topic:exec,archive:a,today:DAY})).toEqual({kind:'question',question:qs[0],label:'다음 질문 답하기 · 안 한 질문 '+qs.length+'개'});
  a=upsertAttempt(a,att('a1',EXEC,qs[0],'2026-11-01T01:00:00.000Z'));
  expect(topicPillTarget({topic:exec,archive:a,today:DAY})).toMatchObject({kind:'question',question:qs[1],label:'다음 질문 답하기 · 안 한 질문 '+(qs.length-1)+'개'});
  a=setMarked(a,questionKey(EXEC,qs[0]),true,addDays(DAY,-5));
  expect(topicPillTarget({topic:exec,archive:a,today:DAY})).toMatchObject({kind:'question',question:qs[0]});
  let all=emptyArchive();qs.forEach((q,i)=>{all=upsertAttempt(all,att('b'+i,EXEC,q,'2026-11-0'+(i+1)+'T01:00:00.000Z'))});
  expect(topicPillTarget({topic:exec,archive:all,today:DAY})).toEqual({kind:'question',question:qs[0],label:'처음부터 다시 답하기'});
  expect(unansweredQuestions(exec,all)).toEqual([]);
 });
 it('AI 주제는 새 질문 받기, 내 프로젝트 설명은 메모가 없으면 메모부터',()=>{
  expect(topicPillTarget({topic:tech,archive:emptyArchive(),today:DAY})).toEqual({kind:'new',label:'새 질문 받기'});
  const proj=speakingTopic('my-project')!;
  expect(topicPillTarget({topic:proj,archive:emptyArchive(),today:DAY,projects:0}).kind).toBe('notes');
  expect(topicPillTarget({topic:proj,archive:emptyArchive(),today:DAY,projects:2}).kind).toBe('new');
 });
 it('답한 질문 줄: 언어별 기록도 한 주제로, 최근 순, 거르기, 머리글',()=>{
  let a=emptyArchive();
  a=upsertAttempt(a,att('d1','today-story','오늘 가장 기억에 남는 일은?','2026-11-10T01:00:00.000Z'));
  a=upsertAttempt(a,att('d2','today-story@ja-JP','今日いちばん楽しかったことは？','2026-11-12T01:00:00.000Z',{scores:{content:4,structure:3,delivery:4},feedback:{good:'g',missed:'결과를 숫자로',followUp:'f'}}));
  a=upsertAttempt(a,att('x1',TECH,'다른 주제 질문','2026-11-13T01:00:00.000Z'));
  const rows=topicRows(a,'today-story',DAY);
  expect(rows.map(r=>r.q.question)).toEqual(['今日いちばん楽しかったことは？','오늘 가장 기억에 남는 일은?']);
  expect(rows[0].coach).toBe('결과를 숫자로');
  expect(rowMeta(rows[0],'2026-11-13')).toBe('1회 · 어제 · 내용 4 구조 3');
  expect(rowMeta(rows[1],'2026-11-13')).toBe('1회 · 11/10 · 120자');
  a=setMarked(a,rows[1].q.key,true,'2026-11-10');
  const again=topicRows(a,'today-story','2026-11-20');
  expect(filterRows(again,'due').map(r=>r.q.question)).toEqual(['오늘 가장 기억에 남는 일은?']);
  expect(filterRows(again,'marked').length).toBe(1);expect(filterRows(again,'all').length).toBe(2);
 });
 it('범위 칩: 전체는 모두 끄고, 칩 순서를 지킨다',()=>{
  const all=['a','b','c'];
  expect(toggleScopeChip(all,[],'c')).toEqual(['c']);
  expect(toggleScopeChip(all,['c'],'a')).toEqual(['a','c']);
  expect(toggleScopeChip(all,['a','c'],'a')).toEqual(['c']);
  expect(toggleScopeChip(all,['a','c'],null)).toEqual([]);
 });
});

describe('주제 페이지 화면',()=>{
 it('질문이 정해진 주제: 큰 알약, 답 짜임, 답한 질문 줄과 아직 안 한 질문',async()=>{
  const qs=exec.questions!;
  put(att('a1',EXEC,qs[0],'2026-11-01T01:00:00.000Z',{scores:{content:4,structure:3,delivery:4},feedback:{good:'좋아요',missed:'회사가 얻는 것을 한 문장 넣어 보세요',followUp:'f'}}));
  await mount(EXEC);
  const label='다음 질문 답하기 · 안 한 질문 '+(qs.length-1)+'개';
  expect(text()).toContain(label);
  expect(text()).toContain('이 주제 답 짜임');
  expect(text()).toContain('결론');expect(text()).toContain('직무 연결');
  expect(has('topic-row:'+questionKey(EXEC,qs[0]))).toBe(true);
  expect(text()).toContain('코치: 회사가 얻는 것을 한 문장 넣어 보세요');
  expect(text()).toContain('아직 안 한 질문');
  expect(has('scope-card')).toBe(false);
  await press(label);
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingSession',{topicId:EXEC,question:qs[1]});
  await press('topic-row:'+questionKey(EXEC,qs[0]));
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingQuestion',{key:questionKey(EXEC,qs[0])});
  await press(qs[0]+' 다시 답하기');
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingSession',{topicId:EXEC,question:qs[0]});
  await press(qs[2]+' 답하기');
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingSession',{topicId:EXEC,question:qs[2]});
  await press('답 가이드 보기');
  expect(text()).toContain('임원 면접 답 가이드');
  expect(text()).toContain('한 일로 말해요.');expect(text()).toContain('길이 1분~1분 30초');
 });
 it('다시 답할 차례 줄은 포인트색 알약, 거르기 칩이 줄을 거른다, ⋯에서 표시를 푼다',async()=>{
  const qs=exec.questions!;
  put(att('a1',EXEC,qs[0],'2026-11-01T01:00:00.000Z'),att('a2',EXEC,qs[1],'2026-11-02T01:00:00.000Z'));
  mockArchive.a=setMarked(mockArchive.a,questionKey(EXEC,qs[0]),true,addDays(DAY,-5));
  await mount(EXEC);
  expect(text()).toContain('오늘 다시 답할 차례');
  expect(text()).toContain('다시 답할 차례 1');expect(text()).toContain('★ 1');
  await press('거르기 다시 답할 차례 1');
  expect(has('topic-row:'+questionKey(EXEC,qs[1]))).toBe(false);
  expect(has('topic-row:'+questionKey(EXEC,qs[0]))).toBe(true);
  await press(qs[0]+' 메뉴');await press('다시 연습 표시 풀기');
  expect(mockArchive.a.questions[questionKey(EXEC,qs[0])].marked).toBeUndefined();
 });
 it('AI 주제: 새 질문 받기, 답한 질문이 없으면 안내 한 줄, 범위를 고르면 주제마다 저장되고 질문 요청에 실린다',async()=>{
  await mount(TECH);
  expect(text()).toContain('새 질문 받기');
  expect(has('topic-empty')).toBe(true);
  expect(text()).not.toContain('아직 안 한 질문');
  expect(has('scope-card')).toBe(true);
  await press('네트워크');await press('데이터베이스');
  expect(topicScopeSetting(mockArchive.a,TECH).chips).toEqual(['네트워크','데이터베이스']);
  expect(text()).toContain('네트워크 · 데이터베이스');
  await press('수준 경력 3년');
  expect(topicScopeSetting(mockArchive.a,TECH).level).toBe('경력 3년');
  root.root.findAll((n:any)=>n.props.testID==='겹치지 않게'&&n.props.onValueChange)[0].props.onValueChange(false);await flush();
  expect(topicScopeSetting(mockArchive.a,TECH).avoidRepeats).toBe(false);
  await press('범위 직접 적기');
  await type('범위 직접 적기 입력','Redis 캐시');await type('범위 빼기 입력','OSI 7계층');
  await press('이 범위로 질문 받기');
  expect(topicScopeSetting(mockArchive.a,TECH)).toMatchObject({include:'Redis 캐시',exclude:'OSI 7계층',recentIncludes:['Redis 캐시']});
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingSession',{topicId:TECH});
  expect(scopeRequest(mockArchive.a,TECH)).toEqual({chips:['네트워크','데이터베이스'],level:'경력 3년',include:'Redis 캐시',exclude:'OSI 7계층'});
  await press('범위 전체');
  expect(topicScopeSetting(mockArchive.a,TECH).chips).toBeUndefined();
  await press('새 질문 받기');
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingSession',{topicId:TECH});
 });
 it('내 프로젝트 설명: 메모가 없으면 큰 알약이 메모부터 받고, 저장하면 질문으로 간다. 나중에 고칠 수 있다',async()=>{
  await mount('my-project');
  expect(has('project-notes-card')).toBe(true);
  await press('새 질문 받기');
  expect(mockNav.navigate).not.toHaveBeenCalled();
  expect(text()).toContain('내 프로젝트 메모');
  await type('프로젝트 메모 1','가게 예약 앱, React Native, 사용자 200명');
  await press('저장하고 질문 받기');
  expect(topicProjects(mockArchive.a)).toEqual(['가게 예약 앱, React Native, 사용자 200명']);
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingSession',{topicId:'my-project'});
  await press('프로젝트 메모 고치기');
  await press('＋ 프로젝트 더하기');
  await type('프로젝트 메모 2','사내 대시보드');
  await press('저장');
  expect(topicProjects(mockArchive.a)).toEqual(['가게 예약 앱, React Native, 사용자 200명','사내 대시보드']);
  mockNav.navigate.mockClear();
  await press('새 질문 받기');
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingSession',{topicId:'my-project'});
 });
 it('오늘 있었던 일: 고른 언어가 남고, 그 언어로 질문을 받는다',async()=>{
  await mount('today-story');
  await press('말할 언어 日本語');
  expect(mockArchive.a.settings.topics['today-story'].language).toBe('ja-JP');
  await press('새 질문 받기');
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingSession',{topicId:'today-story@ja-JP'});
 });
 it('마치지 않은 말하기나 공부 타이머가 있으면 알약이 눌리지 않는다',async()=>{
  mockStore.data=saveSpeakingAnswer(mockStore.data,{id:'open1',topicId:EXEC,topicTitle:'임원 면접',question:'q',answer:'답',seconds:3});
  await mount(TECH);
  expect(text()).toContain('마치지 않은 말하기가 있어요');
  const pill=root.root.findAll((n:any)=>n.props.accessibilityLabel==='새 질문 받기'&&'onPress' in n.props)[0];
  expect(pill.props.onPress).toBeUndefined();
 });
 it('#F69QP AI 답변을 못 받은 말하기가 있으면 막기만 하지 않고, 이어서 마치러 갈 수 있다',async()=>{
  mockStore.data=saveSpeakingAnswer(mockStore.data,{id:'open1',topicId:EXEC,topicTitle:'임원 면접',question:'q',answer:'답',seconds:3});
  await mount(TECH);
  expect(text()).toContain('AI 답변을 받지 못했어요');
  await press('이어서 마치기');
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingSession',{recordId:'open1'});
 });
 it('모든 기본 주제가 열린다',async()=>{
  for(const t of SPEAKING_TOPICS){
   await mount(t.id);
   expect(text()).toContain(t.title);
   await renderer.act(async()=>root.unmount());root=undefined;
  }
 });
});
