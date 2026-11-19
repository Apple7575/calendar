// 11/19 디자인 기준 A2 + 대표님 수정: 맨 위 요약은 한 줄(아이콘+값만), 스위치는 그 줄 오른쪽 끝, 진행은 "4개 중 n개" 한 곳.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
const renderer=require('react-test-renderer');
jest.setTimeout(30000);
const mockNavigate=jest.fn();
let mockSheet:any={};
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate}),useIsFocused:()=>true}));
jest.mock('../features/routine/RoutineProvider',()=>{const {emptyData}=jest.requireActual('../lib/routineModel');const data=emptyData();return {useRoutine:()=>({data,dayKey:'2026-11-19',ready:true,error:null,native:null,refreshNative:async()=>{},accountId:'owner'})};});
jest.mock('../lib/routineActivity',()=>({...jest.requireActual('../lib/routineActivity'),routineStreak:()=>({current:12,rescue:undefined,todayDone:false,completedDays:[]})}));
jest.mock('../lib/timeWallet',()=>({...jest.requireActual('../lib/timeWallet'),timeWallet:()=>({available:25})}));
jest.mock('../lib/moneyRewards',()=>({...jest.requireActual('../lib/moneyRewards'),moneySummary:()=>({available:3200})}));
jest.mock('../hooks/useDayData',()=>({useDayData:()=>({localEvents:[],loading:false})}));
jest.mock('../hooks/useGoogleEvents',()=>({useGoogleEvents:()=>({events:[],error:null})}));
jest.mock('../lib/showcase',()=>({useShowcase:()=>false,showcaseEvents:()=>[]}));
jest.mock('../lib/featureSwitches',()=>({useFeatureSwitches:()=>({nowCard:true}),offRules:()=>[]}));
jest.mock('../lib/firstLookCopy',()=>({...jest.requireActual('../lib/firstLookCopy'),firstLookConcept:()=>null}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text,View}=require('react-native');return {Page:({children}:any)=>R.createElement(View,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),Icon:()=>null};});
jest.mock('../features/routine/HomeBookmarkCard',()=>({HomeBookmarkCard:()=>require('react').createElement(require('react-native').Text,null,'NOW CARD')}));
jest.mock('../features/routine/RewardUseToggle',()=>({RewardUseToggle:(p:any)=>{const R=require('react'),{View,Text}=require('react-native');return R.createElement(View,{testID:'toggle-'+(p.toolbar?'toolbar':'other')},p.leading,R.createElement(Text,null,'SWITCH'))}}));
jest.mock('../features/routine/HomeMetricSheet',()=>({HomeMetricSheet:(p:any)=>{mockSheet=p;return null}}));
jest.mock('../features/routine/PersonalBestRow',()=>({PersonalBestRow:()=>null}));
jest.mock('../features/routine/HomeMoreMenu',()=>({HomeMoreMenu:()=>null}));
jest.mock('../features/routine/TodaySchedulePopup',()=>({TodaySchedulePopup:()=>null,useTodaySchedulePopup:()=>({open:false,pages:[],close:()=>{}})}));
jest.mock('../features/routine/GoogleLinkNotice',()=>({GoogleLinkNotice:()=>null}));
jest.mock('../features/routine/FeatureBoundary',()=>({FeatureBoundary:({children}:any)=>children}));
jest.mock('../features/routine/PriorityMissionCard',()=>({PriorityMissionCard:()=>null}));
jest.mock('../features/routine/useRefresh',()=>({useRefresh:()=>({onRefresh:()=>{},refreshing:false})}));
const {PriorityHomeScreen}=require('../features/routine/PriorityHomeScreen');
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{mockNavigate.mockClear();mockSheet={}});
const mount=async()=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(<PriorityHomeScreen/>)});return tree};
const texts=(tree:any)=>tree.root.findAllByType(Text).map((node:any)=>[node.props.children].flat().join(''));

test('one compact summary line: icons + values only, inside the single time-use switch row',async()=>{
 const tree=await mount();
 const line=tree.root.findByProps({testID:'toggle-toolbar'});
 const values=line.findAllByType(Text).map((n:any)=>[n.props.children].flat().join(''));
 expect(values).toEqual(['12일','25분','3,200원','SWITCH']);
 // 설명 글(연속 실천·쓸 수 있는 시간 같은 이름, 사용 설정 안내)은 화면 글자로 나오지 않는다. 이름은 VoiceOver 라벨에만 있다.
 for(const caption of ['연속 실천','쓸 수 있는 시간','쓸 수 있는 돈','사용 설정'])expect(texts(tree).some((t:string)=>t.includes(caption))).toBe(false);
 const labels=['streak','time','money'].map(k=>tree.root.findAll((n:any)=>n.props.testID==='home-metric-'+k&&n.props.onPress)[0].props.accessibilityLabel);
 expect(labels).toEqual(['연속 실천 12일','쓸 수 있는 시간 25분','쓸 수 있는 돈 3,200원']);
 expect(tree.root.findAll((n:any)=>typeof n.props.testID==='string'&&n.props.testID.startsWith('toggle-')&&typeof n.type==='string')).toHaveLength(1);
 await renderer.act(async()=>tree.unmount());
});
test('each value still opens its summary, whose 자세히 goes to the same detail screen as before',async()=>{
 const tree=await mount();
 for(const [kind,screen] of [['streak','StreakDetail'],['time','TimeWallet'],['money','MoneyWallet']] as const){
  await renderer.act(async()=>tree.root.findAll((n:any)=>n.props.testID==='home-metric-'+kind&&n.props.onPress)[0].props.onPress());
  expect(mockSheet.kind).toBe(kind);
  await renderer.act(async()=>mockSheet.onDetail(kind));
  expect(mockNavigate).toHaveBeenLastCalledWith(screen);expect(mockSheet.kind).toBeUndefined();
 }
 await renderer.act(async()=>tree.unmount());
});
test('progress is shown once ("4개 중 n개"), with no ring, percent or step bars',async()=>{
 const tree=await mount();
 const all=texts(tree);
 expect(all.filter((t:string)=>/개 중 \d+개/.test(t))).toEqual(['4개 중 0개']);
 expect(all.some((t:string)=>/%|\d\/4/.test(t))).toBe(false);
 expect(tree.root.findAll((n:any)=>n.props.accessibilityRole==='progressbar')).toHaveLength(0);
 expect(tree.root.findByProps({testID:'home-routine-count'}).props.accessibilityLabel).toBe('오늘 루틴과 학습 4개 중 0개 완료');
 await renderer.act(async()=>tree.unmount());
});
test('every home function stays reachable with its original destination',async()=>{
 const tree=await mount();
 const go=async(label:string)=>{const node=tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&n.props.onPress)[0];expect(node).toBeDefined();await renderer.act(async()=>node.props.onPress());return mockNavigate.mock.calls.at(-1);};
 expect(await go('프로필·설정')).toEqual(['SettingsHub']);
 expect(await go('내일 계획 준비')).toEqual(['PriorityPlan',{day:'2026-11-20'}]);
 expect(await go('루틴 설정')).toEqual(['RoutineSetup']);
 expect(await go('아침 루틴 시작·이어하기')).toEqual(['GuidedRoutine',{slot:'morning'}]);
 expect(await go('단어 학습 시작·이어하기')).toEqual(['Main',{screen:'Study'}]);
 expect(await go('운동 시작·이어하기')).toEqual(['RoutineWorkout']);
 expect(await go('저녁 루틴 시작·이어하기')).toEqual(['GuidedRoutine',{slot:'evening'}]);
 expect(await go('원하는 공부 더 하기 · 집중 공부로 시간 모으기')).toEqual(['BookStudy']);
 expect((await go('일정 추가'))[0]).toBe('EventEdit');
 expect(await go('달력 보기')).toEqual(['Main',{screen:'Records',params:{section:'calendar'}}]);
 expect(texts(tree)).toContain('NOW CARD');
 await renderer.act(async()=>tree.unmount());
});
