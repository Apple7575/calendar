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
import {SpeakingHomeScreen} from '../features/routine/SpeakingHomeScreen';
const renderer=require('react-test-renderer');

const DAY=routineDay();
const mockStore:{data:any}={data:null};
const mockArchive:{a:any;broken:boolean;saveFailed:boolean;listeners:Set<()=>void>}={a:null,broken:false,saveFailed:false,listeners:new Set()};
const mockNav={navigate:jest.fn(),goBack:jest.fn()};
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:(cb:any)=>require('react').useEffect(cb,[cb]),useNavigation:()=>mockNav}));
jest.mock('@react-navigation/bottom-tabs',()=>({BottomTabBarHeightContext:require('react').createContext(0)}));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>require('../theme/themes').getTheme('routine')}));
jest.mock('expo-blur',()=>{const {View}=require('react-native');return {BlurView:()=><View/>}});
jest.mock('expo-linear-gradient',()=>{const {View}=require('react-native');return {LinearGradient:({children}:any)=><View>{children}</View>}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../features/routine/ExperienceModal',()=>{const {View}=require('react-native');return {ExperienceModal:({children,visible}:any)=>visible===false?null:<View>{children}</View>}});
jest.mock('../features/routine/experience',()=>{const {Text}=require('react-native');return {MenuRow:({title,subtitle,onPress}:any)=><Text testID={title} onPress={onPress}>{title+' '+(subtitle??'')}</Text>}});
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
const has=(id:string)=>root.root.findAll((n:any)=>n.props.testID===id||n.props.accessibilityLabel===id).length>0;
async function press(id:string){const b=root.root.findAll((n:any)=>(n.props.testID===id||n.props.accessibilityLabel===id)&&(n.props.onTouchEnd||n.props.onPress))[0];expect(b).toBeDefined();await renderer.act(async()=>{(b.props.onTouchEnd??b.props.onPress)()});await flush();}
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
  await press('기록 메뉴');await press('말하기 설정');
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingSettings');
 });
 it('filters to the marked questions and groups by topic, and answers a due one from its card',async()=>{
  put(att('a1','오래된 표시 질문','2026-10-01T01:00:00.000Z'),att('c1','최근 질문','2026-11-14T01:00:00.000Z'));
  mockArchive.a=setMarked(mockArchive.a,questionKey(T,'오래된 표시 질문'),true,addDays(DAY,-5));
  await mount(<SpeakingHistoryScreen navigation={mockNav as any} route={route('SpeakingHistory')}/>);
  expect(text()).toContain('전체 2');expect(text()).toContain('다시 연습 1');
  await press('다시 연습 1');
  expect(ids('question-row:')).toEqual(['question-row:'+questionKey(T,'오래된 표시 질문')]);
  await press('주제별');
  expect(ids('question-row:')).toHaveLength(2);
  await press('오래된 표시 질문 답하기');
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingSession',{topicId:T,question:'오래된 표시 질문'});
 });
});

describe('질문 상세',()=>{
 const Q='협업 경험을 말해 주세요',KEY=questionKey(T,Q);
 it('an unfinished answer without AI feedback offers 이어서 마치기 instead of only blocking (11/19 #F69QP)',async()=>{
  put(att('q1',Q,'2026-11-01T01:00:00.000Z'));
  mockStore.data=saveSpeakingAnswer(mockStore.data,{id:'open1',topicId:T,topicTitle:'면접',question:Q,answer:'답',seconds:3});
  await mount(<SpeakingQuestionScreen navigation={mockNav as any} route={route('SpeakingQuestion',{key:KEY})}/>);
  expect(text()).toContain('AI 답변을 받지 못했어요');
  await press('이어서 마치기');
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingSession',{recordId:'open1'});
 });
 it('shows the score chart only once two attempts have scores',async()=>{
  put(att('q1',Q,'2026-11-01T01:00:00.000Z',{scores:{content:2,structure:3,delivery:3}}),att('q2',Q,'2026-11-05T01:00:00.000Z'));
  await mount(<SpeakingQuestionScreen navigation={mockNav as any} route={route('SpeakingQuestion',{key:KEY})}/>);
  expect(has('score-chart')).toBe(false);
  // newest first, like the radio episode list
  expect(ids('attempt-row:')).toEqual(['attempt-row:q2','attempt-row:q1']);
  await renderer.act(async()=>{put({id:'q2',scores:{content:4,structure:4,delivery:3}});mockArchive.listeners.forEach(l=>l())});
  expect(has('score-chart')).toBe(true);
 });
 it('compares the first and latest answers and marks the new sentences',async()=>{
  put(att('q1',Q,'2026-11-01T01:00:00.000Z',{answer:'저는 일정을 맞췄어요.'}),att('q2',Q,'2026-11-03T01:00:00.000Z',{answer:'중간 답이에요.'}),att('q3',Q,'2026-11-09T01:00:00.000Z',{answer:'저는 일정을 맞췄어요. 매주 회의를 열었어요.'}));
  await mount(<SpeakingQuestionScreen navigation={mockNav as any} route={route('SpeakingQuestion',{key:KEY})}/>);
  // 1회차와 최근 나란히는 늘 펼쳐 둔다(11/15)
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

describe('공부 탭 말하기 줄',()=>{
 it('moves the old records into the archive once the routine data is ready, and opens the speaking page',async()=>{
  const data=saveSpeakingAnswer(mockStore.data,{id:'old1',topicId:T,topicTitle:'면접',question:'옛 질문',answer:'옛 답변 내용입니다 길게 말했어요',seconds:30});
  mockStore.data=data;
  await mount(<SpeakingHome/>);
  expect(ensureSpeakingArchiveMigrated).toHaveBeenCalledTimes(1);
  expect((ensureSpeakingArchiveMigrated as jest.Mock).mock.calls[0][0].map((r:any)=>r.id)).toEqual(['old1']);
  expect(text()).toContain('마치지 않은 말하기가 있어요');
  await press('말하기');
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingHome');
 });
});

describe('말하기 첫 화면',()=>{
 const home=async()=>mount(<SpeakingHomeScreen navigation={mockNav as any} route={route('SpeakingHome')}/>);
 it('moves the old records into the archive once the routine data is ready',async()=>{
  mockStore.data=saveSpeakingAnswer(mockStore.data,{id:'old1',topicId:T,topicTitle:'면접',question:'옛 질문',answer:'옛 답변 내용입니다 길게 말했어요',seconds:30});
  await home();
  expect(ensureSpeakingArchiveMigrated).toHaveBeenCalledTimes(1);
 });
 it('puts the due question on the continue card, links to the history with the count, and shows the consent first',async()=>{
  put(att('h1','다시 볼 질문','2026-11-01T01:00:00.000Z',{scores:{content:3,structure:3,delivery:3}}),att('h2','다시 볼 질문','2026-11-05T01:00:00.000Z',{scores:{content:4,structure:3,delivery:4}}));
  mockArchive.a=setMarked(mockArchive.a,questionKey(T,'다시 볼 질문'),true,addDays(DAY,-4));
  await home();
  expect(text()).toContain('오늘 다시 답할 질문 1개');
  expect(text()).toContain('2회 · 내용 3→4 · 구조 3 · 전달력 3→4');
  await press('다시 답할 질문 답하기');
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingSession',{topicId:T,question:'다시 볼 질문'});
  await press('내 질문 기록 · 오늘 다시 답할 질문 1개');
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingHistory');
  await press('recent-row:'+questionKey(T,'다시 볼 질문'));
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingQuestion',{key:questionKey(T,'다시 볼 질문')});
  await renderer.act(async()=>root.unmount());
  mockStore.data={...mockStore.data,speakingConsentAt:undefined};
  await home();
  expect(text()).toContain('음성은 서버나 OpenAI로 보내지 않고 이 폰에 저장해요(아이폰 백업에는 포함될 수 있어요). 글자로 바뀐 내용만 서버를 거쳐 OpenAI로 보내 답변을 받아요.');
  expect(has('임원 면접')).toBe(false);
  await press('확인했어요');
  expect(mockStore.data.speakingConsentAt).toBeTruthy();
 });
 it('opens a topic from its cover tile, and holds the tiles while the focus timer runs',async()=>{
  await home();
  expect(has('임원 면접 표지')).toBe(true);
  await press('임원 면접');
  // 11/16: 표지는 바로 질문으로 가지 않고 주제 페이지를 연다.
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingTopic',{topicId:T});
  expect(mockNav.navigate).not.toHaveBeenCalledWith('SpeakingSession',{topicId:T});
  await renderer.act(async()=>root.unmount());
  mockStore.data={...mockStore.data,bookTimer:{phase:'focus'}};mockNav.navigate.mockClear();
  await home();
  expect(text()).toContain('공부 타이머가 진행 중이에요');
  const tile=root.root.findAll((n:any)=>n.props.accessibilityLabel==='임원 면접'&&'onPress' in n.props)[0];
  expect(tile.props.onPress).toBeUndefined();
 });
 it('an unfinished answer comes first on the continue card',async()=>{
  mockStore.data=saveSpeakingAnswer(mockStore.data,{id:'open1',topicId:T,topicTitle:'면접',question:'마치지 않은 질문',answer:'답',seconds:3});
  await home();
  expect(text()).toContain('마치지 않은 질문');
  await press('이어서 마치기');
  expect(mockNav.navigate).toHaveBeenCalledWith('SpeakingSession',{recordId:'open1'});
 });
 it('[+] offers typing a question or making them from a link; the menu holds settings, packs and the GPT import',async()=>{
  await home();
  expect(text()).not.toContain('질문 직접 입력');
  await press('내 질문 만들기');
  expect(text()).toContain('링크로 질문 만들기');
  await press('질문 직접 입력');
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingCustomQuestion');
  await press('내 질문 만들기');await press('링크로 질문 만들기');
  expect(mockNav.navigate).toHaveBeenLastCalledWith('SpeakingLinkQuestions');
  for(const [label,routeName] of [['말하기 설정','SpeakingSettings'],['내 질문 묶음 관리','SpeakingPack'],['GPT에서 대화했어요','SpeakingImport']]){
   await press('말하기 메뉴');await press(label);
   expect(mockNav.navigate).toHaveBeenLastCalledWith(routeName);
  }
  await press('뒤로');
  expect(mockNav.goBack).toHaveBeenCalled();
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

describe('11/16 요미가나·짜임 칩·가이드 모범답안',()=>{
 it('말하기 설정: 짜임 칩 보이기와 요미가나 단계가 질문 읽어 주기 옆에 있고 저장된다',async()=>{
  await mount(<SpeakingSettingsScreen navigation={mockNav as any} route={route('SpeakingSettings')}/>);
  const sw=root.root.findAll((n:any)=>n.props.testID==='짜임 칩 보이기'&&n.props.onValueChange)[0];
  expect(sw.props.value).toBe(true);
  await renderer.act(async()=>{sw.props.onValueChange(false)});await flush();
  expect(mockArchive.a.settings.structureChips).toBe(false);
  const hard=root.root.findAll((n:any)=>n.props.accessibilityLabel==='요미가나 어려운 한자만'&&n.props.accessibilityState)[0];
  expect(hard.props.accessibilityState.checked).toBe(true);
  await press('요미가나 모든 한자');
  expect(mockArchive.a.settings.furigana).toBe('all');
  await press('요미가나 어려운 한자만');
  expect(mockArchive.a.settings.furigana).toBeUndefined();
 });
 it('질문 상세: 가이드 모범답안은 칸 이름을 달고, 삶과 생각은 "예시 답", 옛 모범답안은 글 하나',async()=>{
  const {setModelAnswer}=require('../lib/speakingArchive');
  put({...att('l1','행복이란?','2026-11-10T01:00:00.000Z'),topicId:'life',topicTitle:'삶과 생각'},att('e1','옛 질문','2026-11-10T01:00:00.000Z'));
  const lk=questionKey('life','행복이란?'),ek=questionKey(T,'옛 질문');
  mockArchive.a=setModelAnswer(mockArchive.a,lk,'내 생각입니다.\n\n이유입니다.',undefined,{guideKey:'life',parts:[{label:'내 생각 한 문장',text:'내 생각입니다.'},{label:'이유',text:'이유입니다.'}]});
  mockArchive.a=setModelAnswer(mockArchive.a,ek,'옛 모범답안 글');
  await mount(<SpeakingQuestionScreen navigation={mockNav as any} route={route('SpeakingQuestion',{key:lk})}/>);
  expect(text()).toContain('예시 답');expect(text()).toContain('내 생각 한 문장');
  expect(root.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='model-part').length).toBe(2);
  await renderer.act(async()=>root.unmount());
  await mount(<SpeakingQuestionScreen navigation={mockNav as any} route={route('SpeakingQuestion',{key:ek})}/>);
  expect(text()).toContain('모범답안');expect(text()).toContain('옛 모범답안 글');
  expect(root.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='model-part').length).toBe(0);
 });
});

describe('11/19 #SN4L5 지난 기록에서 모범답안·고친 답 보기',()=>{
 const fb={good:'결론이 분명해요',missed:'숫자가 없어요',followUp:'그때 무엇을 배웠나요?'};
 const check=['결론 한 문장','경험 하나: 상황·과제','내가 한 일','결과(숫자)','배운 점 · 직무 연결'].map((label,i)=>({label,state:i===3?'no':'yes'}));
 it('회차 하나: 고친 버전, 짜임 체크, 면접관이라면, 이 질문의 모범답안(칸 이름 문단)까지 보여 준다',async()=>{
  const {setModelAnswer}=require('../lib/speakingArchive');
  put(att('m1','지원 동기는?','2026-11-10T01:00:00.000Z',{feedback:fb,improved:'고친 답 글입니다.',structureCheck:check,interviewerAsk:'숫자로 말해 줄 수 있나요?',guideKey:'exec'}));
  const k=questionKey(T,'지원 동기는?');
  mockArchive.a=setModelAnswer(mockArchive.a,k,'결론입니다.\n\n경험입니다.',undefined,{guideKey:'exec',parts:[{label:'결론 한 문장',text:'결론입니다.'},{label:'경험 하나: 상황·과제',text:'경험입니다.'},{label:'내가 한 일',text:'한 일.'},{label:'결과(숫자)',text:'결과.'},{label:'배운 점 · 직무 연결',text:'배운 점.'}]});
  await mount(<SpeakingAttemptScreen navigation={mockNav as any} route={route('SpeakingAttempt',{id:'m1'})}/>);
  expect(has('archive-improved')).toBe(true);expect(text()).toContain('고친 답 글입니다.');
  expect(has('archive-structure-check')).toBe(true);expect(has('결과(숫자) 없음')).toBe(true);
  expect(has('archive-interviewer-ask')).toBe(true);expect(text()).toContain('면접관이라면');
  expect(has('archive-model')).toBe(true);expect(text()).toContain('결론입니다.');
  expect(root.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='model-part').length).toBe(5);
 });
 it('링크 질문 회차: 원문과 다르게 기억한 것(factCheck)이 보관함에 남고 회차 화면에 보인다',async()=>{
  put(att('f1','파티션은?','2026-11-10T01:00:00.000Z',{feedback:fb,factCheck:['A라고 하셨는데, 원문에서는 B라고 해요.',5]}));
  expect(mockArchive.a.attempts[0].factCheck).toEqual(['A라고 하셨는데, 원문에서는 B라고 해요.',5]); // upsert는 그대로 두고
  const {parseArchive}=require('../lib/speakingArchive');
  const back=parseArchive(JSON.stringify(mockArchive.a));
  expect(back.archive.attempts[0].factCheck).toEqual(['A라고 하셨는데, 원문에서는 B라고 해요.']); // 읽을 때 깨끗한 항목만
  mockArchive.a=back.archive;
  await mount(<SpeakingAttemptScreen navigation={mockNav as any} route={route('SpeakingAttempt',{id:'f1'})}/>);
  expect(has('archive-fact-check')).toBe(true);expect(text()).toContain('원문과 다르게 기억한 것');
 });
 it('옛 회차(코치 칸이 없는 기록)는 있는 것만: 빈 칸이 생기지 않는다',async()=>{
  put(att('o1','옛 질문','2026-10-10T01:00:00.000Z'));
  await mount(<SpeakingAttemptScreen navigation={mockNav as any} route={route('SpeakingAttempt',{id:'o1'})}/>);
  for(const id of ['archive-improved','archive-structure-check','archive-interviewer-ask','archive-model','archive-fact-check'])expect(has(id)).toBe(false);
  expect(text()).toContain('답 o1');
 });
 it('질문 하나: 고친 버전이 있는 가장 최근 회차의 고친 답을 모범답안과 함께 보여 준다',async()=>{
  put(att('p1','강점은?','2026-11-01T01:00:00.000Z',{feedback:fb,improved:'1회차 고친 답'}),att('p2','강점은?','2026-11-05T01:00:00.000Z',{feedback:fb,improved:'2회차 고친 답'}),att('p3','강점은?','2026-11-09T01:00:00.000Z'));
  await mount(<SpeakingQuestionScreen navigation={mockNav as any} route={route('SpeakingQuestion',{key:questionKey(T,'강점은?')})}/>);
  expect(text()).toContain('고친 버전 · 2회차');expect(text()).toContain('2회차 고친 답');expect(text()).not.toContain('1회차 고친 답');
 });
});
