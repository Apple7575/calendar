// BL-20·BL-18: 홈 숫자 3개 → 요약 시트 → 자세히(공통 틀). 이번 주 숫자는 기존 기록을 읽기만 하고, 돈 화면은 같은 저장 함수를 부른다.
import React from 'react';
import {Text,TextInput} from 'react-native';
import {emptyData,emptyDay} from '../lib/routineModel';
import {moneyWeek,streakWeek,timeWeek,weekDays} from '../lib/metricWeek';
import {recordMoneyExpense,startMoneyRewards,PROPOSED_MONEY_RATES,moneySummary} from '../lib/moneyRewards';
import {warmRender,WARM_TIMEOUT} from './warmRender';

let mockContext:any;
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-crypto',()=>({randomUUID:()=>'id-'+Math.random().toString(36).slice(2)}));
jest.mock('../lib/haptics',()=>({tapSuccess:()=>{},tapLight:()=>{}}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockContext}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>true,useHoldButtonNudge:()=>{}}));
jest.mock('../features/routine/ui',()=>{const R=require('react'),{Text,Pressable,View}=require('react-native');
 const btn=({label,onPress,disabled}:any)=>R.createElement(Pressable,{accessibilityRole:'button',accessibilityLabel:label,onPress,disabled},R.createElement(Text,null,label));
 return {Page:({title,children}:any)=>R.createElement(View,{testID:'page:'+title},children),CardView:({children}:any)=>R.createElement(View,null,children),Copy:({children}:any)=>R.createElement(Text,null,children),Link:btn,Action:btn,Icon:()=>null,u:{between:{}}};});
jest.mock('../features/routine/experience',()=>{const R=require('react'),{Pressable,Text}=require('react-native');return {MenuRow:({title,onPress}:any)=>R.createElement(Pressable,{accessibilityRole:'button',accessibilityLabel:title,onPress},R.createElement(Text,null,title))};});
const renderer=require('react-test-renderer');
const {HomeMetricSheet}=require('../features/routine/HomeMetricSheet');
const {StreakDetailScreen}=require('../features/routine/StreakDetailScreen');
const {MoneyWalletScreen}=require('../features/routine/MoneyWalletScreen');

const DAY='2026-11-11';// 수요일
function setup(){
 const data=emptyData();
 data.days['2026-11-09']={...emptyDay(),paid:{morning:10,words:0,gym:0}};
 data.days['2026-11-11']={...emptyDay(),paid:{morning:10,words:20,gym:0}};
 mockContext={data,dayKey:DAY,native:undefined,ready:true,update:jest.fn(async(fn:any)=>{mockContext.data=fn(mockContext.data)})};
}
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[].concat(t.props.children).join('')).join('|');
const press=async(tree:any,label:string)=>{const b=tree.root.findAll((n:any)=>n.props.accessibilityRole==='button'&&n.props.accessibilityLabel===label&&n.props.onPress)[0];await renderer.act(async()=>b.props.onPress())};

beforeAll(async()=>{setup();await warmRender(()=>React.createElement(HomeMetricSheet,{kind:'streak',onClose:()=>{},onDetail:()=>{}}))},WARM_TIMEOUT);
beforeEach(setup);

describe('이번 주 숫자',()=>{
 test('월요일부터 일요일까지, 오늘 뒤는 아직',()=>{
  const w=weekDays(DAY);expect(w.map(d=>d.key)).toEqual(['2026-11-09','2026-11-10','2026-11-11','2026-11-12','2026-11-13','2026-11-14','2026-11-15']);
  expect(w.map(d=>d.label).join('')).toBe('월화수목금토일');expect(w[2].today).toBe(true);expect(w[3].future).toBe(true);
  expect(weekDays('2026-11-15')[0].key).toBe('2026-11-09');// 일요일은 같은 주의 끝
 });
 test('시간은 시간 보관함 합계와 같은 계산, 연속은 실천한 날',()=>{
  expect(timeWeek(mockContext.data,DAY).map(d=>d.value)).toEqual([10,0,30,0,0,0,0]);
  expect(streakWeek(mockContext.data,DAY).filter(d=>d.done).map(d=>d.label)).toEqual(['월','수']);
 });
 test('돈은 보상·조정만 날짜별로 더하고 지출은 빼지 않는다',()=>{
  let data=startMoneyRewards(mockContext.data,'2026-11-09','w',PROPOSED_MONEY_RATES);
  data={...data,money:{...data.money!,entries:[...data.money!.entries,{id:'r1',kind:'reward',amount:500,at:'2026-11-10T03:00:00.000Z',note:'아침',day:'2026-11-10'},{id:'r2',kind:'reward',amount:700,at:'2026-11-11T03:00:00.000Z',note:'집중',day:'2026-11-11'}]}};
  data=recordMoneyExpense(data,'e1',3000,'편의점');
  expect(moneyWeek(data,DAY).map(d=>d.value)).toEqual([0,500,700,0,0,0,0]);
 });
});

describe('요약 시트',()=>{
 test('연속: 큰 숫자·동그라미 7개, 자세히는 공통 틀로',async()=>{
  const onDetail=jest.fn();let tree:any;
  await renderer.act(async()=>{tree=renderer.create(React.createElement(HomeMetricSheet,{kind:'streak',onClose:()=>{},onDetail}))});
  expect(tree.root.findByProps({testID:'metric-hero-streak'})).toBeTruthy();
  expect(tree.root.findByProps({testID:'metric-week-dots'}).props.children).toHaveLength(7);
  await press(tree,'자세히 보기');expect(onDetail).toHaveBeenCalledWith('streak');
  await renderer.act(async()=>tree.unmount());
 });
 test('시간: 지금 사용 가능과 이번 주 적립, 바꾸는 버튼은 없다',async()=>{
  let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(HomeMetricSheet,{kind:'time',onClose:()=>{},onDetail:()=>{}}))});
  const t=texts(tree);expect(t).toContain('지금 사용 가능');expect(t).toContain('이번 주 적립');expect(t).toContain('40분');
  expect(tree.root.findAll((n:any)=>n.props.accessibilityRole==='switch')).toHaveLength(0);
  await renderer.act(async()=>tree.unmount());
 });
 test('돈: 시작 전이면 0원과 시작 안내',async()=>{
  let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(HomeMetricSheet,{kind:'money',onClose:()=>{},onDetail:()=>{}}))});
  expect(texts(tree)).toContain('실천해서 모으는 나의 사용 예산');await renderer.act(async()=>tree.unmount());
 });
 test('돈: 예산보다 더 썼으면 0원 아래에 이유가 보인다',async()=>{
  let data=startMoneyRewards(mockContext.data,DAY,'w',PROPOSED_MONEY_RATES);data=recordMoneyExpense(data,'e1',2000,'간식');mockContext.data=data;
  let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(HomeMetricSheet,{kind:'money',onClose:()=>{},onDetail:()=>{}}))});
  expect(texts(tree)).toContain('예산보다 2,000원 더 사용했어요');await renderer.act(async()=>tree.unmount());
 });
 test('닫기를 누르면 닫힌다',async()=>{
  const onClose=jest.fn();let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(HomeMetricSheet,{kind:'time',onClose,onDetail:()=>{}}))});
  await press(tree,'닫기');expect(onClose).toHaveBeenCalled();await renderer.act(async()=>tree.unmount());
 });
});

test('연속 실천 자세히: 연속 일수가 맨 위, 달력·순서로 가는 길',async()=>{
 const navigate=jest.fn();let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(StreakDetailScreen,{navigation:{navigate},route:{key:'s',name:'StreakDetail'}} as any))});
 const hero=tree.root.findByProps({testID:'metric-hero-streak'});expect([].concat(hero.props.children)[0]).toBe('1');
 expect(texts(tree)).toContain('누적 실천일');
 await press(tree,'기록 탭 달력에서 보기');expect(navigate).toHaveBeenCalledWith('Main',{screen:'Records',params:{section:'calendar'}});
 await renderer.act(async()=>tree.unmount());
});

test('돈 지갑: 모양만 바뀌고 지출 기록은 같은 함수로 저장된다',async()=>{
 mockContext.data=startMoneyRewards(mockContext.data,DAY,'w',PROPOSED_MONEY_RATES);
 mockContext.data={...mockContext.data,money:{...mockContext.data.money,entries:[{id:'r1',kind:'reward',amount:5000,at:'2026-11-11T03:00:00.000Z',note:'아침',day:DAY}]}};
 const before=moneySummary(mockContext.data).available;let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(MoneyWalletScreen,{navigation:{navigate:jest.fn(),goBack:jest.fn()},route:{key:'m',name:'MoneyWallet'}} as any))});
 expect(tree.root.findByProps({testID:'metric-hero-money'})).toBeTruthy();
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='닫기')).toHaveLength(0);// 나가는 길은 ← 하나
 const amount=tree.root.findAllByType(TextInput).find((n:any)=>n.props.accessibilityLabel==='지출 금액');
 await renderer.act(async()=>amount.props.onChangeText('1200'));
 await press(tree,'지출 기록 · 잔액에서 차감');
 expect(mockContext.update).toHaveBeenCalledTimes(1);
 expect(moneySummary(mockContext.data).available).toBe(before-1200);
 expect(mockContext.data.money.entries.at(-1)).toMatchObject({kind:'expense',amount:-1200});
 await renderer.act(async()=>tree.unmount());
});
