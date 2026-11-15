import React from 'react';
import {emptyData,routineDay} from '../lib/routineModel';
import {emptyArchive,questionKey,setMarked,upsertAttempt} from '../lib/speakingArchive';
import {saveSpeakingAnswer} from '../lib/speaking';
import {deleteAudio,ensureSpeakingArchiveMigrated,storageUsage} from '../lib/speakingArchiveStore';
import {SpeakingHistoryScreen} from '../features/routine/SpeakingHistoryScreen';
import {SpeakingQuestionScreen} from '../features/routine/SpeakingQuestionScreen';
import {SpeakingAttemptScreen} from '../features/routine/SpeakingAttemptScreen';
import {SpeakingSettingsScreen} from '../features/routine/SpeakingSettingsScreen';
import {SpeakingHome} from '../features/routine/SpeakingHome';
const renderer=require('react-test-renderer');

const DAY=routineDay();
const mockStore:{data:any}={data:null};
const mockArchive:{a:any;broken:boolean;saveFailed:boolean;listeners:Set<()=>void>}={a:null,broken:false,saveFailed:false,listeners:new Set()};
const mockNav={navigate:jest.fn(),goBack:jest.fn()};
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:(cb:any)=>require('react').useEffect(cb,[cb]),useNavigation:()=>mockNav}));
jest.mock('@react-navigation/bottom-tabs',()=>({BottomTabBarHeightContext:require('react').createContext(0)}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>require('../theme/themes').getTheme('routine')}));
jest.mock('../features/routine/InfoTip',()=>({InfoTip:()=>null}));
jest.mock('../features/routine/SpeakingAudioButton',()=>({SpeakingAudioButton:()=>null}));
jest.mock('../features/routine/SpeakingScoreChart',()=>{const {View}=require('react-native');return {SpeakingScoreChart:()=><View testID="score-chart"/>}});
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:mockStore.data,dayKey:require('../lib/routineModel').routineDay(),ready:true,update:async(fn:any)=>{mockStore.data=fn(mockStore.data)}})}));
jest.mock('../lib/speakingArchiveStore',()=>{const React=require('react');const up=async(fn:any)=>{mockArchive.a=fn(mockArchive.a);mockArchive.listeners.forEach(l=>l());return mockArchive.a};return {
 loadArchive:async()=>mockArchive.a,updateArchive:up,
 updateArchiveWith:async(recs:any,fn:any)=>up((a:any)=>fn(jest.requireActual('../lib/speakingArchive').addMissingRecords(a,recs))),
 useSpeakingArchive:()=>{const [,set]=React.useState(0);React.useEffect(()=>{const l=()=>set((n:number)=>n+1);mockArchive.listeners.add(l);return ()=>{mockArchive.listeners.delete(l)}},[]);return {archive:mockArchive.a,ready:true,update:up}},
 archiveBroken:()=>mockArchive.broken,archiveSaveFailed:()=>mockArchive.saveFailed,
 ensureSpeakingArchiveMigrated:jest.fn(async()=>{}),
 deleteAudio:jest.fn(async(id:string)=>{await up((a:any)=>({...a,attempts:a.attempts.map((t:any)=>t.id===id?(({audio,...r}:any)=>r)(t):t)}))}),
 storageUsage:jest.fn(async()=>({textBytes:1000,audioBytes:3*1024*1024,audioCount:2,freeBytes:null})),
 exportArchive:jest.fn(async()=>{}),markExported:jest.fn(async()=>{}),
};});
jest.mock('../features/routine/ui',()=>{
 const React=require('react'),{Text,View}=require('react-native');return {
 Page:({children,right,footer,title}:any)=><View><Text>{title}</Text>{right}{children}{footer}</View>,CardView:({children}:any)=><View>{children}</View>,Copy:({children}:any)=><Text>{children}</Text>,
 Notice:({children,actionLabel,onAction}:any)=><View testID="notice"><Text>{children}</Text>{actionLabel?<View testID={actionLabel} onTouchEnd={onAction}><Text>{actionLabel}</Text></View>:null}</View>,
 LoadingState:({label}:any)=><Text>{label}</Text>,Icon:()=>null,Progress:()=>null,CharacterPeek:()=>null,
 Action:({label,onPress,disabled,accessibilityLabel}:any)=><View testID={accessibilityLabel??label} onTouchEnd={disabled?undefined:onPress}><Text>{label}</Text></View>,
 Link:({label,onPress,disabled}:any)=><View testID={label} onTouchEnd={disabled?undefined:onPress}><Text>{label}</Text></View>,
};});

const addDays=(day:string,n:number)=>{const [y,m,d]=day.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10)};
const T='executive-interview';
const att=(id:string,question:string,at:string,extra:object={})=>({id,at,day:at.slice(0,10),topicId:T,topicTitle:'면접',question,answer:'답 '+id,answerChars:100,seconds:60,...extra});
const put=(...xs:any[])=>{let a=mockArchive.a;for(const x of xs)a=upsertAttempt(a,x);mockArchive.a=a;};

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{mockStore.data={...emptyData(),speakingConsentAt:'2026-11-01T00:00:00.000Z'};mockArchive.a=emptyArchive();mockArchive.broken=false;mockArchive.saveFailed=false;jest.clearAllMocks();(storageUsage as jest.Mock).mockResolvedValue({textBytes:1000,audioBytes:3*1024*1024,audioCount:2,freeBytes:null});});
let root:any;
afterEach(async()=>{if(root)await renderer.act(async()=>root.unmount());root=undefined});
const flush=async()=>{for(let i=0;i<10;i++)await renderer.act(async()=>{await new Promise(r=>setTimeout(r,0))})};
async function mount(el:any){await renderer.act(async()=>{root=renderer.create(el)});await flush();}
const route=(name:string,params?:any)=>({key:name,name,params}) as any;
const uniq=(xs:string[])=>[...new Set(xs)];
const ids=(prefix:string)=>uniq(root.root.findAll((n:any)=>typeof n.props.testID==='string'&&n.props.testID.startsWith(prefix)).map((n:any)=>n.props.testID));
const has=(id:string)=>root.root.findAll((n:any)=>n.props.testID===id).length>0;
async function press(id:string){const b=root.root.findAll((n:any)=>n.props.testID===id&&(n.props.onTouchEnd||n.props.onPress))[0];expect(b).toBeDefined();await renderer.act(async()=>{(b.props.onTouchEnd??b.props.onPress)()});await flush();}
const text=()=>JSON.stringify(root.toJSON());

describe('내 질문 기록',()=>{
 it('lists questions due today first, then marked ones, then the rest by latest',async()=>{
  put(att('a1','오래된 표시 질문','2026-10-01T01:00:00.000Z'),att('b1','표시만 한 질문','2026-11-10T01:00:00.000Z'),att('c1','최근 질문','2026-11-14T01:00:00.000Z'),att('d1','더 오래된 질문','2026-10-20T01:00:00.000Z'));
  const ka=questionKey(T,'오래된 표시 질문'),kb=questionKey(T,'표시만 한 질문');
  mockArchive.a=setMarked(setMarked(mockArchive.a,ka,true,addDays(DAY,-5)),kb,true,DAY);
  await mount(<SpeakingHistoryScreen navigation={mockNav as any} route={route('SpeakingHistory')}/>);
  expect(ids('question-row:')).toEqual([ka,kb,questionKey(T,'최근 질문'),questionKey(T,'더 오래된 질문')].map(k=>'question-row:'+k));
  expect(text()).toContain('오늘 다시 답해 볼 질문');
  await press('question-row:'+kb);
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingQuestion',{key:kb});
  await press('말하기 설정');
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingSettings');
 });
});

describe('질문 상세',()=>{
 const Q='협업 경험을 말해 주세요',KEY=questionKey(T,Q);
 it('shows the score chart only once two attempts have scores',async()=>{
  put(att('q1',Q,'2026-11-01T01:00:00.000Z',{scores:{content:2,structure:3,delivery:3}}),att('q2',Q,'2026-11-05T01:00:00.000Z'));
  await mount(<SpeakingQuestionScreen navigation={mockNav as any} route={route('SpeakingQuestion',{key:KEY})}/>);
  expect(has('score-chart')).toBe(false);
  expect(ids('attempt-row:')).toEqual(['attempt-row:q1','attempt-row:q2']);
  await renderer.act(async()=>{put({id:'q2',scores:{content:4,structure:4,delivery:3}});mockArchive.listeners.forEach(l=>l())});
  expect(has('score-chart')).toBe(true);
 });
 it('compares the first and latest answers and marks the new sentences',async()=>{
  put(att('q1',Q,'2026-11-01T01:00:00.000Z',{answer:'저는 일정을 맞췄어요.'}),att('q2',Q,'2026-11-03T01:00:00.000Z',{answer:'중간 답이에요.'}),att('q3',Q,'2026-11-09T01:00:00.000Z',{answer:'저는 일정을 맞췄어요. 매주 회의를 열었어요.'}));
  await mount(<SpeakingQuestionScreen navigation={mockNav as any} route={route('SpeakingQuestion',{key:KEY})}/>);
  expect(has('speaking-compare')).toBe(false);
  await press('1회차와 최근 회차 나란히 보기');
  expect(has('speaking-compare')).toBe(true);
  const fresh=uniq(root.root.findAll((n:any)=>n.props.testID==='new-sentence').map((n:any)=>String(n.props.children).trim()));
  expect(fresh).toEqual(['매주 회의를 열었어요']);
  expect(text()).toContain('3회차 · 2026-11-09');
 });
 it('answers again with the same question and toggles the mark',async()=>{
  put(att('q1',Q,'2026-11-01T01:00:00.000Z'));
  await mount(<SpeakingQuestionScreen navigation={mockNav as any} route={route('SpeakingQuestion',{key:KEY})}/>);
  await press('다시 답하기');
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingSession',{topicId:T,question:Q});
  await press('다시 연습할래요');
  expect(mockArchive.a.questions[KEY].marked).toBe(true);
  await press('다시 연습 표시 풀기');
  expect(mockArchive.a.questions[KEY].marked).toBeUndefined();
 });
});

describe('회차 상세',()=>{
 it('keeps the size behind "…" and deletes the recording only after the second tap',async()=>{
  put(att('r1','질문','2026-11-02T01:00:00.000Z',{audio:[{file:'녹음/2026-11-02/r1-1.wav',bytes:2*1024*1024}],feedback:{good:'좋아요',missed:'숫자',followUp:'왜요?'},improved:'고친 답'}));
  await mount(<SpeakingAttemptScreen navigation={mockNav as any} route={route('SpeakingAttempt',{id:'r1'})}/>);
  expect(text()).not.toContain('MB');
  expect(text()).toContain('고친 답');
  await press('녹음 정보');
  expect(text()).toContain('2.0 MB');
  await press('이 녹음 지우기');
  expect(deleteAudio).not.toHaveBeenCalled();
  await press('취소');
  await press('이 녹음 지우기');
  await press('정말 지우기');
  expect(deleteAudio).toHaveBeenCalledWith('r1');
  expect(mockArchive.a.attempts[0].answer).toBe('답 r1'); // the text stays
 });
});

describe('말하기 설정',()=>{
 it('saves the record switch',async()=>{
  await mount(<SpeakingSettingsScreen navigation={mockNav as any} route={route('SpeakingSettings')}/>);
  const sw=root.root.findAll((n:any)=>n.props.testID==='녹음 저장'&&n.props.onValueChange)[0];
  await renderer.act(async()=>{sw.props.onValueChange(false)});await flush();
  expect(mockArchive.a.settings.record).toBe(false);
 });
 it('lists recordings largest first and deletes one only after confirming',async()=>{
  put(att('s1','작은 녹음','2026-11-02T01:00:00.000Z',{audio:[{file:'녹음/2026-11-02/s1-1.wav',bytes:1000}]}),att('s2','큰 녹음','2026-11-03T01:00:00.000Z',{audio:[{file:'녹음/2026-11-03/s2-1.wav',bytes:900000},{file:'녹음/2026-11-03/s2-2.wav',bytes:900000}]}));
  await mount(<SpeakingSettingsScreen navigation={mockNav as any} route={route('SpeakingSettings')}/>);
  const t=text();expect(t.indexOf('큰 녹음')).toBeLessThan(t.indexOf('작은 녹음'));
  expect(t).toContain('루틴 친구들');expect(t).toContain('3.0 MB (2개)');
  const del=root.root.findAll((n:any)=>n.props.testID==='지우기'&&n.props.onTouchEnd);
  await renderer.act(async()=>{del[0].props.onTouchEnd()});await flush();
  expect(deleteAudio).not.toHaveBeenCalled();
  await press('정말 지우기:s2');
  expect(deleteAudio).toHaveBeenCalledWith('s2');
  expect(storageUsage).toHaveBeenCalledTimes(2);
 });
});

describe('말하기 홈',()=>{
 const home=async()=>mount(<SpeakingHome/>);
 it('moves the old records into the archive once the routine data is ready',async()=>{
  const data=saveSpeakingAnswer(mockStore.data,{id:'old1',topicId:T,topicTitle:'면접',question:'옛 질문',answer:'옛 답변 내용입니다 길게 말했어요',seconds:30});
  mockStore.data=data;
  await home();
  expect(ensureSpeakingArchiveMigrated).toHaveBeenCalledTimes(1);
  expect((ensureSpeakingArchiveMigrated as jest.Mock).mock.calls[0][0].map((r:any)=>r.id)).toEqual(['old1']);
 });
 it('links to the history with today’s due count, and shows the new consent text',async()=>{
  put(att('h1','다시 볼 질문','2026-11-01T01:00:00.000Z'));
  mockArchive.a=setMarked(mockArchive.a,questionKey(T,'다시 볼 질문'),true,addDays(DAY,-4));
  await home();
  await press('내 질문 기록 · 오늘 다시 답할 질문 1개');
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingHistory');
  await renderer.act(async()=>root.unmount());
  mockStore.data={...mockStore.data,speakingConsentAt:undefined};
  await home();
  expect(text()).toContain('음성은 서버나 OpenAI로 보내지 않고 이 폰에 저장해요(아이폰 백업에는 포함될 수 있어요). 글자로 바뀐 내용만 서버를 거쳐 OpenAI로 보내 답변을 받아요.');
 });
 it('asks to move to an SSD when recordings pass 2GB, and notes an old export',async()=>{
  (storageUsage as jest.Mock).mockResolvedValue({textBytes:1000,audioBytes:3*1024**3,audioCount:9,freeBytes:null});
  mockArchive.a={...mockArchive.a,lastExportAt:new Date(Date.now()-40*86400000).toISOString()};
  await home();
  expect(text()).toContain('기록이 많이 쌓였어요. SSD로 옮겨 주세요');
  expect(text()).toContain('마지막 내보내기 40일 전');
  await press('설정으로');
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingSettings');
 });
 it('says so when the archive cannot be saved',async()=>{
  (storageUsage as jest.Mock).mockResolvedValue({textBytes:0,audioBytes:0,audioCount:0,freeBytes:null});
  mockArchive.saveFailed=true;
  await home();
  expect(text()).toContain('말하기 기록을 저장하지 못하고 있어요. 설정에서 확인해 주세요.');
  expect(text()).not.toContain('SSD로 옮겨 주세요');
 });
});
