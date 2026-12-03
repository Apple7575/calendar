import fs from 'fs';
import path from 'path';
import React from 'react';
import {nextShownRoutine,HoldWhileAway} from '../features/routine/tabHold';
import {RoutineContext,useRoutine} from '../features/routine/RoutineProvider';
import {noteTabPress,noteTabShown,recentTabTimings,resetTabTimings,TAB_TIMING_LIMIT} from '../lib/tabTiming';
import {buildStrangeReport} from '../lib/strangeReport';

// BL-134: 안 보는 탭은 시계·저장에 다시 그려지지 않고, 돌아온 탭은 옛 기록을 보여 주지 않는다.
let mockFocused=true;
const mockInteractions:(()=>void)[]=[];
jest.mock('@react-navigation/native',()=>{const R=jest.requireActual('react');return {useIsFocused:()=>{const [,set]=R.useState(0);(globalThis as any).__focusWake=()=>set((n:number)=>n+1);return mockFocused}}});
jest.mock('react-native',()=>({AppState:{currentState:'active',addEventListener:()=>({remove:jest.fn()})},Platform:{OS:'ios'},InteractionManager:{runAfterInteractions:(fn:()=>void)=>{mockInteractions.push(fn);return {cancel:()=>{const i=mockInteractions.indexOf(fn);if(i>=0)mockInteractions.splice(i,1)}}}}}));
jest.mock('../features/routine/RoutineProvider',()=>{const R=jest.requireActual('react'),RoutineContext=R.createContext(null);return {RoutineContext,useRoutine:()=>R.useContext(RoutineContext),useOptionalRoutine:()=>R.useContext(RoutineContext)}});
const renderer=require('react-test-renderer');
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
const read=(p:string)=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const value=(extra:object={})=>({data:{id:1},dayKey:'2026-11-10',ready:true,error:null,now:new Date(),...extra}) as any;

describe('nextShownRoutine',()=>{
 const shown=value();
 test('안 보는 탭은 붙든 값을 그대로 쓴다',()=>expect(nextShownRoutine(shown,value({data:{id:2}}),false,true)).toBe(shown));
 test('돌아오는 중 시계만 바뀌면 전환이 끝날 때까지 기다린다',()=>expect(nextShownRoutine(shown,{...shown,now:new Date(1)},true,false)).toBe(shown));
 test('돌아오는 중이어도 기록·하루·준비·오류가 바뀌면 바로 준다',()=>{
  for(const change of [{data:{id:2}},{dayKey:'2026-11-11'},{ready:false},{error:'x'}]){const live={...shown,...change};expect(nextShownRoutine(shown,live,true,false)).toBe(live);}
 });
 test('전환이 끝나면 새 값을 준다',()=>{const live={...shown,now:new Date(1)};expect(nextShownRoutine(shown,live,true,true)).toBe(live)});
});

test('숨은 탭은 값이 바뀌어도 다시 그리지 않고, 돌아와서 전환이 끝나면 새 값을 받는다',async()=>{
 let renders=0,seen:any;let setLive:(v:any)=>void=()=>{};
 const first=value();
 function Child(){seen=useRoutine();renders++;return null}
 const held=<HoldWhileAway><Child/></HoldWhileAway>;
 function Root(){const [live,set]=React.useState(first);setLive=set;return <RoutineContext.Provider value={live}>{held}</RoutineContext.Provider>}
 let tree:any;await renderer.act(async()=>{tree=renderer.create(<Root/>)});
 expect(renders).toBe(1);
 mockFocused=false;await renderer.act(async()=>(globalThis as any).__focusWake());
 const baseline=renders;
 await renderer.act(async()=>setLive({...first,now:new Date(1)}));
 await renderer.act(async()=>setLive({...first,now:new Date(2),data:{id:2}}));
 expect(renders).toBe(baseline);
 mockFocused=true;await renderer.act(async()=>(globalThis as any).__focusWake());
 expect(seen.data).toEqual({id:2});
 const timeOnly={...seen,now:new Date(3)};
 await renderer.act(async()=>setLive(timeOnly));
 expect(seen).not.toBe(timeOnly);
 await renderer.act(async()=>{mockInteractions.splice(0).forEach(f=>f())});
 expect(seen).toBe(timeOnly);
 await renderer.act(async()=>tree.unmount());mockFocused=true;
});

describe('탭 전환 시간(이상해요 줄)',()=>{
 beforeEach(resetTabTimings);
 test('누른 탭의 첫 프레임만 한 번 잰다',()=>{noteTabPress('Study',1000);noteTabShown('Today',1040);expect(recentTabTimings()).toEqual([]);noteTabShown('Study',1061);noteTabShown('Study',1500);expect(recentTabTimings()).toEqual([{tab:'Study',ms:61}])});
 test(`최근 ${TAB_TIMING_LIMIT}번만 남긴다`,()=>{for(let i=0;i<TAB_TIMING_LIMIT+3;i++){noteTabPress('Today',i);noteTabShown('Today',i+5)}expect(recentTabTimings()).toHaveLength(TAB_TIMING_LIMIT)});
 const base={now:new Date(0),where:'settings',installedBuild:'60',checklistBuild:60,platform:'ios',osVersion:'26',screen:'Today',trail:[],selfCheck:[],errors:[]};
 test('값이 있을 때만 보고서에 한 줄 나온다',()=>{
  expect(buildStrangeReport(base)).not.toContain('탭 전환');
  expect(buildStrangeReport({...base,tabTimings:[{tab:'Study',ms:61},{tab:'Today',ms:40}]})).toContain('탭 전환(누름→첫 프레임, 오래된 것 → 최근): Study 61ms · Today 40ms');
 });
});

describe('전환을 막던 코드가 돌아오지 않게',()=>{
 test('네 탭 모두 HoldWhileAway로 감싸고, 나머지 탭은 준비된 뒤 미리 그린다',()=>{
  const tabs=read('navigation/PriorityTabs.tsx');
  for(const s of ['DashboardScreen','StudyHomeScreen','GoalHomeScreen','RecordsHomeScreen'])expect(tabs).toContain(`held(${s})`);
  expect(tabs).toMatch(/if\(!ready\)return;/);expect(tabs).toContain('CommonActions.preload(name)');
  expect(tabs).not.toContain('freezeOnBlur');
 });
 test('오늘 탭 전체가 초점 변화로 다시 그려지지 않는다',()=>expect(read('features/routine/PriorityHomeScreen.tsx')).not.toMatch(/useIsFocused\(\)/));
 test('친구 움직임은 값이 같으면 JSON을 다시 만들지 않는다',()=>expect(read('features/routine/BoriAnimation.tsx')).toMatch(/React\.memo\(function BoriAnimation/));
 test('앱 뿌리는 탭을 옮겨도 테마와 화면 묶음을 새로 만들지 않는다',()=>{const app=fs.readFileSync(path.join(__dirname,'../../App.tsx'),'utf8');expect(app).toMatch(/const navTheme = useMemo/);expect(app).toMatch(/useMemo\(\(\) => <RootNavigator \/>, \[\]\)/)});
});
