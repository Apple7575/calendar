// BL-87 (아이디어 #68): 오늘 탭의 "내 최고까지" 한 줄과 주마다 한 번 축하. 가짜 기록만 쓴다.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {emptyData,type RoutineData} from '../lib/routineModel';
import {personalBestLine} from '../lib/personalBests';
import {planCelebration,rewardParts} from '../lib/celebration';

jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
let mockRoutine:any,mockFocused=true,mockShowcase=false;
const mockCelebrate=jest.fn();
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>mockFocused}));
jest.mock('../lib/showcase',()=>({useShowcase:()=>mockShowcase}));
jest.mock('../features/routine/Celebration',()=>({celebrate:(r:unknown)=>mockCelebrate(r)}));
const renderer=require('react-test-renderer');
const AsyncStorage=require('@react-native-async-storage/async-storage');

const NOW=new Date(2026,10,11,12),KEY='2026-11-11';
let n=0;
const s=(month:number,day:number,minutes:number)=>{const t=new Date(2026,month,day,10).getTime();return {id:`s${++n}`,subject:'수능',startedAt:new Date(t).toISOString(),completedAt:new Date(t+minutes*60000).toISOString(),seconds:minutes*60,note:'',next:''};};
/** Three finished weeks, the best 120 minutes, then this week's minutes. */
const data=(week:number,more:Partial<RoutineData>={}):RoutineData=>({...emptyData(),bookSessions:[s(9,19,60),s(9,26,120),s(10,2,90),...(week?[s(10,9,week)]:[])],...more});
const study=(o:Partial<ReturnType<typeof base>>)=>({...base(),...o});
const base=()=>({best:120 as number|null,week:'2026-10-26' as string|null,thisWeek:90,remaining:30 as number|null,broken:false,weeks:3});

describe('the line',()=>{
 test('shows the time left to the best, in words a screen reader can read',()=>{
  expect(personalBestLine(study({best:300,thisWeek:235,remaining:65}))).toEqual({left:'내 최고까지',right:'1시간 5분 남았어요',spoken:'최근 8주 내 최고까지 1시간 5분 남았어요',beaten:false});
 });
 test('past the best says how much more, never with a plus sign',()=>{
  const l=personalBestLine(study({thisWeek:140,remaining:0,broken:true}))!;
  expect(l).toEqual({left:'내 최고를 넘었어요',right:'20분 더 했어요',spoken:'최근 8주 내 최고를 넘었어요. 20분 더 했어요',beaten:true});
  expect(l.right).not.toContain('+');
 });
 test('hides with fewer than three finished weeks',()=>{expect(personalBestLine(study({weeks:2}))).toBeNull();});
 test('hides before half of the best, and shows at exactly half',()=>{
  expect(personalBestLine(study({thisWeek:59,remaining:61}))).toBeNull();
  expect(personalBestLine(study({thisWeek:60,remaining:60}))).not.toBeNull();
 });
 test('hides with no best',()=>{expect(personalBestLine(study({best:null,week:null,remaining:null}))).toBeNull();});
 test('level with the best never says zero minutes left',()=>{
  expect(personalBestLine(study({thisWeek:120,remaining:0}))!.right).toBe('1분 남았어요');
 });
});

test('the celebration is a medium card with its own line and no reward line',()=>{
 const {plan}=planCelebration({kind:'personalBest',note:'이번 주 2시간 공부했어요'},null,KEY,NOW.getTime());
 expect(plan.tier).toBe('medium');expect(plan.title).toBe('최근 8주 내 최고를 넘었어요');
 expect(rewardParts(plan)).toEqual([]);expect(plan.note).toBe('이번 주 2시간 공부했어요');
 expect(plan.sound).not.toBeNull();
});

describe('the row',()=>{
 let PersonalBestRow:any;
 // The screen's first load took 20 seconds on a busy machine. It belongs here, under the long limit, not inside the first test's 5 seconds.
 beforeAll(async()=>{PersonalBestRow=require('../features/routine/PersonalBestRow').PersonalBestRow;await warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm')));},WARM_TIMEOUT);
 beforeEach(async()=>{mockCelebrate.mockClear();mockFocused=true;mockShowcase=false;await AsyncStorage.clear();});
 async function show(d:RoutineData){
  mockRoutine={data:d,dayKey:KEY,now:NOW};
  let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(PersonalBestRow));await new Promise(r=>setTimeout(r,0));});
  return tree;
 }
 const texts=(t:any)=>t.root.findAllByType(Text).map((x:any)=>[x.props.children].flat().join(''));
 test('shows the line and is not a button',async()=>{
  const t=await show(data(90));
  expect(texts(t)).toEqual(['내 최고까지','30분 남았어요']);
  expect(t.root.findByProps({testID:'home-personal-best'}).props.accessibilityRole).toBeUndefined();
  expect(mockCelebrate).not.toHaveBeenCalled();
  await renderer.act(async()=>t.unmount());
 });
 test('draws nothing when hidden',async()=>{
  const t=await show(data(30));expect(t.toJSON()).toBeNull();await renderer.act(async()=>t.unmount());
 });
 test('past the best it celebrates once, and not again that week',async()=>{
  const a=await show(data(140));
  expect(mockCelebrate).toHaveBeenCalledTimes(1);
  expect(mockCelebrate).toHaveBeenCalledWith({kind:'personalBest',note:'이번 주 2시간 20분 공부했어요'});
  await renderer.act(async()=>a.unmount());
  mockCelebrate.mockClear();
  const b=await show(data(150));expect(mockCelebrate).not.toHaveBeenCalled();await renderer.act(async()=>b.unmount());
 });
 for(const [name,set] of [['while a timer runs',()=>({bookTimer:{running:true}})],['when not on the tab',()=>{mockFocused=false;return {};}],['in the example data',()=>{mockShowcase=true;return {};}]] as [string,()=>any][])
  test('does not celebrate '+name,async()=>{
   const t=await show(data(140,set()));expect(mockCelebrate).not.toHaveBeenCalled();
   expect(await AsyncStorage.getItem('celebration.personalBest.v1')).toBeNull();
   await renderer.act(async()=>t.unmount());
  });
});
