import React from 'react';
import {emptyData,emptyDay} from '../lib/routineModel';
import {TimeWalletScreen} from '../features/routine/TimeWalletScreen';
let mockContext:any;
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockContext}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({isDark:false,colors:{danger:'#D33A2C',success:'#2E7D32',successSoft:'#E8F5E9',primary:'#347B50',primarySoft:'#EEF5EE',border:'#DDDDDD',text:'#111111',textMuted:'#666666',card:'#FFFFFF',inputBg:'#F5F5F5',background:'#FFFFFF',white:'#FFFFFF'}})}));
jest.mock('../features/routine/ui',()=>{const React=require('react'),{Text,View}=require('react-native');return {Copy:({children}:any)=>React.createElement(Text,null,children),CardView:({children}:any)=>React.createElement(View,null,children),Page:({children}:any)=>React.createElement(View,null,children),Action:()=>null,u:{between:{},row:{}}}});
jest.mock('../features/routine/experience',()=>({MenuRow:()=>null}));
jest.mock('../features/routine/MetricParts',()=>({WeekBars:()=>null}));
jest.mock('../features/routine/RewardUseToggle',()=>({RewardUseToggle:()=>null}));
jest.mock('../features/routine/RewardSourcesCard',()=>({RewardSourcesCard:()=>null}));
jest.mock('../lib/metricWeek',()=>({timeWeek:()=>[]}));
const renderer=require('react-test-renderer'),{Text}=require('react-native');
const key='2026-11-19';
const texts=(tree:any)=>tree.root.findAllByType(Text).map((node:any)=>node.props.children).flat(3).filter((x:any)=>typeof x==='string'||typeof x==='number').join(' ');
const byId=(tree:any,id:string)=>tree.root.findAll((n:any)=>n.props.testID===id&&typeof n.type!=='string')[0];
const mount=async()=>{let tree:any;const navigate=jest.fn();await renderer.act(async()=>{tree=renderer.create(React.createElement(TimeWalletScreen,{navigation:{navigate}} as any))});return {tree,navigate};};
beforeEach(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;jest.spyOn(Date,'now').mockReturnValue(new Date(2026,10,19,14,20).getTime());});
afterEach(()=>jest.restoreAllMocks());

test('#CUZRL on the B design: −5 in the big number, one why line, the day in order, and a footer that adds up',async()=>{
 const data=emptyData();data.days[key]={...emptyDay(),paid:{morning:10,words:35,gym:0}};
 data.focusPenalties=[{id:'q1',timerId:'t',at:new Date(2026,10,19,9,20).toISOString(),day:key,minutes:10,won:1000},{id:'q2',timerId:'t',at:new Date(2026,10,19,13,5).toISOString(),day:key,minutes:10,won:1000}];
 mockContext={data,dayKey:key,native:{supported:true,authorized:true,enabled:true,rewardMode:true,day:key,morningComplete:true,usingRewards:false,grantedMinutes:25,consumedMinutes:30,penaltyMinutes:20,debtMinutes:0}};
 const {tree}=await mount();
 const big=byId(tree,'wallet-remaining');
 expect(big.props.accessibilityLabel).toBe('남은 시간 5분 부족');expect(big.props.children[0]).toBe('−5');
 const t=texts(tree);
 expect(t).toContain('공부 중단·쓴 시간 때문에 5분 모자라요. 다음에 모은 시간이 먼저 채워요.');
 expect(t).toContain('09:20');expect(t).toContain('제한 앱 사용 (오늘 합계)');
 expect(t).toContain('받음 45 · 빠짐 20 · 씀 30');expect(t).toContain('−5분');
 // 같은 설명을 두 번 하지 않는다: 예전 공식·부족분 문단은 없다.
 expect(t).not.toContain('오늘 반영 25분 − 실제 사용 30분');expect(t).not.toContain('새로 모은 시간이 부족분');
 // 나머지는 '자세히' 안에.
 expect(t).not.toContain('지금 바로 사용 가능');
 const more=byId(tree,'wallet-more');expect(more.props.accessibilityState).toEqual({expanded:false});
 await renderer.act(async()=>more.props.onPress());
 expect(texts(tree)).toContain('지금 바로 사용 가능');expect(texts(tree)).toContain('사용 조건 대기');
 await renderer.act(async()=>tree.unmount());
});
test('11/19 gate hidden: an old gate value on the phone shows no 입장 체크 or 입장권 anywhere',async()=>{
 const data=emptyData();data.days[key]={...emptyDay(),paid:{morning:10,words:20,gym:0}};
 mockContext={data,dayKey:key,native:{supported:true,authorized:true,enabled:true,rewardMode:true,day:key,morningComplete:true,usingRewards:true,supportsUseGate:true,useGate:true,passMinutesLeft:0,grantedMinutes:30,consumedMinutes:0,locked:true}};
 const {tree}=await mount();
 expect(byId(tree,'wallet-remaining').props.accessibilityLabel).toBe('남은 시간 30분');
 await renderer.act(async()=>byId(tree,'wallet-more').props.onPress());
 const t=texts(tree);expect(t).not.toContain('입장 체크');expect(t).not.toContain('입장권');
 await renderer.act(async()=>tree.unmount());
});
test('emergency unlock is always visible: before 21:00 it explains when and how much; at night it opens',async()=>{
 const data=emptyData();data.days[key]={...emptyDay(),paid:{morning:10,words:0,gym:0}};
 mockContext={data,dayKey:key,native:{supported:true,authorized:true,enabled:true,rewardMode:true,day:key,morningComplete:true,grantedMinutes:10,consumedMinutes:0}};
 let {tree,navigate}=await mount();
 let row=byId(tree,'wallet-emergency');
 expect(row.props.accessibilityState).toEqual({disabled:true});
 expect(row.props.accessibilityLabel).toBe('긴급 해제. 밤 9시부터 쓸 수 있어요 · 15분 · 벌점 30분');
 await renderer.act(async()=>tree.unmount());
 (Date.now as jest.Mock).mockReturnValue(new Date(2026,10,19,22,0).getTime());
 ({tree,navigate}=await mount());
 row=byId(tree,'wallet-emergency');
 expect(row.props.accessibilityState).toEqual({disabled:false});
 await renderer.act(async()=>row.props.onPress());expect(navigate).toHaveBeenCalledWith('EmergencyUnlock');
 await renderer.act(async()=>tree.unmount());
});
