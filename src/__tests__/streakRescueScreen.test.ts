// BL-126: 얼음·불 화면의 판정과 글자. 기록을 읽기만 하고, 하루 한 번만 뜬다.
import React from 'react';
import {Text} from 'react-native';
import {addDays} from '../lib/dateUtils';
import {checkMorning,emptyData,RoutineData} from '../lib/routineModel';
import {rescueCellArt,rescueCellShowsDouble,rescueCells,rescueNeeds,rescueNeedsLine,rescueProgressLine,rescueScreenDue,rescueScreenView,rescueTicks,RESCUE_TIMES} from '../lib/streakRescueView';
import {STREAK_RESCUE} from '../lib/routineActivity';
import {warmRender,WARM_TIMEOUT} from './warmRender';

let mockContext:any;
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../lib/haptics',()=>({tapSuccess:()=>{},tapLight:()=>{},tapMedium:()=>{}}));
jest.mock('react-native-safe-area-context',()=>({SafeAreaView:({children}:any)=>children,useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('react-native-svg',()=>{const R=require('react'),none=()=>R.createElement(R.Fragment);return {__esModule:true,default:none,Circle:none,Defs:none,RadialGradient:none,Stop:none};});
jest.mock('@react-navigation/native',()=>{const R=require('react');return {NavigationContainerRefContext:R.createContext(undefined),useIsFocused:()=>true};});
jest.mock('expo-status-bar',()=>({StatusBar:()=>null}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockContext}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>true,useRaisedPress:()=>({offset:0,pressIn:()=>{},pressOut:()=>{}})}));
jest.mock('../features/routine/BoriAnimation',()=>({BoriAnimation:()=>null}));
jest.mock('../features/routine/ui',()=>({Icon:()=>null,Mascot:()=>null}));
const renderer=require('react-test-renderer');
const {StreakRescueScreen}=require('../features/routine/StreakRescue');

const D='2026-11-10',ago=(n:number)=>addDays(D,-n);// 화요일
const small=(data:RoutineData,key:string)=>checkMorning(checkMorning(data,key,'min',0),key,'min',1);
const full=(data:RoutineData,key:string)=>[0,1,2].reduce((d,i)=>checkMorning(d,key,'full',i),data);
const focus=(data:RoutineData,key:string,minutes:number)=>({...data,bookSessions:[{id:key,subject:'공부',startedAt:`${key}T09:00:00`,completedAt:`${key}T12:00:00`,seconds:minutes*60,note:'',next:''}]});
const history=(...keys:string[])=>keys.reduce(small,emptyData());
const iced=()=>history(ago(4),ago(3),ago(2));
const doubledDay=()=>focus(full(iced(),D),D,STREAK_RESCUE.focusMinutes);
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[].concat(t.props.children).join('')).join('|');

describe('칸',()=>{
 test('최근 5일이고 오늘이 오른쪽 끝, 어제는 얼음, 오늘은 2배',()=>{
  expect(rescueCells(iced(),D,'ice').map(c=>[c.label,c.state])).toEqual([['금','fire'],['토','fire'],['일','fire'],['어제','ice'],['오늘','double']]);
 });
 test('불 화면은 어제와 오늘이 불',()=>{
  expect(rescueCells(doubledDay(),D,'fire').slice(3).map(c=>c.state)).toEqual(['fire','fire']);
 });
 test('연속 밖의 날은 빈칸이고 스크린리더가 읽는다',()=>{
  const cells=rescueCells(history(ago(2)),D,'ice');
  expect(cells.map(c=>c.state)).toEqual(['empty','empty','fire','ice','double']);
  expect(cells[3].spoken).toBe('어제 얼음');
  expect(cells[4].spoken).toBe('오늘 2배를 끝내면 이어져요');
 });
 test('예전에 2배로 되살린 날은 불로 보인다',()=>{
  const data=focus(full(history(ago(4),ago(2)),ago(2)),ago(2),STREAK_RESCUE.focusMinutes);
  expect(rescueCells(data,D,'ice').map(c=>c.state)).toEqual(['fire','fire','fire','ice','double']);
 });
});

describe('글자',()=>{
 test('얼음은 12일이 이어진다고, 불은 이틀 치가 는 숫자를 말한다',()=>{
  const ice=rescueScreenView(iced(),D,'ice');
  expect(ice).toMatchObject({before:3,after:5,title:'어제 불이 얼었어요',body:'오늘 2배를 끝내면 얼음이 깨지고 3일이 이어져요'});
  const fire=rescueScreenView(doubledDay(),D,'fire');
  expect(fire).toMatchObject({before:3,after:5,title:'얼음을 깼어요!',body:'어제도 오늘도 불이 켜졌어요. 연속 5일째예요'});
 });
 test('2배 기준을 숫자로 쓰고, 오늘 한 만큼을 보여 준다',()=>{
  expect(rescueNeedsLine(rescueNeeds(iced(),D))).toBe('아침 루틴 전체 · 집중 공부 50분');
  const needs=rescueNeeds(focus(full(iced(),D),D,30),D);
  expect(rescueProgressLine(needs)).toBe('아침 루틴 전체 끝 · 집중 공부 30/50분');
 });
});

describe('언제 뜨나',()=>{
 test('얼음은 열려 있는 날 하루 한 번',()=>{
  expect(rescueScreenDue('open','ice',null,D)).toBe(true);
  expect(rescueScreenDue('open','ice',{ice:ago(2)},D)).toBe(true);
  expect(rescueScreenDue('open','ice',{ice:D},D)).toBe(false);
 });
 test('이어졌거나 끊겼으면 얼음은 안 뜬다',()=>{
  expect(rescueScreenDue('done','ice',null,D)).toBe(false);
  expect(rescueScreenDue('none','ice',null,D)).toBe(false);
 });
 test('불은 이어진 날 하루 한 번',()=>{
  expect(rescueScreenDue('done','fire',{ice:D},D)).toBe(true);
  expect(rescueScreenDue('done','fire',{fire:D},D)).toBe(false);
  expect(rescueScreenDue('open','fire',null,D)).toBe(false);
 });
});

describe('움직임 순서',()=>{
 const yesterday={role:'yesterday',state:'ice'} as const,today={role:'today',state:'fire'} as const;
 test('얼음: 불이 얼음에 갇힌다',()=>{
  expect(rescueCellArt('ice',yesterday,0).map(a=>a.id)).toEqual(['flameLoop']);
  expect(rescueCellArt('ice',yesterday,RESCUE_TIMES.ice.freeze).map(a=>a.id)).toEqual(['iceFreeze']);
  expect(rescueCellArt('ice',yesterday,Infinity)).toEqual([{id:'iceIdle',loop:true}]);
 });
 test('불: 얼음이 깨지고 겹쳐서 불이 솟고, 오늘 불은 그 뒤',()=>{
  const t=RESCUE_TIMES.fire;
  expect(rescueCellArt('fire',yesterday,t.crack).map(a=>a.id)).toEqual(['iceShatter']);
  expect(rescueCellArt('fire',yesterday,t.burst).map(a=>a.id)).toEqual(['flameIgnite','iceShatter']);
  expect(rescueCellArt('fire',yesterday,0)).toEqual([{id:'iceIdle',loop:true,still:true}]);
  expect(rescueCellArt('ice',yesterday,0)).toEqual([{id:'flameLoop',loop:true,still:true}]);
  expect(rescueCellArt('fire',yesterday,Infinity)).toEqual([{id:'flameLoop',loop:true}]);
  expect(rescueCellArt('fire',today,t.burst)).toEqual([]);
  expect(rescueCellArt('fire',today,t.todayOn).map(a=>a.id)).toEqual(['flameIgnite']);
  expect(rescueCellArt('fire',today,Infinity)).toEqual([{id:'flameLoop',loop:true}]);
 });
 test('불 화면의 오늘 칸은 불이 켜질 때까지 ×2를 남긴다',()=>{
  const t=RESCUE_TIMES.fire,past={role:'yesterday',state:'fire'} as const;
  expect(rescueCellShowsDouble('fire',today,0)).toBe(true);
  expect(rescueCellShowsDouble('fire',today,t.todayOn-1)).toBe(true);
  expect(rescueCellShowsDouble('fire',today,t.todayOn)).toBe(false);
  expect(rescueCellShowsDouble('fire',today,Infinity)).toBe(false);
  expect(rescueCellShowsDouble('fire',past,0)).toBe(false);
  expect(rescueCellShowsDouble('ice',{role:'today',state:'double'},Infinity)).toBe(true);
 });
 test('시각은 정렬되어 있다',()=>{
  expect(rescueTicks('fire')).toEqual([...rescueTicks('fire')].sort((a,b)=>a-b));
  expect(rescueTicks('fire').at(-1)).toBe(RESCUE_TIMES.fire.button);
 });
});

describe('Rey 파일',()=>{
 const manifest:Record<string,{f:number}>={flameLoop:{f:36},flameIgnite:{f:15},iceFreeze:{f:18},iceIdle:{f:60},iceShatter:{f:27}};
 test('이름마다 정해진 길이의 파일이 있다',()=>{
  const {STREAK_ART}=require('../features/routine/streakArt');
  for(const [id,{f}] of Object.entries(manifest))expect(STREAK_ART[id]).toMatchObject({op:f,w:256,h:256,fr:30});
 });
});

describe('화면',()=>{
 const render=async(mode:'ice'|'fire',onClose=jest.fn(),onGo=jest.fn())=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(StreakRescueScreen,{mode,onClose,onGo}))});return {tree,onClose,onGo}};
 const press=async(tree:any,label:string)=>{const b=tree.root.findAll((n:any)=>n.props.accessibilityRole==='button'&&n.props.onPress&&(n.props.accessibilityLabel===label||texts({root:n}).includes(label)))[0];await renderer.act(async()=>b.props.onPress())};
 beforeAll(async()=>{mockContext={data:iced(),dayKey:D,ready:true};await warmRender(()=>React.createElement(StreakRescueScreen,{mode:'ice',onClose:()=>{},onGo:()=>{}}))},WARM_TIMEOUT);
 test('얼음 화면: 숫자, 안내, 2배 기준, 버튼',async()=>{
  mockContext={data:iced(),dayKey:D,ready:true};
  const {tree,onGo,onClose}=await render('ice'),t=texts(tree);
  expect(t).toContain('어제 불이 얼었어요');expect(t).toContain('아침 루틴 전체');
  expect(tree.root.findByProps({testID:'streak-rescue-count'}).props.children).toBe(3);
  await press(tree,'2배 하러 가기');expect(onGo).toHaveBeenCalled();
  await press(tree,'나중에 할게요');expect(onClose).toHaveBeenCalledTimes(1);
  await press(tree,'닫기');expect(onClose).toHaveBeenCalledTimes(2);
  await renderer.act(async()=>tree.unmount());
 });
 test('불 화면: 동작 줄이기면 끝난 숫자를 바로 보여 주고 계속하기만 있다',async()=>{
  mockContext={data:doubledDay(),dayKey:D,ready:true};
  const {tree,onClose}=await render('fire'),t=texts(tree);
  expect(t).toContain('얼음을 깼어요!');expect(t).not.toContain('나중에 할게요');
  expect(tree.root.findByProps({testID:'streak-rescue-count'}).props.children).toBe(5);
  await press(tree,'계속하기');expect(onClose).toHaveBeenCalled();
  await renderer.act(async()=>tree.unmount());
 });
});
