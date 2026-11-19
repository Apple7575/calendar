// 11/16 집중 첫 화면(시안 1·1-2·2): 상태별 버튼, 계획 시트 저장(예전과 같은 saveFocusPlan·보상 화면), 최근 계획 칩,
// 과목 타일(수능 없음·내 과목·공부 중이면 전환 확인 화면), 과목 추가 시트(이름·표지, 색 없음), 다시 이 계획으로.
import React from 'react';
import {Text,TextInput} from 'react-native';
import {emptyData,type RoutineData} from '../lib/routineModel';
import {finishFocusRun,saveFocusPlan,startBookTimer,takeEarnedBreak} from '../lib/bookStudy';
import {FocusHomeScreen} from '../features/routine/FocusHomeScreen';
import {FocusStudyEntry} from '../features/routine/focus/FocusStudyEntry';

const renderer=require('react-test-renderer');
const mockNav={navigate:jest.fn(),goBack:jest.fn(),replace:jest.fn(),setParams:jest.fn()};
const mockState={data:emptyData() as RoutineData,ready:true};
let mockUuid=0;
const mockUpdate=jest.fn(async(fn:(d:RoutineData)=>RoutineData)=>{mockState.data=fn(mockState.data)});
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNav,useIsFocused:()=>true,useRoute:()=>({name:'FocusHome'}),useFocusEffect:()=>{}}));
jest.mock('expo-crypto',()=>({randomUUID:()=>`synthetic-${++mockUuid}`}));
jest.mock('expo-status-bar',()=>({StatusBar:()=>null}));
jest.mock('expo-blur',()=>{const {View}=require('react-native');return {BlurView:()=><View/>}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>require('../theme/themes').focusTheme}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({...mockState,dayKey:require('../lib/routineModel').routineDay(),update:mockUpdate,readSaved:()=>mockState.data}),useOptionalRoutine:()=>null}));
jest.mock('../features/routine/ExperienceModal',()=>{const {View}=require('react-native');return {ExperienceModal:({children,visible}:any)=>visible===false?null:<View testID="modal">{children}</View>}});
jest.mock('../features/routine/ExperienceFeedbackProvider',()=>({useExperienceFeedback:()=>({active:false,show:()=>false,dismiss:()=>{}})}));
jest.mock('../features/routine/NudgeToast',()=>({useNudgeToast:()=>{}}));
jest.mock('../lib/focusQuestions',()=>({loadFocusQuestions:async()=>{},takeFocusQuestion:()=>null}));
jest.mock('../features/routine/RadioCovers',()=>{const {View}=require('react-native');return {RadioCover:({id,label}:any)=><View testID={'cover:'+id} accessibilityLabel={label}/>}});
jest.mock('../features/routine/focus/FocusFriendArt',()=>({FocusFriendArt:()=>null}));
jest.mock('../features/routine/FocusParking',()=>({useParkingNotes:()=>[]}));
jest.mock('../features/routine/FocusMenu',()=>({useFocusNoiseChoice:()=>'off'}));
jest.mock('../features/routine/useRestAlarmSetting',()=>({useRestAlarmSetting:()=>[false,()=>{}]}));
jest.mock('../features/routine/DeskPhoto',()=>({DeskPhotoMorningRow:()=>null}));
jest.mock('../features/routine/FeatureBoundary',()=>({FeatureBoundary:({children}:any)=>children}));
jest.mock('../lib/deskPhoto',()=>({deskPhotoFirstFocusAhead:()=>false}));
jest.mock('../lib/haptics',()=>({tapLight:()=>{}}));
jest.mock('expo-linear-gradient',()=>{const {View}=require('react-native');return {LinearGradient:({children}:any)=><View>{children}</View>}});
jest.mock('../features/routine/ui',()=>{const {Text,View,Pressable}=require('react-native');return {Page:({children}:any)=><View>{children}</View>,Icon:()=>null,CharacterPeek:()=>null,CardView:({children}:any)=><View>{children}</View>,Copy:({children}:any)=><Text>{children}</Text>,Notice:({children}:any)=><Text>{children}</Text>,
 Action:({label,onPress,disabled}:any)=><Pressable testID="entry-action" accessibilityLabel={label} disabled={disabled} onPress={onPress}><Text>{label}</Text></Pressable>,Link:({label,onPress}:any)=><Pressable accessibilityLabel={label} onPress={onPress}><Text>{label}</Text></Pressable>};});
jest.mock('../features/routine/experience',()=>{const {Pressable,Text}=require('react-native');return {MenuRow:({title,onPress}:any)=><Pressable accessibilityLabel={'row:'+title} onPress={onPress}><Text>{title}</Text></Pressable>};});
jest.mock('../features/paperRoutine/PaperRoutineCard',()=>({PaperRoutineCard:()=>null}));

let tree:any;
const at=new Date(2026,10,12,10).getTime();
const flush=async()=>{for(let i=0;i<6;i++)await renderer.act(async()=>{await Promise.resolve()})};
async function mount(params?:object){await renderer.act(async()=>{tree=renderer.create(<FocusHomeScreen navigation={mockNav as any} route={{key:'k',name:'FocusHome',params} as any}/>)});await flush();return tree;}
const label=(t:any)=>[t.props.children].flat().filter((x:any)=>typeof x==='string'||typeof x==='number').join('');
const texts=()=>tree.root.findAllByType(Text).map(label);
/** 누를 수 있는 것(Pressable): onPress 열쇠가 있는 첫 마디. 막힌 버튼은 onPress가 비어 있다. */
const pressable=(root:any,fn:(n:any)=>boolean)=>root.findAll((n:any)=>fn(n)&&'onPress' in n.props)[0];
const byLabel=(name:string,root=tree.root)=>pressable(root,(n:any)=>n.props.accessibilityLabel===name);
const byTestID=(id:string)=>pressable(tree.root,(n:any)=>n.props.testID===id);
const planSheet=()=>tree.root.findAll((n:any)=>n.props.testID==='focus-plan-sheet'&&n.props.accessibilityViewIsModal)[0];
async function press(node:any){expect(node).toBeDefined();expect(node.props.disabled).not.toBe(true);await renderer.act(async()=>node.props.onPress());await flush();}
const cta=()=>byTestID('focus-home-cta');
/** 큰 알약의 이름(FocusPill label, 없으면 글). */
const ctaName=()=>{const p=cta().props;return p.label??p.text;};
const tiles=()=>tree.root.findAll((n:any)=>typeof n.props.testID==='string'&&n.props.testID.startsWith('subject-tile:')&&typeof n.props.onPress==='function').map((n:any)=>n.props.testID.slice(13));

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(async()=>{
 jest.useFakeTimers({doNotFake:['nextTick','setImmediate','queueMicrotask']});jest.setSystemTime(at);
 mockState.data=emptyData();mockState.ready=true;mockUuid=0;jest.clearAllMocks();
 const m=require('@react-native-async-storage/async-storage');await (m.default??m).clear();
 require('../features/routine/focus/useFocusRamp').setFocusPick(undefined);
 await require('../lib/focusSubjectsStore').updateUserSubjects(()=>[]);
});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=undefined;jest.useRealTimers();});

test('계획이 필요할 때: 큰 제목·지금 공부 카드·[오늘 계획 쓰기], 과목 타일은 수능 없이 넷과 [과목 추가]',async()=>{
 await mount();
 const t=texts();
 expect(t).toContain('집중');expect(t).toContain('오늘 공부할 계획 한 줄을 적어요');expect(t).toContain('전기공사기사 실기 · 오늘 계획');
 expect(ctaName()).toBe('오늘 계획 쓰기');
 expect(tiles()).toEqual(['전기공사기사 실기','일본어','영어','기타']);
 expect(byTestID('subject-tile-add')).toBeDefined();
 expect(t.join('|')).toContain('아직 없음');
});

test('계획 시트: 과목 칩·최근 계획 칩, 저장은 예전과 같은 saveFocusPlan으로 계획·출력 공부를 만든다',async()=>{
 // 예전 계획 두 개(최근 계획 칩), 하루 넘게 지나서 다시 계획이 필요한 상태.
 let d=saveFocusPlan(emptyData(),'p1','일본어','N3 문법 읽기',at-3*86400000);
 d=finishFocusRun(startBookTimer(d,'t1','일본어',at-3*86400000+1000,120,'output'),at-3*86400000+61000);
 d=saveFocusPlan(d,'p2','영어','단어 20개',at-2*86400000);
 mockState.data=d;
 await mount();
 await press(cta());
 const t=texts();
 expect(t).toContain('오늘 공부할 계획 한 줄');expect(t).toContain('계획 저장 · +1분');
 expect(byLabel('최근 계획 단어 20개')).toBeDefined();expect(byLabel('최근 계획 N3 문법 읽기')).toBeDefined();
 expect(byLabel('수능 과목 고르기')).toBeUndefined();
 await press(byLabel('일본어 과목 고르기'));
 await press(byLabel('최근 계획 N3 문법 읽기'));
 expect(tree.root.findByProps({testID:'focus-plan-input'}).props.value).toBe('N3 문법 읽기');
 await press(byLabel('계획 저장'));
 expect(mockUpdate).toHaveBeenCalledTimes(1);
 expect(mockState.data.focusPlans?.at(-1)).toMatchObject({subject:'일본어',text:'N3 문법 읽기'});
 expect(mockState.data.outputDraft?.subject).toBe('일본어');
 // 계획이 생기면 시트는 닫히고, 버튼은 단계 시작으로 바뀐다.
 expect(ctaName()).toBe('2분까지 집중 시작');
 expect(texts()).toContain('2분까지 집중 시작 · +2분');
});

test('계획이 있을 때: 시작은 예전과 같은 단계 타이머를 켜고 큰 타이머를 연다',async()=>{
 mockState.data=saveFocusPlan(emptyData(),'p','영어','단어 20개',at);
 await mount();
 expect(texts()).toContain('단어 20개');expect(texts()).toContain('영어 · 오늘 계획');
 await press(cta());
 expect(mockState.data.bookTimer).toMatchObject({phase:'focus',subject:'영어',rewardMode:'output',duration:120});
 expect(mockNav.navigate).toHaveBeenCalledWith('FocusTimer');
});

test('공부 중: [큰 타이머 열기], 다른 과목을 누르면 전환 확인(책 공부 화면)으로 가고 아무것도 쓰지 않는다',async()=>{
 mockState.data=startBookTimer(saveFocusPlan(emptyData(),'p','영어','단어 20개',at),'t','영어',at,120,'output');
 await mount();
 expect(ctaName()).toBe('큰 타이머 열기');
 const before=JSON.stringify(mockState.data);
 await press(byTestID('subject-tile:일본어'));
 expect(mockNav.navigate).toHaveBeenLastCalledWith('BookStudy',{subject:'일본어'});
 expect(JSON.stringify(mockState.data)).toBe(before);expect(mockUpdate).not.toHaveBeenCalled();
});

test('쉬는 중: [쉬는 시간 건너뛰고 공부하기]와 [큰 타이머 보기]',async()=>{
 const planned=saveFocusPlan(emptyData(),'p','영어','단어 20개',at);
 mockState.data=takeEarnedBreak(startBookTimer(planned,'t','영어',at,120,'output'),at+130000);
 jest.setSystemTime(at+131000);
 await mount();
 expect(mockState.data.bookTimer?.phase).toBe('break');
 expect(ctaName()).toBe('쉬는 시간 건너뛰고 공부하기');
 expect(byLabel('큰 타이머 보기')).toBeDefined();
});

test('예전 수능 공부가 진행 중이면 수능 타일이 남고, 최근 공부에 수능 기록이 보인다',async()=>{
 mockState.data=startBookTimer(saveFocusPlan(emptyData(),'p','수능','수학 기출 3개',at),'t','수능',at,120,'output');
 await mount();
 expect(tiles()).toContain('수능');
 expect(texts()).toContain('수학 기출 3개');
 expect(tree.root.findAll((n:any)=>typeof n.props.testID==='string'&&n.props.testID.startsWith('recent-study:')).length).toBeGreaterThan(0);
});

test('과목 추가: 이름과 표지만(색 없음), 겹치면 막고, 추가하면 타일과 계획 칩에 나오고 이 기기에 저장된다',async()=>{
 await mount();
 await press(byTestID('subject-tile-add'));
 expect(texts()).toContain('표지');expect(texts()).not.toContain('색');
 for(const c of ['기본','자격증','어학','그 밖'])expect(byLabel(c+' 표지')).toBeDefined();
 const input=()=>tree.root.findByProps({testID:'subject-name-input'});
 await renderer.act(async()=>input().props.onChangeText('영어'));
 expect(texts()).toContain('기본 과목에 같은 이름이 있어요.');expect(byLabel('과목 추가하기').props.disabled).toBe(true);
 await renderer.act(async()=>input().props.onChangeText('  정보처리기사 실기  '));
 await press(byLabel('자격증 표지'));
 await press(byLabel('과목 추가하기'));
 expect(tiles()).toContain('정보처리기사 실기');
 const m=require('@react-native-async-storage/async-storage'),saved=JSON.parse(await (m.default??m).getItem('focus.subjects.v1'));
 expect(saved).toEqual([expect.objectContaining({name:'정보처리기사 실기',cover:'cert'})]);
 // 새 과목이 골라져 있고, 계획 시트 칩에도 있다.
 expect(texts()).toContain('정보처리기사 실기 · 오늘 계획');
 await press(cta());expect(byLabel('정보처리기사 실기 과목 고르기')).toBeDefined();
});

test('계획 시트의 ＋ 과목 추가는 시트를 잠깐 닫고, 추가가 끝나면 쓰던 계획과 함께 다시 연다',async()=>{
 await mount();await press(cta());
 await renderer.act(async()=>tree.root.findByProps({testID:'focus-plan-input'}).props.onChangeText('쓰던 계획'));
 await press(byLabel('과목 추가',planSheet()));
 expect(planSheet()).toBeUndefined();
 await renderer.act(async()=>tree.root.findByProps({testID:'subject-name-input'}).props.onChangeText('한국사'));
 await press(byLabel('과목 추가하기'));
 expect(tree.root.findByProps({testID:'focus-plan-input'}).props.value).toBe('쓰던 계획');
 expect(byLabel('한국사 과목 고르기').props.accessibilityState.selected).toBe(true);
});

test('과목 관리: 이름 바꾸기·숨기기(기록은 남음), 숨긴 과목은 타일에서 빠진다',async()=>{
 await require('../lib/focusSubjectsStore').updateUserSubjects(()=>[{id:'a',name:'정처기',cover:'cert',at:1}]);
 await mount();
 expect(tiles()).toContain('정처기');
 await renderer.act(async()=>byTestID('subject-tile:정처기').props.onLongPress());await flush();
 await renderer.act(async()=>tree.root.findByProps({testID:'subject-rename-input'}).props.onChangeText('일본어'));
 await press(byLabel('정처기 이름 저장'));
 expect(texts()).toContain('기본 과목에 같은 이름이 있어요.');
 await renderer.act(async()=>tree.root.findByProps({testID:'subject-rename-input'}).props.onChangeText('정보처리기사'));
 await press(byLabel('정처기 이름 저장'));
 expect(tiles()).toContain('정보처리기사');
 await press(byLabel('정보처리기사 숨기기'));
 expect(tiles()).not.toContain('정보처리기사');
 expect(texts()).toContain('숨김 · 기록은 남아 있어요');
});

test('최근 공부의 [이 계획으로 다시]는 과목과 계획을 채워 계획 시트를 연다',async()=>{
 let d=saveFocusPlan(emptyData(),'p1','일본어','N3 문법 읽기',at-86400000);
 d=finishFocusRun(startBookTimer(d,'t1','일본어',at-86400000+1000,120,'output'),at-86400000+61000);
 mockState.data=d;
 await mount();
 expect(texts()).toContain('어제 · 일본어 · 1분');
 await press(byLabel('N3 문법 읽기 이 계획으로 다시'));
 expect(tree.root.findByProps({testID:'focus-plan-input'}).props.value).toBe('N3 문법 읽기');
 expect(byLabel('일본어 과목 고르기').props.accessibilityState.selected).toBe(true);
});

test('⋯ 메뉴: 집중 설정(집중 소리·휴식 알람·장면별 친구), 과목 관리, 공부 기록, 단계 도움말',async()=>{
 await mount();
 await renderer.act(async()=>byLabel('집중 메뉴').props.onPress());await flush();
 const t=texts();
 for(const want of ['집중 설정','집중 소리','휴식 알람','장면별 친구','과목 관리','공부 기록','단계 도움말'])expect(t).toContain(want);
 await press(byLabel('단계 도움말'));
 expect(texts()).toContain('다음은 2분 공부예요. 사진을 확인하면 계획 1분과 단계 1분을 함께 받아요.');
 await press(byLabel('단계 도움말 닫기'));
 await renderer.act(async()=>byLabel('집중 메뉴').props.onPress());await flush();
 await press(byLabel('공부 기록'));
 expect(mockNav.navigate).toHaveBeenLastCalledWith('StudyLog',{tab:'focus'});
});

test('학습 탭에서 [오늘 계획 쓰기]로 들어오면 계획 시트가 바로 열린다',async()=>{
 await mount({plan:true});
 expect(planSheet()).toBeDefined();expect(mockNav.setParams).toHaveBeenCalledWith({plan:undefined});
});

describe('학습 탭 집중 칸(입구 한 줄)',()=>{
 const mountEntry=async()=>{await renderer.act(async()=>{tree=renderer.create(<FocusStudyEntry/>)});await flush();};
 const action=()=>tree.root.findAll((n:any)=>n.props.testID==='entry-action'&&'onPress' in n.props)[0];
 test('계획이 필요하면 [오늘 계획 쓰기]가 집중 첫 화면의 계획 시트를 연다',async()=>{
  await mountEntry();
  expect(action().props.accessibilityLabel).toBe('오늘 계획 쓰기');
  await press(action());expect(mockNav.navigate).toHaveBeenLastCalledWith('FocusHome',{plan:true});
  await press(byLabel('row:집중'));expect(mockNav.navigate).toHaveBeenLastCalledWith('FocusHome');
 });
 test('계획이 있으면 첫 화면과 같은 시작(단계 타이머)',async()=>{
  mockState.data=saveFocusPlan(emptyData(),'p2','일본어','N3 문법 다시',at);
  await mountEntry();
  expect(texts()).toContain('2분까지 해볼까요?');expect(texts()).toContain('일본어 · N3 문법 다시');
  expect(action().props.accessibilityLabel).toBe('2분까지 집중 시작 · +2분');
  await press(action());
  expect(mockState.data.bookTimer).toMatchObject({phase:'focus',subject:'일본어',duration:120});expect(mockNav.navigate).toHaveBeenCalledWith('FocusTimer');
 });
 test('공부 중이면 [큰 타이머 열기]',async()=>{
  mockState.data=startBookTimer(saveFocusPlan(emptyData(),'p','영어','단어',at),'t','영어',at,120,'output');
  await mountEntry();
  expect(action().props.accessibilityLabel).toBe('큰 타이머 열기');
 });
});
