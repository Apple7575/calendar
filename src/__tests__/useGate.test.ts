// BL-55 (lead's decision #49): the gate before the limited apps open. Swift cannot compile on Windows, so this also
// mirrors the lock rule in ScreenTimeState.swift and checks the Swift source keeps it.
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import fs from 'fs';
import path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {GATE_ENABLED,gateTimerButton,DEFAULT_PASS_MINUTES,GATE_WORDS,gateView,gateWords,loadPassMinutes,PASS_MINUTE_CHOICES,passMinutes,resetPassMinutesForTest,setPassMinutes} from '../lib/useGate';
import {FEATURE_SWITCH_ROWS,SWITCHES} from '../lib/featureSwitches';
import type {Word} from '../lib/routineModel';

const read=(f:string)=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8').replace(/\r\n/g,'\n');
const state=read('modules/routine-screen-time/ios/ScreenTimeState.swift'),mod=read('modules/routine-screen-time/ios/RoutineScreenTimeModule.swift');

describe('the pass length setting',()=>{
 beforeEach(async()=>{resetPassMinutesForTest();await AsyncStorage.clear()});
 test('10 minutes by default (proposed), only the listed choices',async()=>{
  expect(DEFAULT_PASS_MINUTES).toBe(10);
  expect(await loadPassMinutes()).toBe(10);
  expect(PASS_MINUTE_CHOICES).toEqual([5,10,15,20,30]);
  resetPassMinutesForTest();await AsyncStorage.setItem('useGate.passMinutes.v1','7');
  expect(await loadPassMinutes()).toBe(10);
 });
 test('a choice is kept on this device; a value not listed is ignored',async()=>{
  await setPassMinutes(20);resetPassMinutesForTest();
  expect(await loadPassMinutes()).toBe(20);
  await setPassMinutes(45);expect(passMinutes()).toBe(20);
 });
 test('a choice made while the saved value loads wins',async()=>{
  await AsyncStorage.setItem('useGate.passMinutes.v1','30');resetPassMinutesForTest();
  const loading=loadPassMinutes();await setPassMinutes(5);
  expect(await loading).toBe(5);
 });
});

describe('the word gate cards (a look, no grade, no reward)',()=>{
 const w=(id:string,reps:number,over:Partial<Word>={}):Word=>({id,deckId:'d',front:'表'+id,back:'뜻'+id,card:{reps} as any,...over});
 test('only words studied before, active and not suspended; at most 10',()=>{
  const words=[...Array.from({length:14},(_,i)=>w('s'+i,1)),w('new',0),w('off',2,{active:false}),w('sus',3,{suspended:true}),w('blank',2,{front:' '})];
  const picked=gateWords({words},42);
  expect(picked).toHaveLength(GATE_WORDS);
  expect(picked.every(x=>x.id.startsWith('s'))).toBe(true);
 });
 test('the same seed gives the same order; fewer than 10 studied gives all of them; none gives none',()=>{
  const words=Array.from({length:12},(_,i)=>w('s'+i,1));
  expect(gateWords({words},7).map(x=>x.id)).toEqual(gateWords({words},7).map(x=>x.id));
  expect(gateWords({words:words.slice(0,4)},7)).toHaveLength(4);
  expect(gateWords({words:[w('n',0)]},7)).toEqual([]);
 });
});

describe('when the time-use card shows the gate',()=>{
 test('only on a build that knows it, with the gate on and use on',()=>{
  expect(gateView(null)).toEqual({active:false});
  expect(gateView({supportsUseGate:true,useGate:true,usingRewards:false})).toEqual({active:false});
  expect(gateView({useGate:true,usingRewards:true})).toEqual({active:false});
  expect(gateView({supportsUseGate:true,useGate:true,usingRewards:true,passMinutesLeft:3.6})).toEqual({active:true,passLeft:3});
 });
 test('an off switch named for the settings list',()=>expect(SWITCHES.useGate).toMatchObject({kind:'feature',title:'앱 입장 체크'}));
 // 11/19 대표님 결정: 빌드 70은 관문을 숨긴다. 코드·저장 값은 남기고 상수 하나로 되돌린다.
 test('build 70 hides the gate: no settings row, no timer gate button',()=>{
  expect(GATE_ENABLED).toBe(false);
  expect(FEATURE_SWITCH_ROWS.map(([k])=>k)).not.toContain('useGate');
  expect(gateTimerButton({supportsUseGate:true,useGate:true,usingRewards:true,passMinutesLeft:0},10)).toBeNull();
  expect(gateTimerButton({supportsUseGate:true,useGate:true,usingRewards:true,passMinutesLeft:5},10)).toBeNull();
 });
});

describe('mirror of the Swift lock rule',()=>{
 type S={rewardMode:boolean;useGate?:boolean;usingRewards:boolean;passUntil?:number;consumed:number};
 // gateClosed: only with reward mode and the gate on; no pass or a used-up pass keeps the apps shielded.
 const gateClosed=(s:S)=>s.rewardMode&&s.useGate===true?(s.passUntil===undefined?true:s.consumed>=s.passUntil):false;
 test('gate on, use on, no pass: shielded; a pass opens it until consumed reaches it',()=>{
  expect(gateClosed({rewardMode:true,useGate:true,usingRewards:true,consumed:12})).toBe(true);
  expect(gateClosed({rewardMode:true,useGate:true,usingRewards:true,passUntil:22,consumed:12})).toBe(false);
  expect(gateClosed({rewardMode:true,useGate:true,usingRewards:true,passUntil:22,consumed:22})).toBe(true);
 });
 test('gate off or not set (older state): as before',()=>{
  expect(gateClosed({rewardMode:true,useGate:false,usingRewards:true,consumed:0})).toBe(false);
  expect(gateClosed({rewardMode:true,usingRewards:true,consumed:0})).toBe(false);
 });
 test('the Swift has the same rule, added to locked() and nothing else about the balance',()=>{
  expect(state).toContain('|| gateClosed(state)\n  }');
  expect(state).toContain('guard state.rewardMode == true, state.useGate == true else { return false }');
  expect(state).toContain('guard let until = state.passUntil else { return true }\n    return state.consumed >= until');
  expect(state).toContain('if state.usingRewards != true { state.passUntil = nil }');
  expect(state.match(/state\.passUntil = nil/g)!.length).toBe(2); // 04:00 and use off
  expect(state).not.toMatch(/granted\s*[-+]=|netGranted\([^)]*pass/);
  expect(read('targets/screentime/ScreenTimeState.swift').replace(/\r\n/g,'\n')).toBe(state);
 });
 test('startPass: 1-60 minutes, only with the gate and use on and time left; it only sets passUntil',()=>{
  const fn=mod.slice(mod.indexOf('static func startPass('),mod.indexOf('static func startRewardUse('));
  expect(fn).toContain('guard (1...60).contains(minutes)');
  expect(fn).toContain('state.useGate == true, state.usingRewards == true');
  expect(fn).toContain('state.granted > state.consumed');
  expect(fn).toContain('state.passUntil = state.consumed + minutes');
  expect(fn).not.toMatch(/state\.(granted|consumed|penalty|debtIn|paid)\s*=/);
  expect(mod).toContain('AsyncFunction("setUseGate") { (on: Bool) throws -> Void in');
  expect(mod).toContain('AsyncFunction("startPass") { (minutes: Int) throws -> Void in');
 });
});

// 아래 관문 검사는 다시 켤 때를 위해 enabled=true로 그대로 둔다(빌드 70은 GATE_ENABLED=false).
describe('the big timer button (Felix review: rests are when the apps open)',()=>{
 const {gateTimerButton}=require('../lib/useGate');
 const on={supportsUseGate:true,useGate:true,usingRewards:true};
 test('gate on, use on, no pass: the button goes to the gate',()=>{
  expect(gateTimerButton({...on,passMinutesLeft:0},10,undefined,true)).toEqual({kind:'gate',label:'체크하고 10분 열기'});
 });
 test('a pass left: still the off button, saying how much is left',()=>{
  expect(gateTimerButton({...on,passMinutesLeft:4},10,undefined,true)).toEqual({kind:'left',label:'스크린타임 끄기 · 입장권 4분 남음'});
 });
 test('gate off, use off, or an older build: the button stays as it was',()=>{
  for(const n of [null,{...on,useGate:false},{...on,usingRewards:false},{useGate:true,usingRewards:true}])expect(gateTimerButton(n,10,undefined,true)).toBeNull();
 });
 test('the timer screen uses it and leaves through hold.leave (frees the rotation)',()=>{
  const src=read('src/features/routine/FocusTimerScreen.tsx');
  expect(src).toContain("const gateButton=gateTimerButton(use.native,passLen,timer?.phase);");
  expect(src).toContain("gateButton?.kind==='gate'?{label:gateButton.label,onPress:()=>hold.leave(()=>navigation.navigate('UseGate'))}");
 });
});

describe('BL-59 (decision #51): a rest earned by study opens without the gate',()=>{
 const {gateTimerButton,restWindowUntil}=require('../lib/useGate');
 const on={supportsUseGate:true,useGate:true,usingRewards:true,passMinutesLeft:0};
 test('during a rest the timer button stays the plain on/off; after it, the gate again',()=>{
  expect(gateTimerButton(on,10,'break',true)).toBeNull();
  expect(gateTimerButton(on,10,'focus',true)).toEqual({kind:'gate',label:'체크하고 10분 열기'});
  expect(gateTimerButton(on,10,'idle',true)).toEqual({kind:'gate',label:'체크하고 10분 열기'});
 });
 test('the phone is told when a running rest ends; a paused, ended or other phase sends 0',()=>{
  const now=1_000_000;
  expect(restWindowUntil({phase:'break',running:true,endsAt:now+300_000},now)).toBe(now+300_000);
  expect(restWindowUntil({phase:'break',running:false,endsAt:now+300_000},now)).toBe(0);
  expect(restWindowUntil({phase:'break',running:true,endsAt:now-1},now)).toBe(0);
  expect(restWindowUntil({phase:'focus',running:true,endsAt:now+300_000},now)).toBe(0);
  expect(restWindowUntil(undefined,now)).toBe(0);
 });
 // Mirror of gateClosed with the rest window (Swift below).
 type S={useGate:boolean;passUntil?:number;consumed:number;restUntil?:number};
 const gateClosed=(s:S,now:number)=>{if(!s.useGate)return false;if(s.restUntil!==undefined&&s.restUntil>now)return false;return s.passUntil===undefined?true:s.consumed>=s.passUntil;};
 test('mirror: open during the rest, shielded again once it ends (no pass)',()=>{
  const s={useGate:true,consumed:5,restUntil:1000};
  expect(gateClosed(s,999)).toBe(false);
  expect(gateClosed(s,1000)).toBe(true);
  expect(gateClosed({...s,restUntil:undefined},999)).toBe(true);
 });
 test('the Swift: rest check inside gateClosed before the pass check; setRestWindow only sets restUntil',()=>{
  expect(state).toContain('if let rest = state.restUntil, rest > Date().timeIntervalSince1970, rest - Date().timeIntervalSince1970 <= 3_720 { return false }');
  expect(state.indexOf('if let rest = state.restUntil')).toBeLessThan(state.indexOf('guard let until = state.passUntil else { return true }'));
  const fn=mod.slice(mod.indexOf('AsyncFunction("setRestWindow")'),mod.indexOf('AsyncFunction("startPass")'));
  expect(fn).toContain('state.restUntil = until > 0 ? until / 1000 : nil');
  expect(fn).not.toMatch(/state\.(granted|consumed|penalty|debtIn|paid|usingRewards|passUntil)\s*=/);
  expect(read('targets/screentime/ScreenTimeState.swift')).toBe(state);
 });
 test('the provider sends it only to a build that knows it',()=>{
  const src=read('src/features/routine/RoutineProvider.tsx');
  expect(src).toContain('if(ready&&native?.supportsRestWindow)void syncRestWindow(restUntil)');
  expect(read('src/features/routine/FocusTimerScreen.tsx')).toContain('gateTimerButton(use.native,passLen,timer?.phase)');
 });
});

describe('BL-60 (Sophie, by felix): the gate shields again right when a rest ends, and a clock moved back does not stretch it',()=>{
 const gateClosed=(s:{restUntil?:number;passUntil?:number;consumed:number},now:number)=>{if(s.restUntil!==undefined&&s.restUntil>now&&s.restUntil-now<=3720)return false;return s.passUntil===undefined?true:s.consumed>=s.passUntil;};
 test('mirror: a rest end more than 62 minutes ahead is not trusted (the clock was moved back)',()=>{
  expect(gateClosed({restUntil:1000+3600,consumed:0},1000)).toBe(false);
  expect(gateClosed({restUntil:1000+3721,consumed:0},1000)).toBe(true);
 });
 test('setRestWindow schedules a one-off routine.rest ending 20 s after the rest, at least 16 minutes long; 0 stops it',()=>{
  expect(state).toContain('static let restActivity = "routine.rest"');
  const fn=mod.slice(mod.indexOf('static func scheduleRestEnd('),mod.indexOf('static func startPass('));
  expect(fn).toContain('center.stopMonitoring([name])');
  expect(fn).toContain('guard let until, until > Date().timeIntervalSince1970 else { return }');
  expect(fn).toContain('let end = until + 20, start = min(Date().timeIntervalSince1970 - 60, end - 16 * 60)');
  expect(fn).toContain('repeats: false)');
  expect(fn).toContain('try? center.startMonitoring(name, during: schedule)');
  expect(mod).toContain('state.restUntil = until > 0 ? until / 1000 : nil\n        ScreenTimeService.scheduleRestEnd(state.restUntil)');
  expect(read('targets/screentime/RoutineActivityMonitor.swift')).toMatch(/override func intervalDidEnd\(for activity: DeviceActivityName\) \{\n\s+super\.intervalDidEnd\(for: activity\)\n\s+refresh\(\)/);
 });
});
