import React from 'react';
import {createEmptyCard} from 'ts-fsrs';
import {emptyData,routineDay,type RoutineData} from '../lib/routineModel';
import {finishFocusRun,saveFocusPlan,startBookTimer} from '../lib/bookStudy';
import {askNextStudy,answerNextStudy} from '../lib/studyReservation';
import {StudyHomeScreen} from '../features/routine/StudyHomeScreen';
import {FocusStart as RealFocusStart} from '../features/routine/FocusRampStart';

const renderer=require('react-test-renderer');
const mockNav={navigate:jest.fn(),replace:jest.fn(),goBack:jest.fn(),setParams:jest.fn()};
const mockRoute:{params?:{section?:'word'|'focus'|'speak'|'content'}}={};
const mockState={data:emptyData(),ready:true,error:null as string|null,fail:false};
const mockSwitches={longRadio:false};
let mockPageMounts=0,mockSpeakingMounts=0,mockUuid=0;
const mockUpdate=jest.fn(async(fn:(data:RoutineData)=>RoutineData)=>{if(mockState.fail)throw new Error('synthetic save failed');mockState.data=fn(mockState.data)});
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('react-native',()=>({View:'View',Text:'Text',Pressable:'Pressable',Platform:{OS:'ios'},useWindowDimensions:()=>({width:390,height:844,fontScale:1})}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:47,bottom:34,left:0,right:0})}));
jest.mock('../features/routine/ExperienceModal',()=>({ExperienceModal:(p:any)=>require('react').createElement('Sheet',p)}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNav,useRoute:()=>mockRoute,useIsFocused:()=>false}));
jest.mock('expo-crypto',()=>({randomUUID:()=>`synthetic-study-${++mockUuid}`}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({...mockState,dayKey:require('../lib/routineModel').routineDay(),update:mockUpdate,readSaved:()=>mockState.data})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>require('../theme/themes').getTheme('routine'),ThemeOverride:({children}:any)=>children}));
jest.mock('../lib/featureSwitches',()=>({useFeatureSwitches:()=>mockSwitches,featureSwitches:()=>mockSwitches}));
jest.mock('../features/routine/experience',()=>({SettingsButton:()=>null,MenuRow:(p:any)=>require('react').createElement('MenuRow',p),Segments:(p:any)=>require('react').createElement('Segments',p)}));
jest.mock('../features/routine/FocusStart',()=>({FocusStart:(p:any)=>require('react').createElement('FocusController',p)}));
// 11/16: 학습 탭 집중 칸은 입구 카드(FocusStudyEntry) 하나. 과목 고르기는 집중 첫 화면으로 옮겼다(focusHomeScreen.test.tsx).
jest.mock('../features/routine/focus/FocusStudyEntry',()=>({FocusStudyEntry:(p:any)=>require('react').createElement('FocusEntry',p)}));
jest.mock('../features/routine/SpeakingHome',()=>({SpeakingHome:()=>{require('react').useEffect(()=>{mockSpeakingMounts++},[]);return null}}));
jest.mock('../features/routine/ContentHome',()=>({ContentHome:()=>null}));
jest.mock('../features/routine/StreetWordSearch',()=>({StreetWordSearch:()=>null}));
jest.mock('../features/routine/CommuteRadioScreen',()=>({CommuteRadioHomeLine:()=>null}));
jest.mock('../features/routine/LongRadioScreen',()=>({LongRadioHomeLine:(p:any)=>require('react').createElement('LongRadioEntry',p)}));
jest.mock('../features/routine/DeckFinish',()=>({DeckPaceLines:()=>null}));
jest.mock('../features/routine/FeatureBoundary',()=>({FeatureBoundary:({children}:any)=>children}));
jest.mock('../features/routine/ExperienceFeedbackProvider',()=>({useExperienceFeedback:()=>({active:false,show:()=>false,dismiss:()=>{}})}));
jest.mock('../features/routine/FocusParking',()=>({ParkingStudyCard:()=>null}));
jest.mock('../features/routine/DeskPhoto',()=>({DeskPhotoMorningRow:()=>null}));
jest.mock('../features/paperRoutine/PaperRoutineCard',()=>({PaperRoutineCard:()=>null}));
jest.mock('../features/routine/MascotBubble',()=>({MascotBubble:()=>null}));
jest.mock('../lib/focusQuestions',()=>({loadFocusQuestions:async()=>{},takeFocusQuestion:()=>null}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),Box=({children}:any)=>R.createElement('Box',null,children);
 function Page({children,right}:any){R.useEffect(()=>{mockPageMounts++},[]);return R.createElement('Page',null,right,children);}
 return {Page,Copy:Box,Notice:Box,CardView:Box,Action:(p:any)=>R.createElement('Action',p),Choice:(p:any)=>R.createElement('Choice',p),Field:(p:any)=>R.createElement('Field',p),Link:(p:any)=>R.createElement('Link',p),CharacterPeek:()=>null,Icon:()=>null,Progress:()=>null,NavCard:()=>null,u:{between:{},row:{}}};
});

let tree:any;
const at=new Date(2026,10,12,10).getTime();
async function mount(node:React.ReactNode){await renderer.act(async()=>{tree=renderer.create(node)});return tree;}
async function click(node:any){expect(node.props.disabled).not.toBe(true);await renderer.act(async()=>node.props.onPress());}
async function tab(section:string){await renderer.act(async()=>tree.root.findByType('Segments').props.onChange(section));}
const subject=(name:string)=>tree.root.findAllByType('Choice').find((node:any)=>node.props.accessibilityLabel===`${name} 집중 공부 준비`);
beforeEach(()=>{
 jest.useFakeTimers();jest.setSystemTime(at);(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 mockState.data=emptyData();mockState.ready=true;mockState.error=null;mockState.fail=false;mockSwitches.longRadio=false;mockRoute.params=undefined;mockPageMounts=0;mockSpeakingMounts=0;mockUuid=0;jest.clearAllMocks();
 mockNav.setParams.mockImplementation((params:any)=>{mockRoute.params={...mockRoute.params,...params}});
});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=undefined;jest.useRealTimers();});

test('owner 11/16: the 집중 tab is an entry only: the entry card, no subject chips, nothing written',async()=>{
 mockState.data=saveFocusPlan(emptyData(),'existing-japanese','일본어','기존 계획',at);
 await mount(<StudyHomeScreen/>);await tab('focus');const before=JSON.stringify(mockState.data);
 expect(tree.root.findAllByType('FocusEntry')).toHaveLength(1);expect(subject('영어')).toBeUndefined();expect(tree.root.findAllByType('FocusController')).toHaveLength(0);
 expect(JSON.stringify(mockState.data)).toBe(before);expect(mockUpdate).not.toHaveBeenCalled();
});

test('word/focus/speak/content retain one Page, one ordered tab control and opened panel instances',async()=>{
 await mount(<StudyHomeScreen/>);
 expect(tree.root.findAllByType('Segments')).toHaveLength(1);
 expect(tree.root.findByType('Segments').props.items.map((item:any)=>item.id)).toEqual(['word','focus','speak','content','creator']); // 11/19 다섯 번째 칸 '유튜버'
 for(const section of ['focus','speak','content','word','speak','focus'])await tab(section);
 expect(mockPageMounts).toBe(1);expect(mockSpeakingMounts).toBe(1);expect(tree.root.findAllByType('FocusEntry')).toHaveLength(1);
});

test('one-shot section routes do not replay after user tab choice and focus entry still carries English',async()=>{
 mockRoute.params={section:'focus'};await mount(<StudyHomeScreen/>);
 expect(tree.root.findByType('Segments').props.value).toBe('focus');expect(mockNav.setParams).toHaveBeenCalledWith({section:undefined});
 await tab('word');await renderer.act(async()=>tree.update(<StudyHomeScreen/>));
 expect(tree.root.findByType('Segments').props.value).toBe('word');await tab('focus');
 expect(tree.root.findAllByType('FocusEntry')).toHaveLength(1);expect(mockNav.navigate).not.toHaveBeenCalled();
});

test('long radio has its own study section and mounts its entry only after selection',async()=>{
 mockSwitches.longRadio=true;
 await mount(<StudyHomeScreen/>);
 expect(tree.root.findByType('Segments').props.items).toContainEqual({id:'radio',label:'긴 라디오'});
 expect(tree.root.findAllByType('LongRadioEntry')).toHaveLength(0);
 await tab('radio');
 await renderer.act(async()=>tree.root.findByType('LongRadioEntry').props.onOpen());
 expect(mockNav.navigate).toHaveBeenCalledWith('LongRadio');
});

test('deck filtering sends the real deckId and never invents a shared language policy',async()=>{
 const data=emptyData();data.decks=[{id:'en',name:'영어 단어장',active:true},{id:'ja',name:'일본어 단어장',active:true}];
 data.words=['en','ja'].map(id=>({id:`word-${id}`,deckId:id,front:`synthetic-${id}`,back:'synthetic meaning',card:{...createEmptyCard(new Date(at)),due:new Date(at).toISOString()}}));mockState.data=data;
 await mount(<StudyHomeScreen/>);const before=JSON.stringify(mockState.data);
 const deck=tree.root.findAllByType('Choice').find((node:any)=>node.props.accessibilityLabel==='영어 단어장 선택');await click(deck);
 const start=tree.root.findAll((node:any)=>typeof node.props.onPress==='function'&&['오늘 학습 시작','이어서 학습하기','더 공부하기','추가 학습하기'].includes(node.props.label))[0];await click(start);
 expect(mockNav.navigate).toHaveBeenLastCalledWith('RoutineStudySession',{level:'full',deckId:'en'});expect(JSON.stringify(mockState.data)).toBe(before);expect(mockUpdate).not.toHaveBeenCalled();
});


test('existing real FocusStart accepts English initial/Choice/Field and retains it in plan and timer payloads',async()=>{
 await mount(<RealFocusStart initialSubject="일본어"/>);
 await click(tree.root.findAllByType('Choice').find((node:any)=>node.props.label==='영어'));
 expect(tree.root.findAllByType('Field').find((node:any)=>node.props.label==='공부 주제').props.value).toBe('영어');
 await renderer.act(async()=>tree.root.findAllByType('Field').find((node:any)=>node.props.label==='오늘 공부 계획').props.onChangeText('synthetic English plan'));
 await click(tree.root.findAllByType('Action').find((node:any)=>node.props.label==='계획 저장'));
 expect(mockState.data.focusPlans?.at(-1)?.subject).toBe('영어');expect(mockState.data.outputDraft?.subject).toBe('영어');
 await click(tree.root.findAllByType('Action').find((node:any)=>node.props.label.includes('집중 시작')));
 expect(mockState.data.bookTimer?.subject).toBe('영어');expect(mockNav.navigate).toHaveBeenCalledWith('FocusTimer');
});

test('failed plan save keeps the English field and typed plan without claiming success',async()=>{
 await mount(<RealFocusStart initialSubject="영어"/>);mockState.fail=true;
 await renderer.act(async()=>tree.root.findAllByType('Field').find((node:any)=>node.props.label==='오늘 공부 계획').props.onChangeText('keep synthetic text'));
 await click(tree.root.findAllByType('Action').find((node:any)=>node.props.label==='계획 저장'));
 expect(tree.root.findAllByType('Field').find((node:any)=>node.props.label==='공부 주제').props.value).toBe('영어');
 expect(tree.root.findAllByType('Field').find((node:any)=>node.props.label==='오늘 공부 계획').props.value).toBe('keep synthetic text');expect(mockState.data.outputDraft).toBeUndefined();
});

test('#9SL5U synthetic finish/reservation return still exposes English subject entry',async()=>{
 const planned=saveFocusPlan(emptyData(),'english-plan','영어','synthetic plan',at);
 const timed=startBookTimer(planned,'english-timer','영어',at,120,'output');
 const finish=askNextStudy({...finishFocusRun(timed,at+120000),outputDraft:undefined},'next-english',at+120000);
 // Same pure calls as EarnedReward.finish/NextStudy.choose; those screens are outside this edit/test scope.
 mockState.data=answerNextStudy(finish,'next-english','none',at+120000);
 expect(mockState.data.bookTimer?.phase).toBe('idle');await mount(<StudyHomeScreen/>);await tab('focus');
 // The subject is now chosen on the focus home (focusHomeScreen.test.tsx); the tab still opens the entry with nothing written.
 expect(tree.root.findAllByType('FocusEntry')).toHaveLength(1);expect(mockUpdate).not.toHaveBeenCalled();expect(routineDay()).toBe('2026-11-12');
});
jest.mock('../features/routine/NudgeToast',()=>({useNudgeToast:()=>{}}));

test('#UEFVH the real FocusStart does not ask for the subject again when it was chosen above, and saves that subject',async()=>{
 await mount(<RealFocusStart subjectFromAbove="영어"/>);
 expect(tree.root.findAllByType('Field').map((node:any)=>node.props.label)).toEqual(['오늘 공부 계획']);expect(tree.root.findAllByType('Choice')).toHaveLength(0);
 await renderer.act(async()=>tree.update(<RealFocusStart subjectFromAbove="수능"/>));
 await renderer.act(async()=>tree.root.findAllByType('Field').find((node:any)=>node.props.label==='오늘 공부 계획').props.onChangeText('synthetic plan'));
 await click(tree.root.findAllByType('Action').find((node:any)=>node.props.label==='계획 저장'));
 expect(mockState.data.focusPlans?.at(-1)?.subject).toBe('수능');expect(mockState.data.outputDraft?.subject).toBe('수능');
 expect(tree.root.findAllByType('Field').some((node:any)=>node.props.label==='공부 주제')).toBe(false);
});

test('#CT5DL/#3TB2P the word panel has no heading row; the header button opens deck management with the four rows',async()=>{
 mockState.data={...emptyData(),decks:[{id:'ja',name:'일본어 단어장',active:true}]};
 await mount(<StudyHomeScreen/>);
 expect(tree.root.findAllByType('Link').some((node:any)=>node.props.label==='단어장 관리')).toBe(false);
 const rows=()=>tree.root.findAllByType('MenuRow').map((node:any)=>node.props.title);
 expect(rows()).toContain('오늘의 일본어 시작');
 for(const title of ['복습 예정','모아둔 단어','내 단어장','학습 통계'])expect(rows()).not.toContain(title);
 const button=tree.root.findAll((node:any)=>node.type==='Pressable'&&node.props.accessibilityLabel==='단어장 관리')[0];
 expect(tree.root.findAllByType('Sheet')).toHaveLength(0);await click(button);
 const sheet=tree.root.findByType('Sheet');expect(sheet.props.visible).toBe(true);
 const inSheet=sheet.findAllByType('MenuRow');expect(inSheet.map((node:any)=>node.props.title)).toEqual(['복습 예정','모아둔 단어','내 단어장','학습 통계']);
 const targets:any[]=[];
 for(const title of ['복습 예정','모아둔 단어','내 단어장','학습 통계']){
  if(!tree.root.findAllByType('Sheet').length)await click(button);
  await click(tree.root.findByType('Sheet').findAllByType('MenuRow').find((node:any)=>node.props.title===title));
  targets.push(mockNav.navigate.mock.calls.at(-1));expect(tree.root.findAllByType('Sheet')).toHaveLength(0);
 }
 expect(targets).toEqual([['StudyForecast',{deckId:undefined}],['SavedStudy'],['StudySettings'],['StudyHistory']]);
 expect(mockUpdate).not.toHaveBeenCalled();
});

test('owner 11/13: deck management button only on the 단어 tab; no panel heading rows on any tab',async()=>{
 mockState.data={...emptyData(),decks:[{id:'ja',name:'일본어 단어장',active:true}]};
 await mount(<StudyHomeScreen/>);
 const menuButton=()=>tree.root.findAll((node:any)=>node.type==='Pressable'&&node.props.accessibilityLabel==='단어장 관리');
 expect(menuButton().length).toBeGreaterThan(0);
 for(const section of ['focus','speak','content']){
  await tab(section);
  expect(menuButton()).toHaveLength(0);
 }
 await tab('word');expect(menuButton().length).toBeGreaterThan(0);
 const src=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/StudyHomeScreen.tsx'),'utf8');
 expect(src).not.toContain('<StudySectionHeading');
});

test('11/19 B3: one word card (number, thin bar, counts, +5분, continue), 더 공부하기 rows, and the reward 자세히 keeps the rest',async()=>{
 const data=emptyData();data.decks=[{id:'ja',name:'일본어 단어장',active:true}];
 data.words=[0,1,2].map(i=>({id:`word-${i}`,deckId:'ja',front:`synthetic-${i}`,back:'synthetic meaning',card:{...createEmptyCard(new Date(at)),due:new Date(at).toISOString()}}));mockState.data=data;
 await mount(<StudyHomeScreen/>);
 const text=()=>tree.root.findAllByType('Text').map((node:any)=>[node.props.children].flat().join(''));
 expect(tree.root.findAll((node:any)=>node.props.testID==='study-word-card'&&typeof node.props.children!=='undefined').length).toBeGreaterThan(0);
 expect(tree.root.findByProps({testID:'study-word-count'}).props.accessibilityLabel).toMatch(/^오늘 단어 \d+장 중 0장 완료$/);
 expect(text().some((t:string)=>/^새 카드 \d+ · 복습 \d+ · 재학습 \d+$/.test(t))).toBe(true);
 expect(text().some((t:string)=>/^\d+장 더 하면 \+5분$/.test(t))).toBe(true);
 expect(tree.root.findAll((node:any)=>node.props.label==='오늘 학습 시작'&&typeof node.props.onPress==='function').length).toBeGreaterThan(0);
 const list=tree.root.findByProps({testID:'study-more-list'});expect(list.findAllByType('MenuRow').map((n:any)=>n.props.title)).toContain('오늘의 일본어 시작');
 // 예전 아래 줄의 '이번 구간·하루 상한 없음'은 자세히 안으로
 expect(text().some((t:string)=>t.startsWith('이번 구간 '))).toBe(false);
 await click(tree.root.findAll((node:any)=>node.props.accessibilityLabel==='단어 보상 자세히'&&typeof node.props.onPress==='function')[0]);
 expect(text().some((t:string)=>/^이번 구간 \d+\/\d+장 · 하루 상한 없음$/.test(t))).toBe(true);
 const src=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/StudyHomeScreen.tsx'),'utf8');
 expect(src).not.toContain('<CharacterPeek');expect(src).not.toContain('fontSize:46');
});
